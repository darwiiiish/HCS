// The API's shapes, as backend/src returns them.

export type Role = 'admin' | 'member';
export type CoatPreset = 'black' | 'chestnut' | 'pinto' | 'dapple_grey' | 'grey' | 'bay';
export type HorseStatus = 'stabled' | 'training' | 'turned_out' | 'veterinary';
export type EventKind = 'drink' | 'feed' | 'activity' | 'posture' | 'care';

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  isActive: boolean;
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
  stall: { id: string; code: string; label: string | null; streamUrl: string | null } | null;
  owner: { id: string; fullName: string; email: string } | null;
}

export interface Camera {
  id: string;
  stallId: string;
  name: string;
  streamUrl: string | null;
}

export interface Stall {
  id: string;
  code: string;
  label: string | null;
  horse: { id: string; name: string; owner: { id: string; fullName: string } | null } | null;
  cameras: Camera[];
}

export interface VisionSource {
  id: string;
  name: string;
  keyPrefix: string;
  cameraId: string | null;
  isActive: boolean;
  lastSeenAt: string | null;
  createdAt: string;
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
