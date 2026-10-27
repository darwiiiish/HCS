import '../models/horse_report.dart';
import 'api/api_config.dart';

/// The full link to [video], which plays just the clip for anyone holding
/// it: the API gives it relative to itself.
Uri videoLink(ReportVideo video) => recordingLink(video.url);

/// The full link to a recording, or a clip's thumbnail, the API gives
/// relative to itself.
Uri recordingLink(String url) => Uri.parse(apiBaseUrl).resolve(url);
