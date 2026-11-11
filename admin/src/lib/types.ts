// The API's shapes, as backend/src returns them.

export type Role = 'admin' | 'member';
/** What a member has signed up for with HCS; an admin sets it. */
export type MembershipPlan = 'caring' | 'diagnosing';
/** A language the mobile app is offered in. */
export type Language = 'en' | 'ar' | 'he';
export type CoatPreset = 'black' | 'chestnut' | 'pinto' | 'dapple_grey' | 'grey' | 'bay';
export type EventKind = 'drink' | 'feed' | 'activity' | 'posture' | 'care' | 'away';

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  plan: MembershipPlan;
  isActive: boolean;
  /**
   * When the member deleted their own account from the app, or null. Such
   * an account is deactivated until it is restored or deleted for good.
   */
  deletedAt: string | null;
  /** When an account the member deleted is deleted for good, unless restored. */
  purgeAt: string | null;
  /** The languages the member may switch the app between; never empty. */
  languages: Language[];
  /** The one of [languages] the member picked in the app. */
  language: Language;
  createdAt: string;
  horseCount?: number;
}

export interface Horse {
  id: string;
  name: string;
  breed: string;
  age: number;
  birthYear: number;
  heightHands: number;
  discipline: string;
  coat: string;
  coatPreset: CoatPreset;
  lineage: string;
  groomName: string;
  targets: { waterLitres: number; feedKg: number };
  /** The horse's own goal for each vital; null follows the stable's (VitalSetting). */
  goals: {
    drinkingMinutes: number | null;
    eatingHours: number | null;
    activeHours: number | null;
    careVisits: number | null;
  };
  /** The horse's own words for its vitals' "why" sheets; the stable's elsewhere. */
  goalNotes: Partial<Record<VitalName, GoalNote>>;
  stall: { id: string; code: string; label: string | null; cameras: number } | null;
  owner: { id: string; fullName: string; email: string } | null;
}

export interface Camera {
  id: string;
  stallId: string;
  name: string;
  /** The RTSP address the relay pulls; may hold the camera's password. */
  streamUrl: string | null;
  /** The YOLO key's first characters; null when the camera has none. */
  keyPrefix: string | null;
  /** When the camera's YOLO pipeline last posted. */
  lastSeenAt: string | null;
  /** What that pipeline last said it sees; null before its first heartbeat. */
  visionStatus: VisionStatus | null;
  /** Its feeder and waterer, as drawn over the picture. */
  zones: Zone[];
  createdAt: string;
}

/**
 * A feeder or waterer in a camera's picture: x, y, w, h are fractions of it
 * from the top left; rate is kg (feed) or litres (water) a minute.
 */
export interface Zone {
  id: string;
  kind: 'feed' | 'water';
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rate: number;
}

/** What a camera's YOLO pipeline sees right now, from its heartbeat. */
export interface VisionStatus {
  posture: 'standing' | 'lying_down' | null;
  confidence: number | null;
  /** A person is in the stall. */
  person: boolean;
  /** The horse is in view; false once it has been gone a while. */
  horse?: boolean;
  /** At a feeder or waterer zone; absent from older pipelines. */
  doing?: 'eating' | 'drinking' | null;
  at: string;
}

/** One box the model found in a frame; box is x1, y1, x2, y2 as fractions of the picture. */
export interface SightBox {
  label: 'standing' | 'lying_down' | 'person' | 'head';
  score: number;
  box: [number, number, number, number];
}

/** What one analysed frame of a camera showed (camera.sight, about 1 a second). */
export interface CameraSight {
  cameraId: string;
  /** When the frame was captured. */
  at: string;
  posture: 'standing' | 'lying_down' | null;
  confidence: number | null;
  /** Since when the posture holds: the first frame that showed it. */
  postureSince: string | null;
  /** A person is in this frame. */
  person: boolean;
  /** A stall visit is running. */
  visit: boolean;
  horse: boolean;
  doing: 'eating' | 'drinking' | null;
  boxes: SightBox[];
}

/** A ticket to watch a camera through the media relay. */
export interface StreamTicket {
  cameraId: string;
  name: string;
  path: string;
  token: string;
  expiresAt: string;
}

export interface Stall {
  id: string;
  code: string;
  label: string | null;
  horse: { id: string; name: string; owner: { id: string; fullName: string } | null } | null;
  cameras: Camera[];
}

export interface HorseEvent {
  id: string;
  kind: EventKind;
  startedAt: string;
  endedAt: string | null;
  data: Record<string, unknown>;
  confidence: number | null;
  source: 'vision' | 'admin';
  stallId: string | null;
}

export interface HorseDay {
  date: string;
  wellness: number;
  /** Time spent drinking and eating, against a full day's standard (seconds). */
  hydration: { targetSeconds: number; events: { at: string; seconds: number }[] };
  nutrition: { targetSeconds: number; feeds: { name: string; at: string; minutes: number; seconds: number }[] };
  activity: { score: number; goalHours: number; sessions: { name: string; at: string; minutes: number; place: string }[] };
  care: { groom: string; scheduled: number; entries: { task: string; note: string; at: string; minutes: number }[] };
  behaviour: { kind: string; at: string; minutes: number | null }[];
  /** Out of the stall, newest first. */
  away: { at: string; until: string; minutes: number }[];
  /** long_lie: lying down longer than the API's LONG_LIE_MINUTES. */
  alerts: { kind: 'long_lie'; since: string; minutes: number }[];
  /** Today only, for a stall with a keyed camera; else null. */
  vision: { watching: boolean; lastSeenAt: string | null; inStall: boolean | null } | null;
}

export interface ReportMoment {
  at: string;
  place: string;
  title: string;
}

export interface DailyReport {
  id: string | null;
  date: string;
  title: string;
  mood: string;
  wellness: number;
  /** Time at the waterer and the feeder, and how many times. */
  drinkingSeconds: number;
  drinks: number;
  eatingSeconds: number;
  meals: number;
  activeHours: number;
  activeGoalHours: number;
  careVisits: number;
  careScheduled: number;
  moments: ReportMoment[];
  provisional: boolean;
  edited: boolean;
}

/** In the order the app lists them, each named in its own language too. */
export const LANGUAGES: { value: Language; label: string; native: string }[] = [
  { value: 'en', label: 'English', native: 'English' },
  { value: 'ar', label: 'Arabic', native: 'العربية' },
  { value: 'he', label: 'Hebrew', native: 'עברית' },
];

/** In the order they are offered in the member form. */
export const PLANS: { value: MembershipPlan; label: string }[] = [
  { value: 'caring', label: 'Caring Plan' },
  { value: 'diagnosing', label: 'Diagnosing Plan' },
];

export const planLabel = (plan: MembershipPlan) =>
  PLANS.find((p) => p.value === plan)?.label ?? plan;

export const languageLabel = (language: Language) =>
  LANGUAGES.find((l) => l.value === language)?.label ?? language;

export const COAT_PRESETS: { value: CoatPreset; label: string }[] = [
  { value: 'black', label: 'Black' },
  { value: 'chestnut', label: 'Chestnut' },
  { value: 'pinto', label: 'Pinto' },
  { value: 'dapple_grey', label: 'Dapple grey' },
  { value: 'grey', label: 'Grey' },
  { value: 'bay', label: 'Bay' },
];

/** A vision-language model's reading of one camera frame (VLM check). */
export interface VlmVerdict {
  image_quality: 'good' | 'poor' | 'unusable';
  horse_visible: boolean;
  posture: 'standing' | 'lying_sternal' | 'lying_lateral' | 'rolling' | 'not_visible' | 'unclear';
  activity:
    | 'eating'
    | 'drinking'
    | 'resting'
    | 'moving'
    | 'standing_idle'
    | 'being_handled'
    | 'other'
    | 'unclear';
  at_zone: 'feed' | 'water' | 'none' | 'unclear';
  zone_label: string;
  person_present: boolean;
  person_activity: string;
  concern: 'none' | 'watch' | 'urgent';
  concern_signs: string[];
  evidence: string;
  summary: string;
  confidence: 'low' | 'medium' | 'high';
}

/** POST /admin/cameras/:id/vlm-check: the verdict next to what YOLO said. */
export interface VlmCheck {
  model: string;
  verdict: VlmVerdict;
  yolo: VisionStatus | null;
  agrees: { posture: boolean | null; person: boolean | null; doing: boolean | null };
  context: string;
  usage: { inputTokens: number; outputTokens: number };
  latencyMs: number;
}

// ── The Inbox ────────────────────────────────────────────────────────────────

/** Where a conversation began: the landing page, the app, or an email. */
export type ConversationSource = 'form' | 'app' | 'email';
export type ConversationStatus = 'open' | 'closed';
export type DeliveryStatus =
  | 'received'
  | 'queued'
  | 'sent'
  | 'delivered'
  | 'bounced'
  | 'complained'
  | 'failed';

export interface ConversationSummary {
  id: string;
  contactEmail: string;
  contactName: string;
  subject: string;
  source: ConversationSource;
  status: ConversationStatus;
  unread: boolean;
  lastMessageAt: string;
  createdAt: string;
  /** Set when the person is a member of the club. */
  member: { id: string; fullName: string } | null;
  /**
   * A member's support chat: when they last opened it, so support's messages
   * from before then are seen. Null otherwise.
   */
  memberReadAt: string | null;
  /** Answered in the member's app rather than by email. */
  chat: boolean;
  preview: string;
}

export interface InboxMessage {
  id: string;
  direction: 'inbound' | 'outbound';
  bodyText: string;
  /** The whole email, quoted history included, when it differs. */
  fullText: string | null;
  bodyHtml: string | null;
  /**
   * An email's attachments are only listed (url null); a photo or video a
   * member sends from the app's chat is kept, with a signed link to it.
   */
  attachments: { filename: string; contentType: string; size: number; url: string | null }[];
  deliveryStatus: DeliveryStatus;
  error: string | null;
  spam: boolean;
  /** The admin who wrote it; null for the club's automatic emails. */
  author: { id: string; fullName: string } | null;
  /** Support chats: the earlier message this one answers. */
  replyTo: {
    id: string;
    fromSupport: boolean;
    text: string;
    /** What it carries, for a quote of a photo or video with no words. */
    attachment: 'image' | 'video' | null;
  } | null;
  /** Support chats: the member's emoji on it, and support's. */
  reactions: { member: string | null; support: string | null };
  createdAt: string;
}

/** The emoji a support chat message can take (the API's REACTIONS). */
export const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'] as const;

export interface Conversation extends ConversationSummary {
  messages: InboxMessage[];
}

export const SOURCE_LABELS: Record<ConversationSource, string> = {
  form: 'Form',
  app: 'App chat',
  email: 'Email',
};

export type VitalName = 'hydration' | 'nutrition' | 'activity' | 'care';

export const VITAL_NAMES: VitalName[] = ['hydration', 'nutrition', 'activity', 'care'];

/** What a goal's "why" sheet says, in each of the app's languages; {goal} is the number. */
export interface GoalNote {
  en: string;
  ar: string;
  he: string;
}

/** Research or guidance a vital's goal rests on, as the app lists it. */
export interface VitalSource {
  name: string;
  url: string;
  summary: { en: string; ar: string; he: string };
}

/** One of the four vitals as the stable sets it (/admin/vitals). */
export interface VitalSetting {
  vital: VitalName;
  target: number;
  unit: 'minutes' | 'hours' | 'visits';
  min: number;
  max: number;
  /** Above the sources; English empty: the app's own words. */
  why: GoalNote;
  sources: VitalSource[];
  updatedAt: string;
}

export const VITAL_LABELS: Record<VitalName, { title: string; goal: string }> = {
  hydration: { title: 'Hydration', goal: 'Drinking a day' },
  nutrition: { title: 'Nutrition', goal: 'Eating a day' },
  activity: { title: 'Activity', goal: 'Out of the stall a day' },
  care: { title: 'Care', goal: 'Care visits a day' },
};
