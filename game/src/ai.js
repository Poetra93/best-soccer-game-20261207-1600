// Team AI: pressing, support runs, dribbling decisions and goalkeeper dives.
import { GOAL, MATCH, PITCH, clamp, distance } from "./config.js";
import { formationPoint, keepPlayerOnPitch, movePlayerToward, nearestPlayer } from "./players.js";

export function goalMouthCenter(dir) {
  return { x: dir > 0 ? PITCH.right : PITCH.left, y: PITCH.centerY };
}
export function ownGoalCenter(dir) {
  return { x: dir > 0 ? PITCH.left : PITCH.right, y: PITCH.centerY };
}
export function updateGoalkeeper(state, keeper, dt) {
  const dir = state.dirs[keeper.team];
  const goal = ownGoalCenter(dir);
  const ball = state.ball;
  const ballDist = distance(keeper, ball);
  const looseClose = !ball.owner && ballDist < 150 && Math.sign(ball.x - goal.x) === dir;
  let target;
  let speed = 265;
  if (keeper.diveTimer > 0) {
    keeper.diveTimer -= dt;
    const targetY = keeper.diveTargetY ?? keeper.y;
    const step = Math.sign(targetY - keeper.y) * Math.min(Math.abs(targetY - keeper.y), 450 * dt);
    keeper.y += step;
    keeper.speedNow = 450;
    keepPlayerOnPitch(keeper, true);
    return;
  }
  if (looseClose && ball.speed < 420) {
    target = { x: ball.x, y: ball.y }; speed = 300;
  } else {
    const depth = clamp(34 + Math.abs(ball.x - goal.x) * 0.055, 34, 92);
    const trackY = clamp(PITCH.centerY + (ball.y - PITCH.centerY) * 0.8,
      PITCH.centerY - GOAL.halfMouth - 16, PITCH.centerY + GOAL.halfMouth + 16);
    target = { x: goal.x + dir * depth, y: trackY };
    speed = 285;
  }
  movePlayerToward(keeper, target, speed, dt, 4);
  keeper.facing = Math.atan2(ball.y - keeper.y, ball.x - keeper.x);
  keepPlayerOnPitch(keeper, true);
}
export function keeperShouldDive(state, keeper) {
  const ball = state.ball;
  if (ball.owner || ball.speed < 380) return false;
  const dir = state.dirs[keeper.team];
  const goal = ownGoalCenter(dir);
  const headingToGoal = Math.sign(ball.vx) === -dir;
  const nearGoal = Math.abs(ball.x - goal.x) < 300;
  const inLane = Math.abs(ball.y - keeper.y) < 96;
  return headingToGoal && nearGoal && inLane && keeper.diveTimer <= 0;
}
export function startKeeperDive(state, keeper) {
  const ball = state.ball;
  const timeToKeeper = Math.abs(ball.vx) > 1 ? Math.abs((keeper.x - ball.x) / ball.vx) : 0.2;
  const predictedY = ball.y + ball.vy * Math.min(0.45, timeToKeeper);
  keeper.diveDir = predictedY >= keeper.y ? 1 : -1;
  keeper.diveTargetY = clamp(predictedY, PITCH.centerY - GOAL.halfMouth - 10, PITCH.centerY + GOAL.halfMouth + 10);
  keeper.diveTimer = 0.42;
  state.events.push({ type: "dive", player: keeper });
}
export function chooseAiPass(state, carrier) {
  const dir = state.dirs[carrier.team];
  const mates = state.players.filter((p) => p.team === carrier.team && p !== carrier && !p.isKeeper);
  let best = null, bestScore = -Infinity;
  for (const mate of mates) {
    const forward = (mate.x - carrier.x) * dir;
    const openness = Math.min(...state.players.filter((p) => p.team !== carrier.team)
      .map((p) => distance(p, mate)));
    const score = forward * 1.15 + openness * 1.5 - distance(carrier, mate) * 0.35 + Math.random() * 60;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}
export function updateAiTeam(state, team, dt, controlledId) {
  const diff = state.difficulty;
  const ball = state.ball;
  const carrier = ball.owner;
  const teamHasBall = carrier?.team === team;
  const opponents = state.players.filter((p) => p.team === team && !p.isKeeper && p.id !== controlledId);
  const presser = carrier && carrier.team !== team
    ? nearestPlayer(opponents, carrier) : null;
  const container = presser
    ? nearestPlayer(opponents, carrier, (p) => p !== presser) : null;
  for (const p of state.players) {
    if (p.team !== team || p.id === controlledId) continue;
    p.tackleTimer = Math.max(0, p.tackleTimer - dt);
    p.lungeTimer = Math.max(0, p.lungeTimer - dt);
    if (p.isKeeper) { updateGoalkeeper(state, p, dt); continue; }
    if (carrier === p) continue; // carrier handled by dribble logic in match.js
    let target = formationPoint(p, state.dirs[team], ball, teamHasBall);
    let speed = MATCH.aiBaseSpeed * (team === 1 ? diff.aiSpeed : 0.97);
    if (!carrier) {
      const chaser = nearestPlayer(opponents, ball);
      if (p === chaser && ball.speed < 520) { target = { x: ball.x + ball.vx * 0.12, y: ball.y + ball.vy * 0.12 }; speed *= 1.12; }
    } else if (p === presser) {
      const lead = { x: carrier.x + Math.cos(carrier.facing) * 20, y: carrier.y + Math.sin(carrier.facing) * 20 };
      target = lead; speed *= 1.08 * (team === 1 ? diff.press : 1);
      if (distance(p, carrier) < MATCH.tackleRange && p.tackleTimer <= 0 && Math.random() < dt * (team === 1 ? 2.4 : 1.2)) {
        state.pendingAiTackle = p;
      }
    } else if (p === container) {
      const goal = ownGoalCenter(state.dirs[team]);
      target = { x: (carrier.x + goal.x) / 2, y: (carrier.y + goal.y) / 2 };
      speed *= 0.98;
    } else if (teamHasBall && p.role === "ST") {
      target.x += state.dirs[team] * 54; // striker stretches the defence
    }
    movePlayerToward(p, target, speed, dt, 10);
    keepPlayerOnPitch(p);
    if (carrier && carrier.team !== team) p.facing = Math.atan2(ball.y - p.y, ball.x - p.x);
  }
}
export function aiCarrierDecision(state, carrier, dt) {
  const dir = state.dirs[carrier.team];
  const goal = goalMouthCenter(dir);
  const distGoal = distance(carrier, goal);
  const nearestFoe = nearestPlayer(state.players, carrier, (p) => p.team !== carrier.team && !p.isKeeper);
  const pressure = nearestFoe ? distance(nearestFoe, carrier) : 999;
  carrier.decideTimer = (carrier.decideTimer || 0) - dt;
  if (distGoal < 268 && Math.abs(carrier.y - PITCH.centerY) < 190 && carrier.decideTimer <= 0.25) return { action: "shoot" };
  if (carrier.decideTimer <= 0) {
    carrier.decideTimer = 0.55 + Math.random() * 0.5;
    if (pressure < 92 && Math.random() < 0.78) return { action: "pass", target: chooseAiPass(state, carrier) };
    if (Math.random() < 0.16) return { action: "pass", target: chooseAiPass(state, carrier) };
  }
  // Dribble: head for goal, veering away from the nearest defender.
  let tx = goal.x, ty = PITCH.centerY + clamp(carrier.y - PITCH.centerY, -120, 120) * 0.4;
  if (nearestFoe && pressure < 130) {
    ty += (carrier.y >= nearestFoe.y ? 1 : -1) * 120;
    tx = carrier.x + dir * 190;
  }
  const speed = MATCH.walkSpeed * 0.94 * state.difficulty.aiSpeed;
  movePlayerToward(carrier, { x: tx, y: clamp(ty, PITCH.top + 30, PITCH.bottom - 30) }, speed, dt, 6);
  keepPlayerOnPitch(carrier);
  return { action: "dribble" };
}
