import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../config/stall_camera.dart';
import '../controllers/camera_player.dart';
import '../l10n/labels.dart';
import '../data/stable_repository.dart';
import '../data/stable_update.dart';
import '../models/horse.dart';
import '../models/horse_day.dart';
import '../models/member.dart';
import '../navigation/app_routes.dart';
import '../navigation/route_visibility.dart';
import '../services/app_tour.dart';
import '../theme/app_colors.dart';
import '../utils/formatters.dart';
import '../widgets/app_nav_bar.dart';
import '../widgets/camera/footage_viewer.dart';
import '../widgets/camera/recording_viewer.dart';
import '../widgets/live_read.dart';
import '../widgets/load_states.dart';
import '../widgets/member_drawer.dart';
import '../widgets/motion.dart';
import 'horse_dashboard/behaviour_timeline.dart';
import 'horse_dashboard/dashboard_chrome.dart';
import 'horse_dashboard/live_feed.dart';
import 'horse_dashboard/notice_card.dart';
import 'horse_dashboard/vital.dart';
import 'horse_dashboard/vital_grid.dart';
import 'horse_dashboard/vital_sheets.dart';
import 'horse_dashboard/wellness_card.dart';

/// The owner's dashboard for one horse, opened from ENTER STALL on the
/// selection screen: the stall camera, the day's wellness score, the four
/// vitals behind it and what the horse has been doing since the afternoon.
///
/// ### The four vitals
///
/// Hydration, nutrition, activity and daily care each open a sheet that
/// breaks the day down event by event — a drink at the waterer, a feed at the
/// manger, a spell in the paddock, a groom's visit — every one with the clip
/// the stall camera caught of it. The same sheets open from the wellness
/// card's small tiles, since those are the same four numbers. See
/// [showVitalSheet].
///
/// ### Live
///
/// The day is read from the club when the screen opens and read again
/// whenever the club says the horse's cameras have seen something new, so
/// the figures move while the member watches.
///
/// ### The camera
///
/// The live feed is the stall camera, played through the club's media relay
/// with a ticket the API issues for this member and this camera
/// ([StableRepository.camerasFor]). One [CameraPlayer] plays it for both the
/// feed and its full-screen view. It plays only while someone can see it:
/// it is let go when the reports cover the dashboard or the app goes to the
/// background, and joined again at the live edge on return, rather than
/// resumed from where it stopped and left running behind.
///
/// Tickets are read when the screen opens, when the club changes the
/// stall's cameras, and after the feed drops. A fresh ticket for the camera
/// already playing does not interrupt it.
///
/// Under the feed, and in its place when the stall has no camera, is a still
/// of a horse in this horse's coat, rendered from the stable's .blend by
/// tool/render_stall_cameras.py; the badge in the feed's corner says which
/// one the member is looking at. Recorded clips are not kept yet, so the
/// vitality sheets show the still too.
class HorseDashboardScreen extends StatefulWidget {
  const HorseDashboardScreen({
    super.key,
    required this.horse,
    required this.repository,
    this.clock,
    this.member = Member.guest,
  });

  /// Who is signed in, for the menu behind the hamburger.
  final Member member;

  /// The horse being looked at.
  final Horse horse;

  /// Where the horse's day comes from.
  final StableRepository repository;

  /// The time the camera's clock shows. Defaults to [DateTime.now]; tests
  /// pass a fixed one.
  final DateTime Function()? clock;

  @override
  State<HorseDashboardScreen> createState() => _HorseDashboardScreenState();
}

class _HorseDashboardScreenState extends State<HorseDashboardScreen>
    with
        SingleTickerProviderStateMixin,
        WidgetsBindingObserver,
        RouteAware,
        LiveRead<HorseDashboardScreen, HorseDay> {
  late final AnimationController _entrance = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 900),
  );

  Horse get _horse => widget.horse;

  @override
  Future<HorseDay> fetch() => widget.repository.dayFor(widget.horse);

  @override
  Stream<StableUpdate> get updates => widget.repository.updates;

  @override
  bool isStale(StableUpdate update) => update.touchesDayOf(widget.horse.id);

  @override
  void onFirstValue() => _entrance.enter(context);

  /// The stall camera's live feed; null when the stall has none.
  CameraPlayer? _player;
  StreamSubscription<StableUpdate>? _cameraUpdates;
  Timer? _cameraRetry;

  /// Whether the feed can be seen: the dashboard (or its full-screen view)
  /// is in front and the app is in the foreground.
  bool _covered = false;
  bool _inBackground = false;
  bool _fullScreen = false;

  /// How long to wait before asking for a fresh ticket after the feed drops.
  static const _cameraRetryDelay = Duration(seconds: 10);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _loadCamera();
    // A camera added to or taken from the stall comes as a horses change.
    _cameraUpdates = widget.repository.updates
        .where((update) => update.touchesHorses)
        .listen((_) => _loadCamera());
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final route = ModalRoute.of(context);
    if (route == null) return;
    routeVisibility.subscribe(this, route);
    // The stable can open the reports straight over the dashboard, before
    // it has been around to hear about it.
    if (!route.isCurrent && !_covered) {
      _covered = true;
      _syncPlayer();
    }
  }

  Future<void> _loadCamera() async {
    _cameraRetry?.cancel();
    try {
      final camera = (await widget.repository.camerasFor(widget.horse))
          .firstOrNull;
      if (!mounted) return;
      final player = _player;
      if (camera == null) {
        setState(() => _player = null);
        player?.dispose();
      } else if (player == null) {
        setState(
          () => _player = CameraPlayer(camera, onFailed: _onCameraFailed),
        );
        _syncPlayer();
      } else {
        player.replace(camera);
      }
    } catch (_) {
      // Keep what is showing; the still stands in if nothing ever loads.
    }
  }

  void _onCameraFailed() {
    _cameraRetry?.cancel();
    _cameraRetry = Timer(_cameraRetryDelay, _loadCamera);
  }

  /// Plays the feed while it can be seen, and lets it go while it cannot.
  void _syncPlayer() {
    final visible = _fullScreen || (!_covered && !_inBackground);
    if (visible) {
      _player?.start();
    } else {
      _player?.stop();
    }
  }

  @override
  void didPushNext() {
    // The full-screen view draws the same player; anything else covers it.
    if (!_fullScreen) {
      _covered = true;
      _syncPlayer();
    }
  }

  @override
  void didPopNext() {
    _covered = false;
    _fullScreen = false;
    _syncPlayer();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // Not on "inactive": a notification shade or a system dialog passing
    // over the app should not cost the member the feed.
    final background = switch (state) {
      AppLifecycleState.resumed => false,
      AppLifecycleState.inactive => _inBackground,
      _ => true,
    };
    if (background == _inBackground) return;
    _inBackground = background;
    _syncPlayer();
  }

  /// What the camera says the horse is doing, before anything is seen today.
  /// The server's words when it has any, so new detections need no update.
  String _liveStatus(HorseDay day) =>
      day.presentation.live ??
      day.currentPosture?.kind.liveLabel(context.l10n) ??
      context.l10n.liveWatching;

  DateTime Function() get _clock => widget.clock ?? DateTime.now;

  @override
  void dispose() {
    routeVisibility.unsubscribe(this);
    WidgetsBinding.instance.removeObserver(this);
    _cameraRetry?.cancel();
    _cameraUpdates?.cancel();
    _player?.dispose();
    _entrance.dispose();
    super.dispose();
  }

  void _openVital(HorseDay day, Vital vital) {
    HapticFeedback.selectionClick();
    showVitalSheet(
      context,
      vital: vital,
      horse: _horse,
      day: day,
      onPlayRecording: _playRecording,
    );
  }

  /// Plays the stall camera's recording of a visit.
  Future<void> _playRecording(CareEntry entry) async {
    final clip = entry.clip;
    if (clip == null) return;
    final navigator = Navigator.of(context);
    final messenger = ScaffoldMessenger.of(context);
    final l = context.l10n;
    try {
      final url = await widget.repository.recordingFor(_horse, clip);
      navigator.push(
        RecordingViewer.route(url: url, title: '${entry.task} · ${entry.time}'),
      );
    } catch (error) {
      messenger.showSnackBar(SnackBar(content: Text(describeFailure(l, error))));
    }
  }

  void _openReports() {
    HapticFeedback.selectionClick();
    Navigator.of(context)
        .openReports(_horse, member: widget.member, clock: widget.clock);
  }

  void _openLiveFeed(HorseDay day) {
    HapticFeedback.selectionClick();
    _fullScreen = true;
    Navigator.of(context).push(
      FootageViewer.route(
        frame: _horse.liveFrame,
        title: '${_horse.name} · ${sentenceCase(_horse.plate(context.l10n))}',
        detail:
            '${_player?.stream.name.toUpperCase() ?? context.l10n.cameraDefault} · '
            '${_liveStatus(day).toUpperCase()}',
        player: _player,
        clock: _clock,
      ),
    );
  }

  /// Fades and lifts section [index] in, a beat after the one before it.
  Widget _rise(int index, Widget child) {
    final start = (index * 0.12).clamp(0.0, 0.6);
    final curve = CurvedAnimation(
      parent: _entrance,
      curve: Interval(start, start + 0.4, curve: Curves.easeOutCubic),
    );
    return FadeTransition(
      opacity: curve,
      child: AnimatedBuilder(
        animation: curve,
        builder: (context, child) => Transform.translate(
          offset: Offset(0, (1 - curve.value) * 18),
          child: child,
        ),
        child: child,
      ),
    );
  }

  /// A pull on the page: the day, and the camera's ticket with it.
  Future<void> _refresh() => Future.wait([reread(), _loadCamera()]);

  @override
  Widget build(BuildContext context) {
    final day = liveValue;
    final error = liveError;
    final refreshError = liveRefreshError;
    return Scaffold(
      backgroundColor: AppColors.surface,
      drawer: MemberDrawer(member: widget.member),
      // Only the hamburger opens the menu, leaving the left edge to the
      // swipe back to the stable.
      drawerEnableOpenDragGesture: false,
      // The dashboard always stands straight over the stable, so home is a
      // step back.
      bottomNavigationBar: AppNavBar(
        current: AppTab.dashboard,
        onSelect: (tab) => switch (tab) {
          AppTab.dashboard => null,
          AppTab.home => Navigator.of(context).maybePop(),
          AppTab.reports => _openReports(),
        },
      ),
      body: Stack(
        children: [
          const Positioned.fill(child: DashboardBackdrop()),
          SafeArea(
            bottom: false,
            child: Column(
              children: [
                DashboardHeader(name: _horse.name),
                if (refreshError != null)
                  RefreshFailedBanner(error: refreshError, onRetry: reread),
                Expanded(
                  child: day != null
                      ? _buildDay(context, day)
                      : error != null
                      ? LoadFailureView(error: error, onRetry: reread)
                      : const LoadingView(),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildDay(BuildContext context, HorseDay day) {
    final vitals = vitalReadings(day, context.l10n);
    void open(Vital vital) => _openVital(day, vital);
    return LiveRefresh(
      onRefresh: _refresh,
      child: SingleChildScrollView(
        physics: LiveRefresh.physics,
        padding: EdgeInsets.fromLTRB(
          16,
          6,
          16,
          24 + MediaQuery.of(context).padding.bottom,
        ),
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 520),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _rise(
                  1,
                  TourTarget(
                    stop: TourStop.camera,
                    child: LiveFeed(
                      frame: _horse.liveFrame,
                      player: _player,
                      status: _liveStatus(day),
                      clock: _clock,
                      onExpand: () => _openLiveFeed(day),
                    ),
                  ),
                ),
                for (final notice in day.presentation.notices) ...[
                  const SizedBox(height: 12),
                  _rise(2, NoticeCard(notice: notice)),
                ],
                const SizedBox(height: 16),
                _rise(
                  2,
                  TourTarget(
                    stop: TourStop.wellness,
                    child: WellnessCard(
                      score: day.wellness,
                      vitals: vitals,
                      onOpen: open,
                    ),
                  ),
                ),
                const SizedBox(height: 26),
                _rise(3, SectionTitle(context.l10n.sectionVitality)),
                const SizedBox(height: 14),
                _rise(
                  3,
                  TourTarget(
                    stop: TourStop.vitals,
                    child: VitalGrid(vitals: vitals, onOpen: open),
                  ),
                ),
                const SizedBox(height: 26),
                _rise(4, SectionTitle(context.l10n.sectionBehaviour)),
                const SizedBox(height: 14),
                _rise(
                  4,
                  TourTarget(
                    stop: TourStop.behaviour,
                    child: BehaviourTimeline(postures: day.behaviour),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
