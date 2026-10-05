import 'package:flutter/widgets.dart';

/// Tells pages when another page covers them and when they are uncovered
/// again ([RouteAware]), so a page can stop what nobody is watching — a live
/// camera — and pick it up on return. Registered with the app's navigator.
final RouteObserver<ModalRoute<void>> routeVisibility =
    RouteObserver<ModalRoute<void>>();
