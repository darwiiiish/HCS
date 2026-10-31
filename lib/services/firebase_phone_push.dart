import 'dart:async';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';

import '../firebase_options.dart';
import 'horse_alerts.dart';
import 'phone_notifications.dart';

/// HCS's notifications through Firebase Cloud Messaging: on Android straight
/// to the phone, on an iPhone through Apple's push service. With the app in
/// the background or closed, the phone shows them by itself; in front, the
/// app shows them ([_inFront]), but for support's answers, which the
/// support inbox shows while the chat is not open.
class FirebasePhonePush implements PhonePush {
  FirebasePhonePush({
    required this.channelName,
    required this.supportChannelName,
  });

  /// The names the phone's settings give HCS's horse notifications and
  /// support's answers, in the app's current language.
  final String Function() channelName;
  final String Function() supportChannelName;

  /// The Android channel HCS sends horse notifications on (the API's
  /// HORSE_CHANNEL); also the default one in AndroidManifest.xml.
  static const channel = 'horses';

  /// The channel support's answers come on (the API's SUPPORT_CHANNEL), the
  /// same the app's own notification of one uses.
  static const supportChannel = 'support';

  /// What the API's data says of one of support's answers.
  static bool _isSupport(Map<String, dynamic> data) =>
      data['type'] == 'support';

  final _phone = PhoneNotifications.instance;
  final _tapped = StreamController<HorseAlert>.broadcast();
  final _supportTapped = StreamController<void>.broadcast();
  Future<bool>? _ready;

  /// The notification that opened the app, which Firebase gives only once.
  Future<RemoteMessage?>? _launch;
  int _shown = 0;

  static bool get _android => defaultTargetPlatform == TargetPlatform.android;

  @override
  String get platform => _android ? 'android' : 'ios';

  @override
  Stream<HorseAlert> get tapped => _tapped.stream;

  @override
  Stream<void> get supportTapped => _supportTapped.stream;

  // Registration tokens, though firebase_messaging 17 deprecates them for
  // installation IDs: its register() announces the ID once, as an event a
  // listener that is not there yet misses, and a phone HCS never hears of
  // is never notified. The API sends to tokens accordingly.
  @override
  Stream<String> get tokenRefreshed =>
      // ignore: deprecated_member_use
      FirebaseMessaging.instance.onTokenRefresh;

  @override
  Future<bool> start() => _ready ??= () async {
    if (!PhoneNotifications.supported) return false;
    try {
      await Firebase.initializeApp(
        options: DefaultFirebaseOptions.currentPlatform,
      );
    } catch (error) {
      debugPrint('No Firebase project, so no notifications from HCS: $error');
      return false;
    }
    final messaging = FirebaseMessaging.instance;
    // In front, the app shows them itself ([_inFront]), so that support's
    // are not shown over the chat they are in.
    await messaging.setForegroundNotificationPresentationOptions(
      alert: false,
      badge: true,
      sound: false,
    );
    FirebaseMessaging.onMessage.listen(_inFront);
    FirebaseMessaging.onMessageOpenedApp.listen((m) => _tap(m.data));
    _phone.taps.where((payload) => payload != null).listen((payload) {
      final alert = HorseAlert.fromPayload(payload);
      if (alert != null) _tapped.add(alert);
    });
    return true;
  }();

  @override
  Future<String?> signIn() async {
    if (!await start()) return null;
    final messaging = FirebaseMessaging.instance;
    try {
      await messaging.requestPermission();
      await _nameChannel();
      if (!_android && !await _apnsReady(messaging)) return null;
      // ignore: deprecated_member_use
      return await messaging.getToken();
    } catch (error) {
      debugPrint('No notification token: $error');
      return null;
    }
  }

  /// One the phone showed while the app was closed, or one the app showed
  /// itself while in front ([_inFront]) and tapped after the app was closed.
  @override
  Future<HorseAlert?> tappedAtLaunch() async {
    if (!await start()) return null;
    final message = await _launchMessage();
    if (message != null) return HorseAlert.fromData(message.data);
    final shown = await _phone.tappedAtLaunch();
    return HorseAlert.fromPayload(shown?.payload);
  }

  @override
  Future<bool> supportTappedAtLaunch() async {
    if (!await start()) return false;
    final message = await _launchMessage();
    return message != null && _isSupport(message.data);
  }

  Future<RemoteMessage?> _launchMessage() =>
      _launch ??= FirebaseMessaging.instance.getInitialMessage();

  void _tap(Map<String, dynamic> data) {
    if (_isSupport(data)) return _supportTapped.add(null);
    final alert = HorseAlert.fromData(data);
    if (alert != null) _tapped.add(alert);
  }

  /// The phone's settings list HCS's horse notifications and support's
  /// answers under these channels, which they arrive on even before the app
  /// shows one itself; without its channel, one would be filed under the
  /// horses'.
  Future<void> _nameChannel() async {
    if (!_android || !await _phone.ready()) return;
    final android = _phone.plugin
        .resolvePlatformSpecificImplementation<
          AndroidFlutterLocalNotificationsPlugin
        >();
    await android?.createNotificationChannel(
      AndroidNotificationChannel(
        channel,
        channelName(),
        importance: Importance.high,
      ),
    );
    await android?.createNotificationChannel(
      AndroidNotificationChannel(
        supportChannel,
        supportChannelName(),
        importance: Importance.high,
      ),
    );
  }

  /// On an iPhone, a token comes only once Apple's push service has given
  /// the app its own, a moment after permission.
  Future<bool> _apnsReady(FirebaseMessaging messaging) async {
    for (var i = 0; i < 20; i++) {
      if (await messaging.getAPNSToken() != null) return true;
      await Future<void>.delayed(const Duration(milliseconds: 500));
    }
    return false;
  }

  /// The face of the horse in [coat] (the API's coatPreset name), as the
  /// phone shows it beside the notification when the app is closed; null
  /// for a coat the app has no face for.
  static Future<Uint8List?> _faceOf(Object? coat) async {
    if (coat is! String || !RegExp(r'^[a-z_]+$').hasMatch(coat)) return null;
    try {
      final face = await rootBundle.load('assets/images/faces/$coat.jpg');
      return face.buffer.asUint8List();
    } catch (_) {
      return null;
    }
  }

  /// A notification that arrived with the app in front, which the app
  /// shows itself: on Android with the horse's face beside it, as the phone
  /// shows it while the app is closed. Support's answers are left to the
  /// support inbox, which holds them back while the chat is open.
  Future<void> _inFront(RemoteMessage message) async {
    final notification = message.notification;
    if (notification == null || _isSupport(message.data)) return;
    if (!await _phone.ready()) return;
    final alert = HorseAlert.fromData(message.data);
    final face = await _faceOf(message.data['coat']);
    try {
      await _phone.plugin.show(
        // Past support's one notification, and one each.
        id: 100 + _shown++,
        title: notification.title,
        body: notification.body,
        payload: alert?.toPayload(),
        notificationDetails: NotificationDetails(
          android: AndroidNotificationDetails(
            channel,
            channelName(),
            importance: Importance.high,
            priority: Priority.high,
            largeIcon: face == null ? null : ByteArrayAndroidBitmap(face),
            // Opened, the face grows to fill the notification.
            styleInformation: face == null
                ? null
                : BigPictureStyleInformation(
                    ByteArrayAndroidBitmap(face),
                    hideExpandedLargeIcon: true,
                  ),
          ),
          iOS: const DarwinNotificationDetails(),
        ),
      );
    } catch (error) {
      debugPrint('Notification not shown: $error');
    }
  }
}
