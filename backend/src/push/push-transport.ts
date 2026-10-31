import { Logger } from '@nestjs/common';
import { App, cert, deleteApp, initializeApp } from 'firebase-admin/app';
import { getMessaging, Messaging } from 'firebase-admin/messaging';
import { PushText } from './push-text';

/** A notification for one member's phones. */
export interface OutgoingPush extends PushText {
  /** The phones' registration tokens, which the app registers. */
  tokens: string[];
  /**
   * What the app reads when the notification is tapped: what it is about
   * (`type`), and which horse and day.
   */
  data: Record<string, string>;
  /** A picture beside it (the horse's face), at an address anyone can open. */
  image?: string;
  /** The Android channel it is filed under; the horses' unless given. */
  channel?: string;
  /**
   * Shown in place of the phone's earlier notification with the same tag,
   * rather than beside it: Android's tag, and an iPhone's collapse id.
   */
  tag?: string;
  /** The number on the app's icon on an iPhone. */
  badge?: number;
}

export interface PushResult {
  sent: number;
  /** Phones Firebase says it no longer reaches: the app was removed, say. */
  gone: string[];
}

/** The Android channel the app files horse notifications under. */
export const HORSE_CHANNEL = 'horses';

/** The Android channel the app files support's answers under. */
export const SUPPORT_CHANNEL = 'support';

/**
 * The tag support's answers share, so the newest replaces the one before:
 * the id of the app's own notification for them (PhoneSupportAlerts), which
 * an Android phone gives every tagged notification and an iPhone takes from
 * the collapse id. So the app's notification and Firebase's are one.
 */
export const SUPPORT_TAG = '0';

/** Sends notifications to phones. The e2e tests swap in a fake. */
export abstract class PushTransport {
  abstract send(push: OutgoingPush): Promise<PushResult>;

  /**
   * Sets the number on the app's icon on the iPhones with [tokens], showing
   * nothing: support's answers were read. (Android's goes with the
   * notifications themselves.)
   */
  abstract setBadge(tokens: string[], badge: number): Promise<PushResult>;
}

/** A Firebase service account's key (Project settings → Service accounts). */
export interface FirebaseCredentials {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

/** Firebase's answer for a phone it will never reach again: the app removed, say. */
const GONE = ['installation-id-not-registered', 'registration-token-not-registered'];

/**
 * Firebase Cloud Messaging: to Android phones directly, and to iPhones
 * through Apple's push service, with the key uploaded to Firebase. Either
 * way the phone shows the notification itself, even when the app is closed.
 */
export class FcmPushTransport extends PushTransport {
  private readonly app: App;
  private readonly messaging: Messaging;

  constructor(credentials: FirebaseCredentials) {
    super();
    this.app = initializeApp({ credential: cert(credentials) }, `hcs-push-${Date.now()}`);
    this.messaging = getMessaging(this.app);
  }

  async send({ tokens, title, body, data, image, channel, tag, badge }: OutgoingPush): Promise<PushResult> {
    if (!tokens.length) return { sent: 0, gone: [] };
    // By registration token: firebase-admin 14 marks them deprecated in
    // favour of installation IDs, but the app's side of those
    // (firebase_messaging 17's register()) can miss the ID it waits for, and
    // a phone that never registers is never told anything.
    const response = await this.messaging.sendEachForMulticast({
      tokens,
      // On an iPhone, the app's notification service extension fetches the
      // image (ios/NotificationService); on Android, the phone does.
      notification: { title, body, imageUrl: image },
      data,
      android: {
        priority: 'high',
        notification: {
          channelId: channel ?? HORSE_CHANNEL,
          tag,
          icon: 'ic_notification',
          color: '#7D5419',
          sound: 'default',
        },
      },
      apns: {
        headers: tag ? { 'apns-collapse-id': tag } : undefined,
        // mutable-content hands it to the app's extension, which fetches the face.
        payload: { aps: { sound: 'default', mutableContent: !!image, badge } },
        fcmOptions: image ? { imageUrl: image } : undefined,
      },
    });
    return resultOf(tokens, response);
  }

  async setBadge(tokens: string[], badge: number): Promise<PushResult> {
    if (!tokens.length) return { sent: 0, gone: [] };
    const response = await this.messaging.sendEachForMulticast({
      tokens,
      // Apple files a badge-only notification as an alert one, shown at once.
      apns: {
        headers: { 'apns-push-type': 'alert', 'apns-priority': '10' },
        payload: { aps: { badge } },
      },
    });
    return resultOf(tokens, response);
  }

  close(): Promise<void> {
    return deleteApp(this.app);
  }
}

/**
 * Without a Firebase key (development): sends nothing, and logs what would
 * have been sent.
 */
/** How many of [tokens] Firebase reached, and which it no longer does. */
function resultOf(
  tokens: string[],
  response: { successCount: number; responses: { success: boolean; error?: { code: string } }[] },
): PushResult {
  const gone: string[] = [];
  response.responses.forEach((r, i) => {
    const code = r.error?.code ?? '';
    if (!r.success && GONE.some((g) => code.endsWith(g))) gone.push(tokens[i]);
  });
  return { sent: response.successCount, gone };
}

export class LogPushTransport extends PushTransport {
  private readonly logger = new Logger('Push');

  async setBadge(tokens: string[], badge: number): Promise<PushResult> {
    this.logger.log(`Not sent (FIREBASE_* unset): badge ${badge} to ${tokens.length} phone(s)`);
    return { sent: 0, gone: [] };
  }

  async send(push: OutgoingPush): Promise<PushResult> {
    this.logger.log(
      `Not sent (FIREBASE_* unset): to ${push.tokens.length} phone(s), "${push.title}" / "${push.body}"`,
    );
    return { sent: 0, gone: [] };
  }
}
