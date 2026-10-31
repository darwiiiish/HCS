import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../../data/video_links.dart';
import '../../l10n/labels.dart';
import '../../models/support_chat.dart';
import '../../theme/app_colors.dart';
import '../../theme/app_fonts.dart';
import '../../widgets/camera/recording_viewer.dart';
import 'chat_styles.dart';

/// Where the member takes a photo or video from.
enum AttachmentSource { library, camera }

/// Asks the phone for a photo or video; null when the member backs out.
typedef MediaPicker = Future<XFile?> Function(AttachmentSource source);

/// The phone's own pickers: photos and videos from its library, or a photo
/// from its camera. Photos are scaled down as they are picked, so one from
/// any phone's camera comes well under [maxSupportFileBytes]; a video is
/// sent as it is.
Future<XFile?> pickFromPhone(AttachmentSource source) {
  final picker = ImagePicker();
  return switch (source) {
    AttachmentSource.library => picker.pickMedia(
      maxWidth: 2048,
      maxHeight: 2048,
      imageQuality: 85,
    ),
    AttachmentSource.camera => picker.pickImage(
      source: ImageSource.camera,
      maxWidth: 2048,
      maxHeight: 2048,
      imageQuality: 85,
    ),
  };
}

/// The videos the API takes, by their extension; anything else picked is a
/// photo, which the API checks itself.
const _videoExtensions = {'mp4', 'mov', 'm4v', '3gp'};
const _photoExtensions = {'jpg', 'jpeg', 'png', 'gif', 'webp', 'heic', 'heif'};

/// What [file] is, from its type or name; null for anything the API would
/// not take.
AttachmentKind? kindOfPicked(XFile file) {
  final type = file.mimeType ?? '';
  if (type.startsWith('video/')) return AttachmentKind.video;
  if (type.startsWith('image/')) return AttachmentKind.image;
  final ext = file.name.split('.').last.toLowerCase();
  if (_videoExtensions.contains(ext)) return AttachmentKind.video;
  if (_photoExtensions.contains(ext)) return AttachmentKind.image;
  return null;
}

/// The name [file] goes to support under: its own, without the folders it
/// was in, or one for its [kind] when the phone gave none.
String pickedName(XFile file, AttachmentKind kind) {
  final name = file.name.split(RegExp(r'[/\\]')).last;
  if (name.isNotEmpty) return name;
  return kind == AttachmentKind.video ? 'video.mp4' : 'photo.jpg';
}

/// [bytes] in megabytes, to one place and rounded up, so a file just over
/// the limit never reads as "5.0 MB": "5.1 MB".
String megabytes(int bytes) =>
    '${((bytes * 10 / (1024 * 1024)).ceil() / 10).toStringAsFixed(1)} MB';

/// The choice of the library or the camera, from the composer's button.
Future<AttachmentSource?> showAttachmentSources(BuildContext context) {
  final l = context.l10n;
  return showModalBottomSheet<AttachmentSource>(
    context: context,
    backgroundColor: AppColors.surfaceContainerLow,
    barrierColor: AppColors.scrim,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
    ),
    builder: (context) => SafeArea(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const SizedBox(height: 8),
          ListTile(
            leading: Icon(
              Icons.photo_library_outlined,
              color: AppColors.primary,
            ),
            title: Text(l.supportFromLibrary, style: chatInputStyle),
            onTap: () => Navigator.of(context).pop(AttachmentSource.library),
          ),
          ListTile(
            leading: Icon(
              Icons.photo_camera_outlined,
              color: AppColors.primary,
            ),
            title: Text(l.supportTakePhoto, style: chatInputStyle),
            onTap: () => Navigator.of(context).pop(AttachmentSource.camera),
          ),
        ],
      ),
    ),
  );
}

/// The photo or video about to go, with a box for a message under it,
/// started with what the member had written; gives back that message when
/// they send, or null when they back out.
Future<String?> showAttachmentPreview(
  BuildContext context,
  SupportFile file, {
  String caption = '',
}) {
  return showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    backgroundColor: AppColors.surfaceContainerLow,
    barrierColor: AppColors.scrim,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
    ),
    builder: (context) => _AttachmentPreview(file: file, caption: caption),
  );
}

class _AttachmentPreview extends StatefulWidget {
  const _AttachmentPreview({required this.file, required this.caption});

  final SupportFile file;
  final String caption;

  @override
  State<_AttachmentPreview> createState() => _AttachmentPreviewState();
}

class _AttachmentPreviewState extends State<_AttachmentPreview> {
  late final _caption = TextEditingController(text: widget.caption);

  @override
  void dispose() {
    _caption.dispose();
    super.dispose();
  }

  void _send() => Navigator.of(context).pop(_caption.text.trim());

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final file = widget.file;
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 12, 12),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              ConstrainedBox(
                constraints: BoxConstraints(
                  maxHeight: MediaQuery.sizeOf(context).height * 0.45,
                ),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(12),
                  child: file.kind == AttachmentKind.image
                      ? Image.memory(
                          file.bytes,
                          fit: BoxFit.contain,
                          errorBuilder: (_, _, _) => _VideoTile(
                            label: l.supportPhoto,
                            size: file.size,
                            icon: Icons.image_outlined,
                          ),
                        )
                      : _VideoTile(label: l.supportVideo, size: file.size),
                ),
              ),
              const SizedBox(height: 12),
              Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Expanded(
                    child: TextField(
                      controller: _caption,
                      minLines: 1,
                      maxLines: 4,
                      maxLength: 10000,
                      textCapitalization: TextCapitalization.sentences,
                      style: chatInputStyle,
                      decoration: InputDecoration(
                        hintText: l.supportCaptionHint,
                        hintStyle: TextStyle(color: AppColors.outline),
                        counterText: '',
                        filled: true,
                        fillColor: AppColors.surface,
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(24),
                          borderSide: BorderSide.none,
                        ),
                        contentPadding: const EdgeInsets.symmetric(
                          horizontal: 18,
                          vertical: 12,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  IconButton.filled(
                    key: const ValueKey('support-send-file'),
                    tooltip: l.supportSend,
                    onPressed: _send,
                    style: IconButton.styleFrom(
                      backgroundColor: AppColors.primary,
                      foregroundColor: AppColors.onPrimary,
                      minimumSize: const Size(48, 48),
                    ),
                    icon: const Icon(Icons.send_rounded, size: 20),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// A photo or video in a bubble, as wide as the bubble lets it be: one the
/// API has ([attachment]), opened full screen on a tap, or one still on its
/// way ([pending]).
class ChatMedia extends StatelessWidget {
  const ChatMedia({super.key, this.attachment, this.pending, this.width})
    : assert((attachment == null) != (pending == null));

  final SupportAttachment? attachment;
  final SupportFile? pending;
  final double? width;

  AttachmentKind get _kind => attachment?.kind ?? pending!.kind;

  int get _size => attachment?.size ?? pending!.size;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final width = math.min(this.width ?? 260, 260.0);
    final Widget shown;
    if (_kind == AttachmentKind.video) {
      shown = _VideoTile(label: l.supportVideo, size: _size, play: true);
    } else if (pending case final pending?) {
      shown = Image.memory(pending.bytes, fit: BoxFit.cover);
    } else {
      shown = Image.network(
        recordingLink(this.attachment!.url).toString(),
        fit: BoxFit.cover,
        loadingBuilder: (context, child, progress) => progress == null
            ? child
            : Center(
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: AppColors.primary,
                ),
              ),
        errorBuilder: (context, _, _) =>
            _Unloaded(message: l.supportPhotoFailed),
      );
    }
    final tile = ClipRRect(
      borderRadius: BorderRadius.circular(9),
      child: SizedBox(
        width: width,
        height: _kind == AttachmentKind.video ? width * 9 / 16 : width,
        child: ColoredBox(color: AppColors.surface, child: shown),
      ),
    );
    final attachment = this.attachment;
    if (attachment == null) return tile;
    return Semantics(
      button: true,
      label: _kind == AttachmentKind.video
          ? l.supportPlayVideo
          : l.supportPhoto,
      child: GestureDetector(
        onTap: () => Navigator.of(context).push(
          _kind == AttachmentKind.video
              ? RecordingViewer.route(
                  url: recordingLink(attachment.url),
                  title: l.supportVideo,
                  muted: false,
                )
              : PhotoViewer.route(url: recordingLink(attachment.url)),
        ),
        child: tile,
      ),
    );
  }
}

/// A video, before it plays: a dark tile with a play mark and its size.
class _VideoTile extends StatelessWidget {
  const _VideoTile({
    required this.label,
    required this.size,
    this.play = false,
    this.icon = Icons.videocam_outlined,
  });

  final String label;
  final int size;
  final bool play;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return AspectRatio(
      aspectRatio: 16 / 9,
      child: ColoredBox(
        color: Colors.black,
        child: Stack(
          alignment: Alignment.center,
          children: [
            Icon(
              play ? Icons.play_circle_fill_rounded : icon,
              size: 52,
              color: Colors.white.withValues(alpha: 0.9),
            ),
            PositionedDirectional(
              start: 10,
              bottom: 8,
              child: Text(
                '$label · ${megabytes(size)}',
                style: const TextStyle(
                  fontFamily: AppFonts.sans,
                  fontSize: 12,
                  color: Colors.white,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Unloaded extends StatelessWidget {
  const _Unloaded({required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.broken_image_outlined, color: AppColors.outline),
            const SizedBox(height: 6),
            Text(
              message,
              textAlign: TextAlign.center,
              style: TextStyle(
                fontFamily: AppFonts.sans,
                fontSize: 12.5,
                color: AppColors.onSurfaceVariant,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// A photo from the chat, full screen on black, to pinch and pan.
class PhotoViewer extends StatelessWidget {
  const PhotoViewer({super.key, required this.url});

  final Uri url;

  static Route<void> route({required Uri url}) => MaterialPageRoute(
    fullscreenDialog: true,
    builder: (_) => PhotoViewer(url: url),
  );

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        backgroundColor: Colors.black,
        foregroundColor: Colors.white,
        title: Text(
          l.supportPhoto,
          style: const TextStyle(fontFamily: AppFonts.sans, fontSize: 16),
        ),
      ),
      body: SafeArea(
        child: InteractiveViewer(
          maxScale: 5,
          child: Center(
            child: Image.network(
              url.toString(),
              fit: BoxFit.contain,
              errorBuilder: (context, _, _) =>
                  _Unloaded(message: l.supportPhotoFailed),
            ),
          ),
        ),
      ),
    );
  }
}
