import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../config/stall_camera.dart';
import '../data/demo_stable_repository.dart';
import '../data/stable_repository.dart';
import '../models/horse.dart';
import '../models/horse_day.dart';
import '../models/member.dart';
import '../navigation/app_routes.dart';
import '../theme/app_colors.dart';
import '../utils/formatters.dart';
import '../widgets/app_nav_bar.dart';
import '../widgets/camera/footage_viewer.dart';
import '../widgets/member_drawer.dart';
import 'horse_dashboard/behaviour_timeline.dart';
import 'horse_dashboard/dashboard_chrome.dart';
import 'horse_dashboard/live_feed.dart';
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
/// ### The camera
///
/// The stall cameras are not wired to the app yet, so the live feed and the
/// clips are stills of this horse's own bay, rendered from the stable's
/// .blend by tool/render_stall_cameras.py. The feed drifts slowly and keeps
/// the phone's time so it reads as a camera rather than a photo; when the
/// stream exists, [LiveFeed] is the one widget to swap.
class HorseDashboardScreen extends StatefulWidget {
  const HorseDashboardScreen({
    super.key,
    required this.stall,
    this.clock,
    this.member = Member.guest,
    this.repository = const DemoStableRepository(),
  });

  /// Who is signed in, for the menu behind the hamburger.
  final Member member;

  /// The bay being looked at. Must be occupied: an empty bay has no
  /// dashboard, and the selection screen does not offer one.
  final Stall stall;

  /// Where the stall's day comes from.
  final StableRepository repository;

  /// The time the camera's clock shows. Defaults to [DateTime.now]; tests
  /// pass a fixed one.
  final DateTime Function()? clock;

  @override
  State<HorseDashboardScreen> createState() => _HorseDashboardScreenState();
}

class _HorseDashboardScreenState extends State<HorseDashboardScreen>
    with SingleTickerProviderStateMixin {
  late final HorseDay _day = widget.repository.dayFor(widget.stall);

  late final AnimationController _entrance = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 900),
  )..forward();

  Horse get _horse => widget.stall.horse!;

  DateTime Function() get _clock => widget.clock ?? DateTime.now;

  @override
  void dispose() {
    _entrance.dispose();
    super.dispose();
  }

  void _openVital(Vital vital) {
    HapticFeedback.selectionClick();
    showVitalSheet(context, vital: vital, stall: widget.stall, day: _day);
  }

  void _openReports() {
    HapticFeedback.selectionClick();
    Navigator.of(context)
        .openReports(widget.stall, member: widget.member, clock: widget.clock);
  }

  void _openLiveFeed() {
    HapticFeedback.selectionClick();
    Navigator.of(context).push(
      FootageViewer.route(
        frame: widget.stall.liveFrame,
        title: '${_horse.name} · ${sentenceCase(widget.stall.plate)}',
        detail: 'CAM 01 · ${_day.currentPosture.kind.liveLabel.toUpperCase()}',
        live: true,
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

  @override
  Widget build(BuildContext context) {
    final vitals = vitalReadings(_day);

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
                _rise(0, DashboardHeader(name: _horse.name)),
                Expanded(
                  child: SingleChildScrollView(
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
                              LiveFeed(
                                frame: widget.stall.liveFrame,
                                status: _day.currentPosture.kind.liveLabel,
                                clock: _clock,
                                onExpand: _openLiveFeed,
                              ),
                            ),
                            const SizedBox(height: 16),
                            _rise(
                              2,
                              WellnessCard(
                                score: _day.wellness,
                                vitals: vitals,
                                onOpen: _openVital,
                              ),
                            ),
                            const SizedBox(height: 26),
                            _rise(3, const SectionTitle('Vitality')),
                            const SizedBox(height: 14),
                            _rise(
                              3,
                              VitalGrid(vitals: vitals, onOpen: _openVital),
                            ),
                            const SizedBox(height: 26),
                            _rise(4, const SectionTitle('Behaviour Timeline')),
                            const SizedBox(height: 14),
                            _rise(
                              4,
                              BehaviourTimeline(postures: _day.behaviour),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
