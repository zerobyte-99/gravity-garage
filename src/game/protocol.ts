/** LAN race messages shared by client and server. */
import type { Build, Vehicle } from "./rules.ts";
import type { Level } from "./level.ts";

/** 3: planes, difficulty and more tracks. An older open page must be reloaded to join. */
export const PROTOCOL = 3;
export const MAX_PLAYERS = 4;
export const MAX_ROOMS = 12;
export const MAX_BYTES = 8 * 1024;
export const MAX_PER_SECOND = 40;
export const RECONNECT_MS = 10_000;
export const LOAD_TIMEOUT_MS = 20_000;
export const COUNTDOWN_MS = 3_000;
export const AFTER_FIRST_MS = 45_000;
export const RACE_LIMIT_MS = 180_000;
export const POSE_HZ = 15;
export const INTERPOLATION_MS = 100;
export const EXTRAPOLATION_MS = 200;
export const NAME_PATTERN = /^[\p{L}\p{N}\- ]{1,12}$/u;

export type RoomState = "lobby" | "loading" | "racing" | "results";
export interface PlayerInfo { id: string; name: string; build: Build; ready: boolean; connected: boolean }
export interface Pose { s: number; position: number[]; quaternion: number[]; velocity: number[]; boost: boolean }
export interface PlayerPose extends Pose { id: string }
export interface Standing { id: string; name: string; finished: boolean; timeMs: number | null; penaltyMs: number; gems: number; place: number }

export interface ServerMessages {
  welcome: { playerId: string; token: string; roomId: string };
  lobby: { code: string; hostId: string; trackId: string; vehicle: Vehicle; level: Level; state: RoomState; players: PlayerInfo[]; notice: string | null };
  prepare: { raceId: string; trackId: string; level: Level; builds: PlayerInfo[] };
  countdown: { raceId: string; startAt: number };
  pong: { clientTime: number; serverTime: number };
  snapshot: { serverTime: number; players: PlayerPose[] };
  progress: { gate: number; penaltyMs: number; timeMs: number | null };
  finished: { results: Standing[] };
  error: { code: ErrorCode; retryable: boolean };
}
export type ErrorCode =
  | "bad-code" | "full" | "running" | "name" | "busy" | "not-host" | "not-ready" | "too-few"
  | "expired" | "invalid" | "rate";

export const ERROR_TEXT: Record<ErrorCode, string> = {
  "bad-code": "Koden finns inte. Kontrollera siffrorna.",
  full: "Rummet är fullt. Fyra förare får plats.",
  running: "Loppet har redan startat. Försök igen efter målgång.",
  name: "Namnet får ha 1–12 bokstäver, siffror, blanksteg eller bindestreck.",
  busy: "Servern har för många rum just nu.",
  "not-host": "Bara värden kan starta.",
  "not-ready": "Alla förare måste vara redo.",
  "too-few": "Minst två förare behövs.",
  expired: "Platsen har gått förlorad. Gå med på nytt.",
  invalid: "Meddelandet kunde inte läsas. Ladda om sidan och försök igen.",
  rate: "För många meddelanden.",
};
