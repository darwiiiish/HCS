import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_3d_controller/flutter_3d_controller.dart';

import '../config/stable_scene.dart';
import '../controllers/horse_translator.dart';
import '../data/stable_repository.dart';
import '../data/stable_update.dart';
import '../models/horse.dart';
import '../models/horse_dialogue.dart';
import '../models/horse_tap_streak.dart';
import '../models/member.dart';
import '../navigation/app_routes.dart';
import '../services/stable_soundscape.dart';
import '../theme/app_colors.dart';
import '../theme/stable_look.dart';
import '../widgets/app_nav_bar.dart';
import '../widgets/load_states.dart';
import '../widgets/member_drawer.dart';
import '../widgets/stable_viewer/stable_viewer.dart';
import 'horse_selection/circle_icon_button.dart';
import 'horse_selection/enter_stall_button.dart';
import 'horse_selection/stable_wordmark.dart';
import 'horse_selection/stall_card.dart';
import 'horse_selection/stall_indicator.dart';
import 'horse_selection/translator_box.dart';
import 'horse_selection/yard_backdrop.dart';

/// The stable yard the member lands in straight after signing in: the six
/// bays of `horse_stable_ring.glb` laid out in a circle, browsed one at a
/// time, with the horse in the bay facing you shown on the card below.
///
/// ### The member's horses, on a ring of six
///
/// The ring always has six bays; the member has however many horses the club
/// has given them — none, one, or a dozen. So the ring is a carousel: each
/// step turns the next bay to the front and dresses its horse in the coat of
/// the member's next horse ([StableStage.dress]), and the card names that
/// horse. Only the horse at the front is ever in the scene, so a bay never
/// shows two horses' worth of anything. With one horse there is nothing to
/// step to and the chevrons go; with none, the yard stands empty and the card
/// says so.
///
/// The list is read from the club when the screen opens and again whenever
/// the club says it changed, so a horse an admin assigns walks into the yard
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
/// The ring's angle is tracked as a running [_turns] count rather than as the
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
/// Because the viewer takes those drags, bays are stepped with the chevrons
/// rather than by swiping the stage. Stepping to another bay never moves the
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
/// over the selected bay. The clock is re-read every [_kClockCheckEvery] and
/// when the app comes back to the front, and a change fades over
/// [_kLightFade]. See [StableLook].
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

/// How long into the nine-second greeting the horse's second neigh lands, so
/// the translator box's second line arrives on the beat of that neigh rather
/// than the first one still showing.
const Duration _kSecondNeighDelay = Duration(milliseconds: 4500);

/// How long the translator box keeps showing a greeting line before falling
/// quiet again, timed to clear just before the greeting hands off to idle.
const Duration _kGreetingTranslationClear = Duration(milliseconds: 8000);

/// How long the translator box shows a nudge or rear-up line — roughly the
/// length of those clips, so the caption clears with the sound.
const Duration _kNudgeTranslationClear = Duration(milliseconds: 2200);

/// How often the phone's clock is looked at to see whether the yard has
/// crossed into another time of day. Once a minute puts the change within a
/// minute of the hour, at no cost.
const Duration _kClockCheckEvery = Duration(minutes: 1);

/// How long the yard takes to go from one light to the other: long enough to
/// read as the light changing, not as a switch being thrown.
const Duration _kLightFade = Duration(milliseconds: 1600);

class _HorseSelectionScreenState extends State<HorseSelectionScreen>
    with TickerProviderStateMixin, WidgetsBindingObserver {
  final Flutter3DController _controller = Flutter3DController();
  final StableStage _stage = StableStage();
  final StableSoundscape _sounds = StableSoundscape();

  /// What the translator box is saying, and its log for the horse at the
  /// front. The log is forgotten in [_syncHorseAnimation] the moment a
  /// different bay is brought forward, so it never carries one horse's lines
  /// under another's name, and for good when the screen itself closes.
  final HorseTranslator _translator = HorseTranslator();

  /// The taps on the horse at the front since it last reared or was brought
  /// forward; see [_onHorseTap].
  final HorseTapStreak _taps = HorseTapStreak();

  late final HorseDialogue _dialogue = widget.dialogue ?? HorseDialogue();

  /// Unwrapped bay count — may run negative or past [RingBay.count]. See the
  /// class doc for why this is not simply the selected index.
  int _turns = 0;

  /// The member's horses, in ring order; null until first read.
  List<Horse>? _horses;

  /// Why the horses could not be read, while there are none to show.
  Object? _horsesError;

  /// Which of [_horses] is at the front. Stepped with [_turns], but counted
  /// round the member's horses rather than the ring's bays.
  int _horseIndex = 0;

  StreamSubscription<StableUpdate>? _updates;

  bool _modelReady = false;

  /// Whether the member is on a horse's dashboard, above this screen; the
  /// yard makes no sound while they are. See [_onEnterStall].
  bool _inStall = false;

  /// The horse whose stall the member is in, while they are.
  String? _inStallHorseId;

  double _loadProgress = 0;

  /// Defers the first distance application; see [kFirstFramingDelay].
  Timer? _framingTimer;

  /// Which time of day the yard is lit for, and how far along the fade to it
  /// the Flutter half of the yard is: 0 is night and 1 is day.
  late StableTime _time;
  late final AnimationController _daylight;
  Timer? _clockTimer;

  DateTime _now() => (widget.clock ?? DateTime.now)();

  late final AnimationController _entranceController;
  late final Animation<double> _entrance = CurvedAnimation(
    parent: _entranceController,
    curve: Curves.easeOutCubic,
  );

  /// The bay on the camera's mark.
  RingBay get _bay => RingBay.afterTurns(_turns);

  /// The member's horse in the bay in front; null when they have none (or
  /// they have not been read yet).
  Horse? get _horse {
    final horses = _horses;
    if (horses == null || horses.isEmpty) return null;
    return horses[_horseIndex];
  }

  /// The bay whose horse belongs in the yard: the front one, or 0 — none —
  /// when there is no horse to show.
  int get _shownBay => _horse == null ? 0 : _bay.number;

  /// How far round the ring has to stand for the selected bay to be the one on
  /// the camera's mark, in degrees. Negative because the bays are numbered the
  /// way the ring has to turn *back* to bring the next one forward, and
  /// unwrapped because [_turns] is.
  double get _ringTurn => -_turns * RingBay.degreesApart;

  @override
  void initState() {
    super.initState();
    _entranceController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 550),
    );
    _time = stableTimeFor(_now());
    _daylight = AnimationController(
      vsync: this,
      duration: _kLightFade,
      value: _time == StableTime.day ? 1 : 0,
    );
    _clockTimer = Timer.periodic(_kClockCheckEvery, (_) => _syncTime());
    WidgetsBinding.instance.addObserver(this);
    _stage.onHorseTap = _onHorseTap;
    _stage.onIdleLoop = _onIdleLoop;
    _translator.addListener(_onTranslatorChanged);
    _sounds.load();
    _updates = widget.repository.updates
        .where((update) => update.touchesHorses)
        .listen((_) => _loadHorses());
    _loadHorses();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _updates?.cancel();
    _translator
      ..removeListener(_onTranslatorChanged)
      ..dispose();
    _stage.onHorseTap = null;
    _stage.onIdleLoop = null;
    _sounds.dispose();
    _framingTimer?.cancel();
    _clockTimer?.cancel();
    _daylight.dispose();
    _entranceController.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _syncTime();
      if (_sounds.enabled && !_inStall) _sounds.playAmbience();
    } else if (state == AppLifecycleState.paused ||
        state == AppLifecycleState.hidden) {
      _sounds.pauseAmbience();
      _sounds.stopHorseSounds();
    }
  }

  /// Reads the member's horses, keeping the one in front in front if it is
  /// still theirs, and puts the yard right for what changed.
  Future<void> _loadHorses() async {
    final List<Horse> horses;
    try {
      horses = await widget.repository.horses();
    } catch (error) {
      if (!mounted) return;
      // Keep showing what was read before; only an empty yard says why.
      if (_horses == null) setState(() => _horsesError = error);
      return;
    }
    if (!mounted) return;

    final before = _horse;
    final at = before == null
        ? -1
        : horses.indexWhere((horse) => horse.id == before.id);
    setState(() {
      _horses = horses;
      _horsesError = null;
      _horseIndex = horses.isEmpty
          ? 0
          : at >= 0
          ? at
          : _horseIndex.clamp(0, horses.length - 1);
    });

    if (_inStall && !horses.any((horse) => horse.id == _inStallHorseId)) {
      _leaveStall();
    }
    if (!_modelReady) return;
    final now = _horse;
    if (now?.id != before?.id) {
      // A different horse (or none) at the front: bring it in and have it
      // greet the member, as if it had been turned to.
      _dressFront();
      _stage.settle(_ringTurn, _shownBay);
      if (!_inStall) _syncHorseAnimation();
    } else if (now != null && now.coatPreset != before?.coatPreset) {
      _dressFront();
    }
  }

  /// Puts the coat of the horse in front on the bay in front.
  void _dressFront() {
    final horse = _horse;
    if (horse != null) _stage.dress(_bay.number, horse.coatPreset.material);
  }

  /// The horse whose stall the member is in is no longer theirs: bring them
  /// back out to the yard and say why.
  void _leaveStall() {
    final route = ModalRoute.of(context);
    if (route == null) return;
    Navigator.of(context).popUntil((r) => r == route);
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        backgroundColor: AppColors.surfaceContainerHigh,
        content: Text(
          'That horse is no longer in your stable.',
          style: TextStyle(color: AppColors.onSurfaceVariant),
        ),
      ),
    );
  }

  void _onTranslatorChanged() {
    if (mounted) setState(() {});
  }

  /// Re-reads the clock and, if the yard has crossed into the other time of
  /// day, fades both halves of it there: the Flutter layers with
  /// [_daylight], the lamps and ambient in the 3D scene with the stage.
  void _syncTime() {
    if (!mounted) return;
    final time = stableTimeFor(_now());
    if (time == _time) return;
    _time = time;
    _stage.setLook(StableLook.of(time), _kLightFade);
    _daylight.animateTo(time == StableTime.day ? 1 : 0);
  }

  void _toggleSound() {
    HapticFeedback.selectionClick();
    setState(_sounds.toggle);
  }

  /// Puts [line] in the translator box in place of whatever was pending, and
  /// clears it once the nudge or rear-up it captions has finished.
  void _captionReaction(String line) {
    _translator
      ..cancelPending()
      ..say(line)
      ..hushAfter(_kNudgeTranslationClear);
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
        horseName: _horse?.name ?? '',
        lines: _translator.history,
      ),
    );
  }

  void _onModelLoaded(String _) {
    if (!mounted) return;
    setState(() => _modelReady = true);
    _entranceController.forward();

    // The viewer is built with `autoPlay: false` so the yard is not already
    // moving underneath the loading overlay.
    _syncHorseAnimation();

    // Hang the key light over the mark, and put the ring where the selection
    // says it should be, its horse in its own coat. On a fresh open that turn
    // is zero; it is not after a hot restart, which keeps the state and
    // reloads the model.
    _dressFront();
    _stage.settle(_ringTurn, _shownBay);

    // Aim at the mark, then let the bounding sphere settle before the distance
    // is applied — see [kFirstFramingDelay].
    _aimAtMark();
    _framingTimer = Timer(kFirstFramingDelay, _applyOrbit);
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
  ///
  /// model-viewer plays a single clip at a time, and the GLB carries its clips
  /// per bay, so starting this bay's greeting inherently stops the previous
  /// bay's clip. three.js then restores the bones that clip was driving back
  /// to their rest pose, which is exactly the behaviour wanted: the horse being
  /// turned away from stands still until the turn ends and the stage takes it
  /// out of the yard. See [StableStage].
  void _syncHorseAnimation() {
    final bay = _bay;
    _taps.reset();
    _translator
      ..cancelPending()
      ..forgetHistory();
    if (_horse == null) {
      // Nothing alive in the yard, so let it settle.
      _stage.rest();
      _sounds.stopHorseSounds();
      if (mounted) _translator.hush();
      return;
    }
    _stage.perform(bay.greetingClip, thenIdle: bay.idleClip);
    _sounds.play(HorseSound.greeting);
    // The greeting neighs twice, so the translator box gets a fresh line for
    // each one rather than repeating itself.
    final lines = _dialogue.twoGreetings();
    _translator
      ..say(lines[0])
      ..say(lines[1], after: _kSecondNeighDelay)
      ..hushAfter(_kGreetingTranslationClear);
  }

  /// A tap that landed on the horse in bay [bay] (1-based, its plate number):
  /// if that is the horse at the front, it answers as [HorseTapStreak] says —
  /// a nudge and a snort, or a rear-up and a neigh — then settles back into
  /// its idle. It starts from the first frame even part-way through a
  /// greeting or an earlier nudge, which it cuts short.
  ///
  /// The only other horse a tap can reach is the one a turn is carrying away,
  /// until the turn ends; it is not animated, so a tap on it is left alone
  /// rather than waking a horse that is not the one being looked at.
  void _onHorseTap(int bay) {
    if (!mounted || !_modelReady) return;
    final front = _bay;
    if (_horse == null || bay != front.number) return;
    switch (_taps.tap(DateTime.now())) {
      case null:
        return;
      case HorseTapReaction.rearUp:
        HapticFeedback.mediumImpact();
        _stage.perform(front.rearUpClip, thenIdle: front.idleClip);
        _sounds.play(HorseSound.rearUp);
        _captionReaction(_dialogue.randomAngry());
      case HorseTapReaction.nudge:
        HapticFeedback.lightImpact();
        _stage.perform(front.nudgeClip, thenIdle: front.idleClip);
        _sounds.play(HorseSound.nudge);
        _captionReaction(_dialogue.randomNudge());
    }
  }

  /// The idle of the horse in bay [bay] (1-based) has just started, or come
  /// back round to its first frame: its hoof steps start over with it.
  Future<void> _onIdleLoop(int bay) async {
    if (!mounted || _inStall) return;
    if (_horse == null || bay != _bay.number) return;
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
  void _step(int delta) {
    final count = _horses?.length ?? 0;
    if (!_modelReady || count < 2) return;
    HapticFeedback.selectionClick();
    setState(() {
      _turns += delta;
      _horseIndex = (_horseIndex + delta) % count;
    });
    _dressFront();
    _stage.turnTo(_ringTurn, _shownBay, kRingTurn);
    _syncHorseAnimation();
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
    final horse = _horse;
    if (horse == null) return;
    HapticFeedback.selectionClick();
    setState(() {
      _inStall = true;
      _inStallHorseId = horse.id;
    });
    _translator.cancelPending();
    _stage.rest();
    _sounds
      ..stopHorseSounds()
      ..pauseAmbience();
    final navigator = Navigator.of(context);
    final leftStall = navigator.openDashboard(horse, member: widget.member);
    if (toReports) navigator.openReports(horse, member: widget.member);
    await leftStall;
    if (!mounted) return;
    setState(() {
      _inStall = false;
      _inStallHorseId = null;
    });
    if (_sounds.enabled) _sounds.playAmbience();
    _syncHorseAnimation();
  }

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

  /// Tall/narrow layout: the stage over the sheet, top to bottom.
  Widget _buildPortraitBody(bool compact) {
    return Column(
      children: [
        _buildTopBar(compact),
        Expanded(child: _buildStage(compact)),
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
              Expanded(flex: 6, child: _buildStage(compact)),
              Expanded(
                flex: 5,
                child: Padding(
                  padding: EdgeInsets.fromLTRB(8, 8, 16, compact ? 10 : 16),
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
    return FadeTransition(
      opacity: _entrance,
      child: AnimatedBuilder(
        animation: _entrance,
        builder: (context, child) => Transform.translate(
          offset: horizontalEntrance
              ? Offset((1 - _entrance.value) * 24, 0)
              : Offset(0, (1 - _entrance.value) * 24),
          child: child,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: _buildCards(compact),
        ),
      ),
    );
  }

  /// The horse in front and the way into its stall, or why there is none.
  List<Widget> _buildCards(bool compact) {
    final horse = _horse;
    final gap = SizedBox(height: compact ? 10 : 12);
    if (horse != null) {
      return [
        StallCard(
          horse: horse,
          compact: compact,
          translation: _translator.line,
          onShowTranslationHistory: _showTranslationHistory,
        ),
        gap,
        EnterStallButton(onPressed: _onEnterStall),
      ];
    }
    final error = _horsesError;
    if (error != null) {
      return [
        StableNoticeCard(
          compact: compact,
          title: 'Stable unreachable',
          message: LoadFailureView.describe(error),
        ),
        gap,
        EnterStallButton.quiet(label: 'TRY AGAIN', onPressed: _loadHorses),
      ];
    }
    if (_horses == null) {
      return [
        StableNoticeCard(
          compact: compact,
          title: 'Opening the yard',
          message: 'Fetching your horses from the club.',
        ),
      ];
    }
    return [
      StableNoticeCard(
        compact: compact,
        chip: 'EMPTY',
        title: 'No horses yet',
        message:
            'The yard is bedded down and waiting. Your horses appear here '
            'as soon as the club assigns them to you.',
      ),
    ];
  }

  /// The member menu on the left, the house wordmark in the middle, and the
  /// switch for the yard's sound on the right. The wordmark is laid under the
  /// buttons rather than between them, so the oversized "HCS" can run the full
  /// width of the bar.
  Widget _buildTopBar(bool compact) {
    return Padding(
      padding: EdgeInsets.fromLTRB(20, compact ? 4 : 10, 20, 0),
      child: SizedBox(
        height: compact ? 58 : 66,
        child: Stack(
          alignment: Alignment.center,
          children: [
            StableWordmark(compact: compact),
            Align(
              alignment: Alignment.centerLeft,
              // A Builder, for a context under this screen's Scaffold.
              child: Builder(
                builder: (context) => Semantics(
                  label: 'Menu',
                  button: true,
                  child: CircleIconButton(
                    icon: Icons.menu,
                    onTap: () => Scaffold.of(context).openDrawer(),
                  ),
                ),
              ),
            ),
            Align(
              alignment: Alignment.centerRight,
              child: Semantics(
                label: _sounds.enabled ? 'Turn sound off' : 'Turn sound on',
                button: true,
                child: CircleIconButton(
                  icon: _sounds.enabled ? Icons.volume_up : Icons.volume_off,
                  onTap: _toggleSound,
                ),
              ),
            ),
          ],
        ),
      ),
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
      look: StableLook.of(_time),
      onProgress: onProgress,
      onLoad: onLoad,
      onError: (_) {
        if (mounted) setState(() => _modelReady = false);
      },
    );
  }

  Widget _buildStage(bool compact) {
    final count = _horses?.length ?? 0;
    // No gesture detector wraps this: drags on the stage belong to the viewer,
    // which orbits the camera with them. Bays are stepped with the chevrons.
    return Stack(
      children: [
        Positioned.fill(child: DaySky(daylight: _daylight)),
        Positioned.fill(
          child: (widget.viewerBuilder ?? _buildDefaultViewer)(
            context,
            controller: _controller,
            onLoad: _onModelLoaded,
            onProgress: (value) {
              if (mounted) setState(() => _loadProgress = value);
            },
          ),
        ),
        // Presses the corners of the render into the page colour so the yard
        // reads as seen through a lens rather than pasted into a rectangle.
        const Positioned.fill(child: IgnorePointer(child: StageVignette())),
        // One horse has nothing to step to.
        if (count > 1) ...[
          Align(
            alignment: Alignment.centerLeft,
            child: Padding(
              padding: const EdgeInsets.only(left: 12),
              child: CircleIconButton.glass(
                icon: Icons.chevron_left,
                enabled: _modelReady,
                onTap: () => _step(-1),
              ),
            ),
          ),
          Align(
            alignment: Alignment.centerRight,
            child: Padding(
              padding: const EdgeInsets.only(right: 12),
              child: CircleIconButton.glass(
                icon: Icons.chevron_right,
                enabled: _modelReady,
                onTap: () => _step(1),
              ),
            ),
          ),
        ],
        if (count > 0)
          Align(
            alignment: Alignment.bottomCenter,
            child: Padding(
              padding: EdgeInsets.only(bottom: compact ? 10 : 16),
              child: StallIndicator(count: count, selectedIndex: _horseIndex),
            ),
          ),
        if (!_modelReady)
          Positioned.fill(child: StableLoading(progress: _loadProgress)),
      ],
    );
  }
}
