/// A stall camera the member may watch live, through the club's media relay.
///
/// The camera itself is never reached: [url] is the relay's HLS playlist for
/// it, and every request for it must carry [token], a ticket the API issued
/// for this member and this camera. The ticket stops working when it
/// expires, or as soon as the horse is no longer the member's.
class CameraStream {
  const CameraStream({
    required this.cameraId,
    required this.name,
    required this.url,
    required this.token,
    required this.expiresAt,
  });

  /// [json] is the API's ticket; its path is relative to [mediaBaseUrl].
  factory CameraStream.fromJson(Map<String, dynamic> json, Uri mediaBaseUrl) =>
      CameraStream(
        cameraId: json['cameraId'] as String,
        name: json['name'] as String,
        url: mediaBaseUrl.resolve(json['path'] as String),
        token: json['token'] as String,
        expiresAt: DateTime.parse(json['expiresAt'] as String),
      );

  final String cameraId;
  final String name;
  final Uri url;
  final String token;
  final DateTime expiresAt;

  /// What every request to the relay for this stream must carry.
  Map<String, String> get headers => {'Authorization': 'Bearer $token'};
}
