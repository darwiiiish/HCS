// The phone's webview for the yard. On the web the package's own ModelViewer
// is the page, and StablePage is never built; see StableViewer.
export 'stable_page_stub.dart' if (dart.library.io) 'stable_page_io.dart';
