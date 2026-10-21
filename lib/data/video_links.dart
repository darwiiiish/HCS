import '../models/horse_report.dart';
import 'api/api_config.dart';

/// The full link to [video], which plays just the clip for anyone holding
/// it: the API gives it relative to itself.
Uri videoLink(ReportVideo video) => Uri.parse(apiBaseUrl).resolve(video.url);
