// Squads, formations, stamina and player movement.
import { FORMATION, HAIR_COLORS, MATCH, PITCH, SKIN_TONES, TEAMS, clamp } from "./config.js";

export function createSquads() {
  const players = [];
  TEAMS.forEach((team, teamIndex) => {
    FORMATION.forEach((spot, i) => {
      players.push({
        id: teamIndex * 10 + i, team: teamIndex, index: i,
        name: team.names[i], role: team.roles[i], number: team.numbers[i],
        home: { ...spot }, x: 0, y: 0, vx: 0, vy: 0, facing: teamIndex === 0 ? 0 : Math.PI,
        speedNow: 0, runPhase: i * 1.7 + teamIndex, stamina: 1,
        tackleTimer: 0, lungeTimer: 0, diveTimer: 0, diveDir: 0, celebrate: 0,
        skin: SKIN_TONES[(i + teamIndex * 3) % SKIN_TONES.length],
        hair: HAIR_COLORS[(i * 2 + teamIndex) % HAIR_COLORS.length],
        isKeeper: i === 0,
      });
    });
  });
  return players;
}
export function formationPoint(player, dir, ball, teamHasBall) {
  // Shift the whole block toward the ball so the team stays compact.
  const ballT = clamp((ball.x - PITCH.left) / PITCH.width, 0, 1);
  const ownT = dir > 0 ? ballT : 1 - ballT;
  const push = teamHasBall ? 0.13 : -0.05;
  const shift = (ownT - 0.5) * 0.34 + push;
  const fx = clamp(player.home.x + shift * (player.isKeeper ? 0.12 : 1), 0.02, 0.97);
  const fy = clamp(player.home.y + ((ball.y - PITCH.centerY) / PITCH.height) * 0.16, 0.06, 0.94);
  return {
    x: dir > 0 ? PITCH.left + fx * PITCH.width : PITCH.right - fx * PITCH.width,
    y: PITCH.top + fy * PITCH.height,
  };
}
export function placeAtFormation(players, dirs, ball) {
  for (const p of players) {
    const spot = formationPoint(p, dirs[p.team], { x: PITCH.centerX, y: PITCH.centerY }, false);
    p.x = spot.x; p.y = spot.y; p.vx = 0; p.vy = 0;
    p.facing = dirs[p.team] > 0 ? 0 : Math.PI;
    p.tackleTimer = 0; p.lungeTimer = 0; p.diveTimer = 0;
  }
  if (ball) { ball.x = PITCH.centerX; ball.y = PITCH.centerY; }
}
export function movePlayerToward(player, target, speed, dt, arriveRadius = 8) {
  const dx = target.x - player.x, dy = target.y - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < arriveRadius) { player.speedNow *= 0.7; return dist; }
  const step = Math.min(dist, speed * dt);
  player.x += (dx / dist) * step;
  player.y += (dy / dist) * step;
  player.facing = Math.atan2(dy, dx);
  player.speedNow = speed;
  player.runPhase += dt * (6 + speed / 26);
  return dist;
}
export function movePlayerByVector(player, vector, speed, dt) {
  if (!vector.active) { player.speedNow *= 0.72; return; }
  player.x += vector.x * speed * dt;
  player.y += vector.y * speed * dt;
  player.facing = Math.atan2(vector.y, vector.x);
  player.speedNow = speed * Math.hypot(vector.x, vector.y);
  player.runPhase += dt * (6 + player.speedNow / 26);
}
export function keepPlayerOnPitch(player, allowGoalArea = false) {
  const pad = allowGoalArea ? -18 : 14;
  player.x = clamp(player.x, PITCH.left + pad, PITCH.right - pad);
  player.y = clamp(player.y, PITCH.top + 12, PITCH.bottom - 12);
}
export function updateStamina(player, sprinting, dt) {
  if (sprinting && player.speedNow > 40) player.stamina = clamp(player.stamina - dt * 0.16, 0.12, 1);
  else player.stamina = clamp(player.stamina + dt * 0.055, 0.12, 1);
}
export function sprintSpeedFor(player) {
  return MATCH.walkSpeed + (MATCH.sprintSpeed - MATCH.walkSpeed) * (0.45 + player.stamina * 0.55);
}
export function nearestPlayer(players, point, filter = () => true) {
  let best = null, bestDist = Infinity;
  for (const p of players) {
    if (!filter(p)) continue;
    const d = Math.hypot(p.x - point.x, p.y - point.y);
    if (d < bestDist) { bestDist = d; best = p; }
  }
  return best;
}
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i], b = players[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = MATCH.playerRadius * 1.55;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        a.x -= (dx / d) * push; a.y -= (dy / d) * push;
        b.x += (dx / d) * push; b.y += (dy / d) * push;
      }
    }
  }
}
