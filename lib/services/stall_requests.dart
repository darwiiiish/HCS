import 'package:flutter/widgets.dart';

/// A horse to be shown from outside the stable: a tapped notification about
/// it. Its dashboard, or with [toReports] its reports over the dashboard.
class StallRequest {
  const StallRequest({required this.horseId, this.toReports = false});

  final String horseId;
  final bool toReports;
}

/// Hands the stable the horse a notification asked for. The stable goes into
/// that horse's stall itself, as ENTER STALL does, so the pages stand as they
/// always do (the reports over the dashboard, the dashboard over the stable)
/// and the yard is put to rest behind them.
///
/// A request waits here until the stable is there to take it, with the
/// member's horses read: a notification that opened the app arrives before
/// either.
class StallRequests extends ChangeNotifier {
  StallRequest? _pending;

  void open(StallRequest request) {
    _pending = request;
    notifyListeners();
  }

  /// The request waiting, which is then no longer waiting.
  StallRequest? take() {
    final request = _pending;
    _pending = null;
    return request;
  }

  /// Drops a request no one took: the session it was for has ended.
  void clear() => _pending = null;
}

/// Puts the [StallRequests] where the stable can find them.
class StallRequestsScope extends InheritedWidget {
  const StallRequestsScope({
    super.key,
    required this.requests,
    required super.child,
  });

  final StallRequests requests;

  /// The requests; null outside the app (a screen pumped on its own in a
  /// test).
  static StallRequests? find(BuildContext context) =>
      context.getInheritedWidgetOfExactType<StallRequestsScope>()?.requests;

  @override
  bool updateShouldNotify(StallRequestsScope oldWidget) =>
      requests != oldWidget.requests;
}
