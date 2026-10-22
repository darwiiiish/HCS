import UserNotifications

/// Puts the horse's face beside its notification on an iPhone. HCS sends
/// each horse notification with a link to the face of a horse in its coat
/// (the API's /faces/<coat>.jpg) in Firebase's `fcm_options.image`; iOS
/// hands the notification here first, the face is fetched and attached, and
/// the phone shows it beside the words. Should the face not arrive in time,
/// the notification is shown as it came, without one.
class NotificationService: UNNotificationServiceExtension {
  private var contentHandler: ((UNNotificationContent) -> Void)?
  private var content: UNMutableNotificationContent?

  override func didReceive(
    _ request: UNNotificationRequest,
    withContentHandler contentHandler: @escaping (UNNotificationContent) -> Void
  ) {
    self.contentHandler = contentHandler
    guard let content = request.content.mutableCopy() as? UNMutableNotificationContent else {
      contentHandler(request.content)
      return
    }
    self.content = content
    guard let options = content.userInfo["fcm_options"] as? [String: Any],
          let link = options["image"] as? String,
          let url = URL(string: link) else {
      deliver()
      return
    }
    URLSession.shared.downloadTask(with: url) { [weak self] file, _, _ in
      if let file, let self, let content = self.content {
        // An attachment is recognised by its file's extension.
        let face = file.deletingLastPathComponent()
          .appendingPathComponent(UUID().uuidString + ".jpg")
        if (try? FileManager.default.moveItem(at: file, to: face)) != nil,
           let attachment = try? UNNotificationAttachment(identifier: "face", url: face) {
          content.attachments = [attachment]
        }
      }
      self?.deliver()
    }.resume()
  }

  /// iOS is about to give up waiting: show it as it is.
  override func serviceExtensionTimeWillExpire() {
    deliver()
  }

  /// Hands the notification back, once.
  private func deliver() {
    guard let contentHandler, let content else { return }
    self.contentHandler = nil
    contentHandler(content)
  }
}
