// Starlight Strikers: shared pitch geometry, kits and match tuning.
export const VIEW = { width: 1280, height: 800 };
export const PITCH = { left: 96, right: 1184, top: 156, bottom: 694 };
PITCH.width = PITCH.right - PITCH.left;
PITCH.height = PITCH.bottom - PITCH.top;
PITCH.centerX = (PITCH.left + PITCH.right) / 2;
PITCH.centerY = (PITCH.top + PITCH.bottom) / 2;
export const GOAL = { halfMouth: 54, depth: 36, barHeight: 48 };
export const MATCH = {
  halfRealSeconds: 78,
  displayMinutes: 90,
  playerRadius: 15,
  ballRadius: 9,
  walkSpeed: 238,
  sprintSpeed: 348,
  aiBaseSpeed: 232,
  passSpeed: 560,
  throughSpeed: 640,
  shotMinSpeed: 620,
  shotMaxSpeed: 1080,
  ballFriction: 0.42,
  tackleRange: 46,
  tackleCooldown: 0.85,
};
export const DIFFICULTIES = [
  { id: "friendly", label: "Friendly", aiSpeed: 0.86, press: 0.62, shotSkill: 0.72, blurb: "Learn the moves" },
  { id: "league", label: "League", aiSpeed: 1.0, press: 0.9, shotSkill: 0.88, blurb: "A proper match" },
  { id: "cup", label: "Cup Final", aiSpeed: 1.13, press: 1.18, shotSkill: 1.02, blurb: "They want the trophy" },
];
export const TEAMS = [
  {
    id: "ember", name: "Ember", fullName: "Ember Strikers", short: "EMB",
    jersey: "#0db5a6", jerseyDark: "#067a70", trim: "#ffd84d", shorts: "#ffffff",
    socks: "#067a70", keeper: "#ffd84d", keeperTrim: "#20242e",
    names: ["Rafi", "Bimo", "Saka", "Dimas", "Raka", "Arka"],
    roles: ["GK", "LB", "RB", "CM", "AM", "ST"],
    numbers: [1, 3, 4, 8, 10, 9],
  },
  {
    id: "harbor", name: "Harbor", fullName: "Harbor Rovers", short: "HAR",
    jersey: "#e63b4e", jerseyDark: "#a3162c", trim: "#ffffff", shorts: "#1d2a52",
    socks: "#e63b4e", keeper: "#8b5cf6", keeperTrim: "#ffffff",
    names: ["Vito", "Marco", "Luka", "Tomas", "Iker", "Nico"],
    roles: ["GK", "LB", "RB", "CM", "AM", "ST"],
    numbers: [1, 2, 5, 6, 11, 7],
  },
];
// Formation in own-half coordinates: x runs from own goal (0) to attack (1).
export const FORMATION = [
  { x: 0.035, y: 0.50 },
  { x: 0.20, y: 0.24 },
  { x: 0.20, y: 0.76 },
  { x: 0.40, y: 0.36 },
  { x: 0.44, y: 0.64 },
  { x: 0.63, y: 0.50 },
];
export const SKIN_TONES = ["#f2c79b", "#d99a63", "#a96b3f", "#7a4a2b", "#f6d7b8", "#c98552"];
export const HAIR_COLORS = ["#201713", "#3b2416", "#111111", "#5a3a1e", "#222222", "#402a18"];
export function clamp(value, low, high) { return Math.max(low, Math.min(high, value)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
export function angleTo(a, b) { return Math.atan2(b.y - a.y, b.x - a.x); }
export function seededRandom(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export function formatClock(displayMinutesFloat) {
  const totalSeconds = Math.max(0, Math.floor(displayMinutesFloat * 60));
  const mm = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const ss = String(totalSeconds % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}
