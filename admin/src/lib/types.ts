// The API's shapes, as backend/src returns them.

export type Role = 'admin' | 'member';
/** A language the mobile app is offered in. */
export type Language = 'en' | 'ar' | 'he';
export type CoatPreset = 'black' | 'chestnut' | 'pinto' | 'dapple_grey' | 'grey' | 'bay';
export type HorseStatus = 'stabled' | 'training' | 'turned_out' | 'veterinary';
export type EventKind = 'drink' | 'feed' | 'activity' | 'posture' | 'care' | 'away';

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  isActive: boolean;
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
  status: HorseStatus;
  groomName: string;
  targets: { waterLitres: number; feedKg: number; activeHours: number; careVisits: number };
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
  hydration: { target: number; events: { at: string; seconds: number; litres: number }[] };
  nutrition: { consumed: number; ration: number; feeds: { name: string; at: string; minutes: number; kilograms: number }[] };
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
  litres: number;
  litresTarget: number;
  kilograms: number;
  eaten: number;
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

export const HORSE_STATUSES: { value: HorseStatus; label: string }[] = [
  { value: 'stabled', label: 'Stabled' },
  { value: 'training', label: 'In training' },
  { value: 'turned_out', label: 'Turned out' },
  { value: 'veterinary', label: 'Veterinary' },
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
