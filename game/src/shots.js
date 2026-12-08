// Deterministic screenshot scenes (?shot=play|title|goal|fulltime) posed from real match state.
import { PITCH } from "./config.js";
import { givePossession, setBanner, spawnConfetti } from "./match.js";

function pose(state, team, index, x, y, facing = 0, speed = 210) {
  const p = state.players.find((q) => q.team === team && q.index === index);
  p.x = x; p.y = y; p.facing = facing; p.speedNow = speed; p.runPhase = index * 2.1 + team;
  return p;
}
function spreadForAttack(state) {
  // Ember break forward (teal, left to right); Harbor scramble back (red).
  pose(state, 0, 0, 150, 425, 0, 40);
  pose(state, 0, 1, 330, 262, 0.25);
  pose(state, 0, 2, 356, 596, -0.2);
  pose(state, 0, 3, 560, 330, 0.1);
  pose(state, 0, 4, 690, 520, -0.35);
  pose(state, 0, 5, 918, 392, -0.12, 300);
  pose(state, 1, 0, 1118, 452, Math.PI, 120);
  pose(state, 1, 1, 880, 300, 2.8);
  pose(state, 1, 2, 980, 560, -2.9);
  pose(state, 1, 3, 742, 408, 3.0);
  pose(state, 1, 4, 612, 566, 2.7);
  pose(state, 1, 5, 472, 448, 3.1);
}
export function applyShotScene(state, shot) {
  state.time = 12.4;
  state.score = [2, 1];
  state.clockMinutes = 67.4;
  state.half = 2;
  state.dirs = [1, -1]; // posed attack runs left-to-right for readability
  state.stats[0] = { shots: 9, onTarget: 5, passes: 64, tackles: 7, possession: 58 };
  state.stats[1] = { shots: 6, onTarget: 3, passes: 41, tackles: 9, possession: 42 };
  state.crowd = 0.72;
  spreadForAttack(state);
  if (shot === "title") {
    state.screen = "title";
    state.score = [0, 0]; state.clockMinutes = 0; state.half = 1;
    state.commentary = "Welcome to Starlight Park. Ember in teal, Harbor in red.";
    givePossession(state, state.players.find((p) => p.team === 0 && p.role === "ST"));
    return true;
  }
  if (shot === "goal") {
    state.screen = "goal";
    state.score = [3, 1];
    state.clockMinutes = 78.2;
    const scorer = pose(state, 0, 5, 1046, 470, 0.4, 0);
    scorer.celebrate = 2;
    for (const p of state.players) if (p.team === 0) p.celebrate = 2;
    pose(state, 1, 0, 1128, 512, Math.PI, 0).diveTimer = 0.3;
    state.players.find((p) => p.team === 1 && p.isKeeper).diveDir = 1;
    state.ball.owner = null; state.ball.lastTouch = scorer;
    state.ball.x = PITCH.right + 18; state.ball.y = PITCH.centerY - 26; state.ball.z = 18;
    state.ball.trail = [];
    for (let i = 0; i < 16; i++) state.ball.trail.push({ x: 1010 + i * 12, y: 462 - i * 4.4, life: 0.28 });
    state.lastScorer = scorer;
    spawnConfetti(state, 1050, 400);
    setBanner(state, "GOAL!", "Arka scores for Ember Strikers", 2.6);
    state.commentary = "GOAL! Arka buries it — the crowd goes wild!";
    state.crowd = 1;
    return true;
  }
  if (shot === "fulltime") {
    state.screen = "fulltime";
    state.score = [3, 1]; state.clockMinutes = 90; state.half = 2;
    state.banner = null;
    givePossession(state, state.players.find((p) => p.team === 0 && p.role === "AM"));
    state.commentary = "Full time at Starlight Park.";
    return true;
  }
  if (shot === "play") {
    state.screen = "play";
    // A through ball in flight: Raka has just threaded it, Arka sprints onto it.
    const passer = state.players.find((p) => p.team === 0 && p.role === "AM");
    const striker = state.players.find((p) => p.team === 0 && p.role === "ST");
    state.ball.owner = null; state.ball.lastTouch = passer; state.ball.intended = striker;
    state.ball.x = 812; state.ball.y = 452; state.ball.z = 6;
    state.ball.vx = 560; state.ball.vy = -120; state.ball.speed = 573;
    state.ball.trail = [];
    for (let i = 0; i < 15; i++) state.ball.trail.push({ x: 700 + i * 8, y: 506 - i * 3.8, life: 0.28 });
    state.controlledId = striker.id;
    state.charging = false; state.charge = 0;
    state.commentary = "Threaded through for Arka! Harbor are stretched…";
    return true;
  }
  return false;
}
export function shotFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get("shot");
}
