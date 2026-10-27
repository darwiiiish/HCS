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
}

export interface PushResult {
  sent: number;
  /** Phones Firebase says it no longer reaches: the app was removed, say. */
  gone: string[];
}

/** The Android channel the app files horse notifications under. */
export const HORSE_CHANNEL = 'horses';

/** Sends notifications to phones. The e2e tests swap in a fake. */
export abstract class PushTransport {
  abstract send(push: OutgoingPush): Promise<PushResult>;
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

  async send({ tokens, title, body, data, image }: OutgoingPush): Promise<PushResult> {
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
          channelId: HORSE_CHANNEL,
          icon: 'ic_notification',
          color: '#7D5419',
          sound: 'default',
        },
      },
      apns: {
        // mutable-content hands it to the app's extension, which fetches the face.
        payload: { aps: { sound: 'default', mutableContent: !!image } },
        fcmOptions: image ? { imageUrl: image } : undefined,
      },
    });
    const gone: string[] = [];
    response.responses.forEach((r, i) => {
      const code = r.error?.code ?? '';
      if (!r.success && GONE.some((g) => code.endsWith(g))) gone.push(tokens[i]);
    });
    return { sent: response.successCount, gone };
  }

  close(): Promise<void> {
    return deleteApp(this.app);
  }
}

/**
 * Without a Firebase key (development): sends nothing, and logs what would
 * have been sent.
 */
export class LogPushTransport extends PushTransport {
  private readonly logger = new Logger('Push');

  async send(push: OutgoingPush): Promise<PushResult> {
    this.logger.log(
      `Not sent (FIREBASE_* unset): to ${push.tokens.length} phone(s), "${push.title}" / "${push.body}"`,
    );
    return { sent: 0, gone: [] };
  }
}
