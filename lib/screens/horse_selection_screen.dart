import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_3d_controller/flutter_3d_controller.dart';

import '../config/stable_scene.dart';
import '../controllers/horse_performance.dart';
import '../controllers/horse_roster.dart';
import '../controllers/yard_daylight.dart';
import '../controllers/yard_load.dart';
import '../data/stable_repository.dart';
import '../data/stable_update.dart';
import '../l10n/labels.dart';
import '../models/horse.dart';
import '../models/horse_dialogue.dart';
import '../models/horse_tap_streak.dart';
import '../models/member.dart';
import '../navigation/app_routes.dart';
import '../services/app_preferences.dart';
import '../services/app_tour.dart';
import '../widgets/tour_target.dart';
import '../services/language_controller.dart';
import '../services/stable_soundscape.dart';
import '../services/stall_requests.dart';
import '../services/volume_key_watcher.dart';
import '../theme/app_colors.dart';
import '../theme/stable_look.dart';
import '../widgets/app_nav_bar.dart';
import '../widgets/member_drawer.dart';
import '../widgets/motion.dart';
import '../widgets/stable_viewer/stable_viewer.dart';
import 'horse_selection/horse_picker_sheet.dart';
import 'horse_selection/stable_top_bar.dart';
import 'horse_selection/stall_card_section.dart';
import 'horse_selection/translator_box.dart';
import 'horse_selection/yard_backdrop.dart';
import 'horse_selection/yard_stage_view.dart';

/// The stable yard the member lands in straight after signing in: the six
/// bays of `horse_stable_ring.glb` laid out in a circle, browsed one at a
/// time, with the horse in the bay facing you shown on the card below.
///
/// ### The member's horses, on a ring of six
///
/// The ring always has six bays; the member has however many horses HCS
/// has given them — none, one, or a dozen. So the ring is a carousel: each
/// step turns the next bay to the front and dresses its horse in the coat of
/// the member's next horse ([StableStage.dress]), and the card names that
/// horse. Only the horse at the front is ever in the scene, so a bay never
/// shows two horses' worth of anything. With one horse there is nothing to
/// step to and the chevrons go; with none, the yard stands empty and the card
/// says so.
///
/// The list is read from HCS when the screen opens and again whenever
/// HCS says it changed, so a horse an admin assigns walks into the yard
/// while the member watches. If the horse whose stall the member is in is
/// taken off them, they are brought back out to the yard and told.
///
/// ### The camera never moves; the ring does
///
/// The camera stands on one mark and stays there. It is aimed at a point
/// [StableCameraRig.ringRadius] out along +Z — the spot one stall stands on —
/// from [StableCameraRig.orbitPhi] degrees down from overhead at
/// [StableCameraRig.orbitRadiusPercent]. None of those three is ever
/// recomputed. Stepping to another bay revolves the ring under that mark until
/// the bay you asked for is the one standing on it, so every bay arrives the
/// same size, at the same angle, in the same place on screen, lit by the same
/// lamp.
///
/// What turns is the stalls and the horses in them, and nothing else: the
/// yard's floor, walls, pillars and lanterns stand still, because they are the
/// building. [kTurntableNodes] draws that line and says why it is drawn where
/// it is.
///
/// Turning the ring rather than walking the camera is also what lets the yard
/// be lit properly. A camera ride only frames every bay alike if the yard is
/// lit from its middle, and a yard lit from its middle is a yard where nothing
/// is lit. With the ring turning, a key light can hang over the mark and stay
/// there: whichever stall you have turned to is the one standing in the light,
/// and the rest of the ring falls back to its wall lanterns as it swings away.
/// See [StableStage], which owns both halves of that, and [kStableKeyLight]
/// in `config/stable_scene.dart`, which is this screen's half of the lamp.
///
/// The ring's angle is tracked as a running [HorseRoster.turns] count rather than as the
/// selected index, because stepping on from bay 6 to bay 1 has to carry on
/// forwards to a full turn rather than winding 300° backwards, and only an
/// unwrapped angle gives that for free.
///
/// ### Looking round the bay by hand
///
/// Between steps the camera is yours: a drag orbits it round the bay on the
/// mark and a pinch moves it in and out, so the stall can be inspected from
/// the front and either side while its horse goes on playing its idle clip.
/// The aim point stays pinned to the mark throughout (panning is off), so this
/// is always an orbit of the selected stall and never a walk off across the
/// yard. [StableCameraRig.maxTheta] keeps it off the back of the stall,
/// [StableCameraRig.minPhi] and [StableCameraRig.maxPhi] above the ground,
/// [StableCameraRig.minRadius] far enough out to always show the whole horse,
/// and [StableCameraRig.maxRadius] short of the wide view.
///
/// Because the viewer takes those drags, bays are stepped with the chevrons,
/// or by swiping the card under the stage, rather than by swiping the stage.
/// The dots on the stage's floor open a list of every horse, for bringing any
/// one of them forward in a single step.
///
/// ### When the yard cannot be drawn
///
/// The yard is a WebView render, and a phone may fail to draw it or stall
/// part way through loading it. Neither leaves the member stuck: after
/// [YardLoad.stallTimeout] without progress, or on an error, the stage says so
/// and offers to load it again, and the card, the way into each horse's
/// dashboard and the list of horses all go on working without it. Stepping to another bay never moves the
/// camera, not even to put a drag back where it started, because a viewpoint
/// that shifts when you change bay is the whole of what turning the ring is
/// here to avoid.
///
/// ### The yard's sound
///
/// A recording of a stable interior loops under the screen for as long as it
/// is open, and the speaker button in the top bar's right-hand corner turns it
/// off and on. It is paused while the app is in the background. How it mixes
/// with the horse is [StableSoundscape]'s business.
///
/// When a horse is brought to the front it greets its owner, and that
/// greeting's neighs and hoof steps play at full volume over it. The ambience
/// ducks under them and comes back up when the greeting ends, so the horse is
/// always the sound in front and the yard the one behind. The same speaker
/// button silences both.
///
/// Tapping the horse itself — its head over the door, its neck, its body, not
/// the stall round it or the card below — has it answer the touch: it plays
/// its nudge, snorts, and goes back to its idle. The snort is ducked over the
/// yard just as the greeting is, and cuts a greeting still playing short, so
/// only one horse sound is ever heard at once. Pushed further it rears; see
/// [HorseTapStreak] for exactly when.
///
/// Between all of that the horse idles, shifting its weight and stepping
/// about its stall, and its hooves are heard on the straw as it does. That
/// sound starts over each time the idle comes back round, so it keeps to the
/// horse's feet however long it is watched, and it does not duck the yard:
/// it is part of the yard's life rather than something the horse is saying.
///
/// ### The yard keeps the member's time
///
/// The light follows the phone's clock, with no control for it. From 06:00 to
/// 19:00 the yard is in daylight: the lamps are off, the ambient is the sky and
/// the sky shows above the building, inside the stage only. The bar, the
/// sheet and the page around the stage do not change with the hour. From 19:00
/// it is the yard it has always been, lit by its lanterns with the key lamp
/// over the selected bay. The clock is re-read every [YardDaylight.checkEvery] and
/// when the app comes back to the front, and a change fades over
/// [YardDaylight.fade]. See [StableLook].
class HorseSelectionScreen extends StatefulWidget {
  const HorseSelectionScreen({
    super.key,
    this.viewerBuilder,
    this.clock,
    this.member = Member.guest,
    this.dialogue,
    required this.repository,
  });

  /// Where the member's horses come from.
  final StableRepository repository;

  /// Who is signed in, for the menu behind the hamburger.
  final Member member;

  /// What the translator box says. Defaults to random picks; tests can pass
  /// one with a seeded [Random].
  final HorseDialogue? dialogue;

  /// Builds the 3D stage. Defaults to the real [StableViewer]; widget tests
  /// pass a stand-in because the WebView the viewer needs has no platform
  /// implementation registered under `flutter_test`.
  final StableViewerBuilder? viewerBuilder;

  /// The time the yard is lit for. Defaults to [DateTime.now]; tests pass a
  /// fixed one. It is not a setting.
  final DateTime Function()? clock;

  @override
  State<HorseSelectionScreen> createState() => _HorseSelectionScreenState();
}

/// Signature of the swappable 3D stage. [onLoad] carries the model address
/// the viewer finished loading, and [onProgress] a 0–1 load fraction.
typedef StableViewerBuilder = Widget Function(
  BuildContext context, {
  required Flutter3DController controller,
  required void Function(String modelAddress) onLoad,
  required void Function(double progress) onProgress,
});

/// How fast a swipe across the card has to be to step to the next horse.
const double _kCardSwipeVelocity = 300;

/// Puts the screen's parts together and reacts to the member; each part keeps
/// to its own job: [HorseRoster] which horse is in front, [YardLoad] how the
/// 3D yard is loading, [YardDaylight] the yard's light, [HorsePerformance]
/// what the horse does, and the widgets under `horse_selection/` how it looks.
class _HorseSelectionScreenState extends State<HorseSelectionScreen>
    with TickerProviderStateMixin, WidgetsBindingObserver {
  final Flutter3DController _controller = Flutter3DController();
  final StableStage _stage = StableStage();
  final StableSoundscape _sounds = StableSoundscape();

  late final HorseRoster _roster;
  late final YardLoad _yard;
  late final YardDaylight _daylight;
  late final HorsePerformance _performance;
  late final VolumeKeyWatcher _volumeKeys;

  StreamSubscription<StableUpdate>? _updates;

  /// Defers the first distance application; see [kFirstFramingDelay].
  Timer? _framingTimer;

  /// Whether the first-run tips are over the stage.
  bool _showTips = false;

  /// Whether the member is on a horse's dashboard, above this screen; the
  /// yard makes no sound while they are. See [_onEnterStall].
  bool _inStall = false;

  /// The horse whose stall the member is in, while they are.
  String? _inStallHorseId;

  /// Counts the visits to a stall, so coming out of one the member has
  /// already left for another (a notification about a different horse) is
  /// not taken for coming back out to the yard.
  int _stallVisit = 0;

  /// The horses notifications ask for; see [_takeStallRequest].
  StallRequests? _stallRequests;

  /// The Academy was due when the member went into a stall from a
  /// notification, before the yard was up: it starts when they come out.
  bool _guidanceWaiting = false;

  final _scaffold = GlobalKey<ScaffoldState>();

  late final AnimationController _entranceController;
  late final Animation<double> _entrance = CurvedAnimation(
    parent: _entranceController,
    curve: Curves.easeOutCubic,
  );

  DateTime _now() => (widget.clock ?? DateTime.now)();

  @override
  void initState() {
    super.initState();
    _entranceController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 550),
    );
    _daylight = YardDaylight(
      vsync: this,
      now: _now,
      onChanged: (time) =>
          _stage.setLook(StableLook.of(time), YardDaylight.fade),
    );
    _roster = HorseRoster(widget.repository)..addListener(_rebuild);
    _yard = YardLoad()..addListener(_onYardChanged);
    _performance = HorsePerformance(
      stage: _stage,
      sounds: _sounds,
      dialogue: widget.dialogue ?? HorseDialogue(),
    );
    _performance.translator.addListener(_rebuild);
    WidgetsBinding.instance.addObserver(this);
    _volumeKeys = VolumeKeyWatcher(onPress: _unmuteForVolume);
    _stage.onHorseTap = _onHorseTap;
    _stage.onIdleLoop = _onIdleLoop;
    // The speaker button shows the saved choice once it has been read.
    _sounds.load().then((_) => _rebuild());
    _updates = widget.repository.updates
        .where((update) => update.touchesHorses)
        .listen((_) => _loadHorses());
    _loadHorses();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final requests = StallRequestsScope.find(context);
    if (requests == _stallRequests) return;
    _stallRequests?.removeListener(_takeStallRequest);
    _stallRequests = requests?..addListener(_takeStallRequest);
  }

  @override
  void dispose() {
    _stallRequests?.removeListener(_takeStallRequest);
    WidgetsBinding.instance.removeObserver(this);
    _volumeKeys.dispose();
    _updates?.cancel();
    _performance.translator.removeListener(_rebuild);
    _performance.dispose();
    _stage.onHorseTap = null;
    _stage.onIdleLoop = null;
    _sounds.dispose();
    _framingTimer?.cancel();
    _yard.dispose();
    _roster.dispose();
    _daylight.dispose();
    _entranceController.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _daylight.sync();
      if (_sounds.enabled && !_inStall) _sounds.playAmbience();
    } else if (state == AppLifecycleState.paused ||
        state == AppLifecycleState.hidden) {
      _sounds.pauseAmbience();
      _sounds.stopHorseSounds();
    }
  }

  void _rebuild() {
    if (mounted) setState(() {});
  }

  /// The yard moved on in its loading. If it gave up, the card comes up
  /// without it.
  void _onYardChanged() {
    _rebuild();
    if (_yard.failed) _revealCards();
  }

  /// Reads the member's horses, keeping the one in front in front if it is
  /// still theirs, and puts the yard right for what changed.
  Future<void> _loadHorses() async {
    final change = await _roster.refresh();
    if (!mounted) return;
    if (change == RosterChange.unreadable) {
      _revealCards();
      return;
    }

    final horses = _roster.horses ?? const <Horse>[];
    if (_inStall && !horses.any((horse) => horse.id == _inStallHorseId)) {
      _leaveStall();
    }
    _takeStallRequest();
    if (!_yard.ready) return;
    switch (change) {
      case RosterChange.frontHorse:
        // A different horse (or none) at the front: bring it in and have it
        // greet the member, as if it had been turned to.
        _dressFront();
        _stage.settle(_roster.ringTurn, _roster.shownBay);
        if (!_inStall) _syncHorseAnimation();
      case RosterChange.frontCoat:
        _dressFront();
      case RosterChange.none:
      case RosterChange.unreadable:
        break;
    }
  }

  /// Puts the coat of the horse in front on the bay in front.
  void _dressFront() {
    final horse = _roster.front;
    if (horse != null) {
      _stage.dress(_roster.bay.number, horse.coatPreset.material);
    }
  }

  /// The horse whose stall the member is in is no longer theirs: bring them
  /// back out to the yard and say why.
  void _leaveStall() {
    final route = ModalRoute.of(context);
    if (route == null) return;
    Navigator.of(context).popUntil((r) => r == route);
    _say(context.l10n.errorHorseGone);
  }

  /// Shows [message] in a snack bar over the screen.
  void _say(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        backgroundColor: AppColors.surfaceContainerHigh,
        content: Text(
          message,
          style: TextStyle(color: AppColors.onSurfaceVariant),
        ),
      ),
    );
  }

  void _toggleSound() {
    HapticFeedback.selectionClick();
    setState(_sounds.toggle);
  }

  /// The phone's volume buttons: while the yard is muted and on screen,
  /// pressing either brings its sound back, as video apps do. A press heard
  /// twice (from both sources) unmutes once.
  void _unmuteForVolume() {
    if (mounted &&
        !_sounds.enabled &&
        !_inStall &&
        (ModalRoute.of(context)?.isCurrent ?? true)) {
      setState(_sounds.toggle);
    }
  }

  /// Opens the translator box's log for the horse currently at the front —
  /// every line it has shown so far, newest first. Called from a tap on the
  /// box itself.
  void _showTranslationHistory() {
    HapticFeedback.selectionClick();
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      builder: (context) => TranslationHistorySheet(
        horseName: _roster.front?.name ?? '',
        lines: _performance.translator.history,
      ),
    );
  }

  void _onModelLoaded(String _) {
    if (!mounted) return;
    _yard.loaded();
    _revealCards();
    _offerGuidance();

    // The viewer is built with `autoPlay: false` so the yard is not already
    // moving underneath the loading overlay. A member already in a stall
    // (opened from a notification while the yard loaded) is greeted on
    // coming out.
    if (!_inStall) _syncHorseAnimation();

    // Hang the key light over the mark, and put the ring where the selection
    // says it should be, its horse in its own coat. On a fresh open that turn
    // is zero; it is not after a hot restart, which keeps the state and
    // reloads the model.
    _dressFront();
    _stage.settle(_roster.ringTurn, _roster.shownBay);

    // Aim at the mark, then let the bounding sphere settle before the distance
    // is applied — see [kFirstFramingDelay].
    _aimAtMark();
    _framingTimer = Timer(kFirstFramingDelay, _applyOrbit);
  }

  /// Raises the card under the stage, once: when the yard is up, or when it
  /// is not coming, or when there is only an error to show.
  void _revealCards() {
    if (_entranceController.isDismissed) _entranceController.enter(context);
  }

  /// The first time this member reaches the yard on this phone, starts the
  /// Academy's tour, which walks them through it and on through the rest of
  /// the app. After that, the tips on the stage's gestures, until dismissed.
  Future<void> _offerGuidance() async {
    if (_inStall) {
      _guidanceWaiting = true;
      return;
    }
    final tour = TourScope.find(context);
    final id = widget.member.id;
    if (tour != null &&
        id.isNotEmpty &&
        !await AppPreferences.academySeen(id)) {
      if (!mounted || tour.running) return;
      // The tour shows the stage's gestures itself.
      AppPreferences.markStableTipsSeen();
      final languages = context
          .getInheritedWidgetOfExactType<LanguageScope>()
          ?.notifier;
      tour.start(
        memberId: id,
        name: widget.member.nameIn(context.l10n),
        // So the tour is in a language they read well, and the app
        // after it.
        chooseLanguage: languages?.canSwitch ?? false,
      );
      return;
    }
    if (await AppPreferences.stableTipsSeen() || !mounted) return;
    setState(() => _showTips = true);
  }

  void _dismissTips() {
    AppPreferences.markStableTipsSeen();
    setState(() => _showTips = false);
  }

  /// Lists every horse, and brings the one picked to the front.
  Future<void> _showHorsePicker() async {
    final horses = _roster.horses;
    if (horses == null || horses.length < 2) return;
    final picked = await showHorsePicker(
      context,
      horses: horses,
      selected: _roster.horseIndex,
    );
    if (picked == null || !mounted || picked == _roster.horseIndex) return;
    _step(picked - _roster.horseIndex);
  }

  /// A swipe across the card steps to the next horse or the one before:
  /// a swipe towards the start of the line (left in English, right in
  /// Arabic and Hebrew) brings the next one on, as turning a page does.
  void _onCardSwipe(DragEndDetails details) {
    final velocity = details.primaryVelocity ?? 0;
    if (velocity.abs() < _kCardSwipeVelocity) return;
    final towardsStart = Directionality.of(context) == TextDirection.ltr
        ? velocity < 0
        : velocity > 0;
    _step(towardsStart ? 1 : -1);
  }

  /// Points the camera at the mark the ring turns bays onto: one stall's
  /// radius out along +Z, at the stall's own vertical centre.
  void _aimAtMark() {
    _controller.setCameraTarget(
      0,
      kStableCamera.aimHeight,
      kStableCamera.ringRadius,
    );
  }

  /// Has the horse in the bay in front greet its owner, then settle into its
  /// idle for as long as it stays selected.
  void _syncHorseAnimation() {
    _performance.present(
      _roster.bay,
      hasHorse: _roster.front != null,
      language: context.appLanguage,
    );
  }

  /// A tap that landed on the horse in bay [bay] (1-based, its plate number):
  /// if that is the horse at the front, it answers; see
  /// [HorsePerformance.answerTap].
  ///
  /// The only other horse a tap can reach is the one a turn is carrying away,
  /// until the turn ends; it is not animated, so a tap on it is left alone
  /// rather than waking a horse that is not the one being looked at.
  ///
  /// During the Academy's tour, each answer is passed on to it: at the stage
  /// stop the member is set to see both.
  void _onHorseTap(int bay) {
    if (!mounted || !_yard.ready) return;
    final front = _roster.bay;
    if (_roster.front == null || bay != front.number) return;
    final reaction = _performance.answerTap(front, context.appLanguage);
    if (reaction == null) return;
    TourScope.find(context)?.horseAnswered(reaction);
  }

  /// The idle of the horse in bay [bay] (1-based) has just started, or come
  /// back round to its first frame: its hoof steps start over with it.
  Future<void> _onIdleLoop(int bay) async {
    if (!mounted || _inStall) return;
    if (_roster.front == null || bay != _roster.bay.number) return;
    await _sounds.restartIdle();
  }

  /// Seats the camera on its mark. All three figures are the same constants
  /// every time — the camera has one position in this yard and no other.
  ///
  /// Called on load, and nowhere else: see [_step].
  void _applyOrbit() {
    _controller.setCameraOrbit(
      0,
      kStableCamera.orbitPhi,
      kStableCamera.orbitRadiusPercent,
    );
  }

  /// Turns the ring by [delta] bays. Nothing here touches the camera.
  ///
  /// It is tempting to re-seat the camera on its mark here as well, so that a
  /// bay swinging in always arrives in the framed shot even if a drag has
  /// moved the view. Don't: writing the orbit sends the camera gliding, and a
  /// camera that glides on every step is the thing this screen is built not to
  /// do — the yard turns, the viewpoint does not, and if you have dragged the
  /// view somewhere you keep it.
  ///
  /// The bay turned to is dressed for the member's next horse before it
  /// comes round, so it arrives in that horse's coat.
  ///
  /// Without the yard (it failed to load) the card still moves to the next
  /// horse; the ring is put right if the yard loads on a retry.
  void _step(int delta) {
    if (!_roster.canStep || !_yard.settled) return;
    HapticFeedback.selectionClick();
    _roster.step(delta);
    if (_yard.ready) {
      _dressFront();
      _stage.turnTo(_roster.ringTurn, _roster.shownBay, kRingTurn);
      _syncHorseAnimation();
    } else {
      _performance.forgetAndHush();
    }
  }

  /// ENTER STALL: opens the dashboard of the horse in front. The yard
  /// stays mounted under it, so while the member is in there it is put to
  /// rest: the horse stops, and the yard's sound with it, rather than neighing
  /// and stepping behind a screen about something else. Coming back out is
  /// coming back to the bay, so the horse greets its owner again.
  ///
  /// With [toReports] the horse's reports are opened over its dashboard, so
  /// the bottom bar's dashboard tab is a step back from them, as it is when
  /// they are opened from the dashboard itself.
  Future<void> _onEnterStall({bool toReports = false}) async {
    final horse = _roster.front;
    if (horse == null) {
      _sayNoHorse();
      return;
    }
    HapticFeedback.selectionClick();
    final visit = ++_stallVisit;
    setState(() {
      _inStall = true;
      _inStallHorseId = horse.id;
    });
    _performance.restForStall();
    final navigator = Navigator.of(context);
    final leftStall = navigator.openDashboard(horse, member: widget.member);
    if (toReports) navigator.openReports(horse, member: widget.member);
    await leftStall;
    if (!mounted || visit != _stallVisit) return;
    setState(() {
      _inStall = false;
      _inStallHorseId = null;
    });
    if (_sounds.enabled) _sounds.playAmbience();
    if (_yard.ready) _syncHorseAnimation();
    if (_guidanceWaiting) {
      _guidanceWaiting = false;
      _offerGuidance();
    }
  }

  /// A notification asked for one of the member's horses (see
  /// [StallRequests]): with the menu closed, it is brought to the front
  /// and the member taken into its stall, onto its dashboard or its
  /// reports. Waits for the horses to have been read; a horse that is not
  /// the member's is not opened.
  void _takeStallRequest() {
    final horses = _roster.horses;
    if (!mounted || horses == null) return;
    final request = _stallRequests?.take();
    if (request == null) return;
    final index = horses.indexWhere((horse) => horse.id == request.horseId);
    if (index < 0) return;
    _scaffold.currentState?.closeDrawer();
    if (index != _roster.horseIndex) {
      _roster.step(index - _roster.horseIndex);
      if (_yard.ready) {
        _dressFront();
        _stage.settle(_roster.ringTurn, _roster.shownBay);
      }
    }
    _onEnterStall(toReports: request.toReports);
  }

  /// The bar's dashboard and reports tabs belong to the horse in front; with
  /// none, say why nothing opened.
  void _sayNoHorse() {
    final l = context.l10n;
    final error = _roster.error;
    ScaffoldMessenger.of(context).hideCurrentSnackBar();
    _say(
      error != null
          ? describeFailure(l, error)
          : _roster.horses == null
          ? l.horsesStillLoading
          : l.noHorsesInStable,
    );
  }

  /// Whether there is a horse on the stage to tap: the yard is up and a
  /// horse is standing in the bay at the front.
  bool get _canTapHorse => _yard.ready && _roster.front != null;

  @override
  Widget build(BuildContext context) {
    final mediaQuery = MediaQuery.of(context);
    final availableHeight =
        mediaQuery.size.height -
        mediaQuery.padding.top -
        mediaQuery.padding.bottom -
        AppNavBar.height;
    // Short phones lose the roomy spacing first; the 3D stage and the sheet
    // both stay on screen rather than the layout starting to scroll.
    final compact = availableHeight < 720;
    final isLandscape = mediaQuery.size.width > mediaQuery.size.height;

    return Scaffold(
      key: _scaffold,
      backgroundColor: AppColors.surface,
      drawer: MemberDrawer(member: widget.member),
      // Only the hamburger opens the menu: an edge swipe would fight the
      // stage's own drags, which orbit the camera.
      drawerEnableOpenDragGesture: false,
      bottomNavigationBar: AppNavBar(
        current: AppTab.home,
        onSelect: (tab) => switch (tab) {
          AppTab.home => null,
          AppTab.dashboard => _onEnterStall(),
          AppTab.reports => _onEnterStall(toReports: true),
        },
      ),
      body: Stack(
        children: [
          const Positioned.fill(child: YardAtmosphere()),
          SafeArea(
            child: isLandscape
                ? _buildLandscapeBody(compact)
                : _buildPortraitBody(compact),
          ),
        ],
      ),
    );
  }

  Widget _buildTopBar(bool compact) => StableTopBar(
    compact: compact,
    soundOn: _sounds.enabled,
    onToggleSound: _toggleSound,
  );

  /// Tall/narrow layout: the stage over the sheet, top to bottom.
  Widget _buildPortraitBody(bool compact) {
    return Column(
      children: [
        _buildTopBar(compact),
        Expanded(
          child: TourTarget(
            stop: TourStop.stage,
            ready: _canTapHorse,
            child: _buildStage(compact),
          ),
        ),
        Padding(
          padding: EdgeInsets.fromLTRB(16, 4, 16, compact ? 12 : 22),
          child: _buildCardSection(compact, horizontalEntrance: false),
        ),
      ],
    );
  }

  /// Wide/short layout (phone rotated to landscape): the stage keeps its own
  /// column on the left instead of being squeezed above the sheet, which
  /// sits beside it on the right in a scrollable column so nothing overflows
  /// on short landscape heights.
  Widget _buildLandscapeBody(bool compact) {
    return Column(
      children: [
        _buildTopBar(compact),
        Expanded(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Expanded(
                flex: 6,
                child: TourTarget(
                  stop: TourStop.stage,
                  ready: _canTapHorse,
                  child: _buildStage(compact),
                ),
              ),
              Expanded(
                flex: 5,
                child: Padding(
                  padding: EdgeInsetsDirectional.fromSTEB(
                    8,
                    8,
                    16,
                    compact ? 10 : 16,
                  ),
                  child: Center(
                    child: SingleChildScrollView(
                      child: _buildCardSection(
                        compact,
                        horizontalEntrance: true,
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildCardSection(bool compact, {required bool horizontalEntrance}) {
    return StallCardSection(
      entrance: _entrance,
      horizontalEntrance: horizontalEntrance,
      compact: compact,
      horse: _roster.front,
      loading: _roster.horses == null,
      error: _roster.error,
      translation: _performance.translator.line,
      onShowTranslationHistory: _showTranslationHistory,
      onEnterStall: _onEnterStall,
      onRetry: _loadHorses,
      onSwipe: _roster.count > 1 ? _onCardSwipe : null,
    );
  }

  Widget _buildStage(bool compact) {
    return YardStageView(
      viewer: KeyedSubtree(
        key: ValueKey(_yard.attempt),
        child: (widget.viewerBuilder ?? _buildDefaultViewer)(
          context,
          controller: _controller,
          onLoad: _onModelLoaded,
          onProgress: _yard.progressed,
        ),
      ),
      daylight: _daylight.animation,
      compact: compact,
      horseCount: _roster.count,
      horseIndex: _roster.horseIndex,
      modelReady: _yard.ready,
      modelFailed: _yard.failed,
      loadProgress: _yard.progress,
      showTips: _showTips,
      onStep: _step,
      onPickHorse: _showHorsePicker,
      onRetry: _yard.retry,
      onDismissTips: _dismissTips,
    );
  }

  Widget _buildDefaultViewer(
    BuildContext context, {
    required Flutter3DController controller,
    required void Function(String modelAddress) onLoad,
    required void Function(double progress) onProgress,
  }) {
    return StableViewer(
      src: 'assets/models/horse_stable_ring.glb',
      controller: controller,
      stage: _stage,
      // Start already framed on the mark, so there is no glide in from the
      // default wide view once the loading overlay lifts, and bound what a
      // hand orbit can reach. The same values are re-applied after load; see
      // [_onModelLoaded].
      camera: kStableCamera,
      // What turns, and the lamps waiting over the mark it turns bays onto.
      turntablePattern: kTurntableNodes,
      keyLight: kStableKeyLight,
      faceLight: kStableFaceLight,
      // How the yard is lit and how that render is developed. Nothing in the
      // .glb decides this.
      rendering: kStableRendering,
      // The time of day the page is first drawn in; later changes are pushed
      // through the stage, since the page is not rebuilt.
      look: StableLook.of(_daylight.time),
      onProgress: onProgress,
      onLoad: onLoad,
      onError: (_) => _yard.fail(),
    );
  }
}
