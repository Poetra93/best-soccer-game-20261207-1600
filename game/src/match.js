// Match engine: possession, passing, charged shots, tackles, set pieces and the clock.
import { DIFFICULTIES, GOAL, MATCH, PITCH, clamp, distance } from "./config.js";
import { createSquads, keepPlayerOnPitch, movePlayerByVector, nearestPlayer, placeAtFormation, separatePlayers, sprintSpeedFor, updateStamina } from "./players.js";
import { aiCarrierDecision, goalMouthCenter, keeperShouldDive, startKeeperDive, updateAiTeam } from "./ai.js";

export function createMatch(difficultyIndex = 1) {
  const state = {
    screen: "title", difficultyIndex, difficulty: DIFFICULTIES[difficultyIndex],
    players: createSquads(), dirs: [1, -1], score: [0, 0], half: 1,
    clockMinutes: 0, time: 0, freezeTimer: 0, banner: null, bannerTimer: 0,
    commentary: "Welcome to Starlight Park. Ember in teal, Harbor in red.",
    controlledId: 5, charge: 0, charging: false, crowd: 0.25, shake: 0,
    particles: [], events: [], pendingAiTackle: null, lastScorer: null,
    stats: [
      { shots: 0, onTarget: 0, passes: 0, tackles: 0, possession: 0 },
      { shots: 0, onTarget: 0, passes: 0, tackles: 0, possession: 0 },
    ],
    ball: { x: PITCH.centerX, y: PITCH.centerY, vx: 0, vy: 0, z: 0, vz: 0, speed: 0, owner: null, lastTouch: null, intended: null, trail: [] },
  };
  resetKickoff(state, 0, true);
  return state;
}
export function controlledPlayer(state) {
  return state.players.find((p) => p.id === state.controlledId) || state.players[5];
}
export function resetKickoff(state, teamWithBall, quiet = false) {
  placeAtFormation(state.players, state.dirs, state.ball);
  const striker = state.players.find((p) => p.team === teamWithBall && p.role === "ST");
  const mid = state.players.find((p) => p.team === teamWithBall && p.role === "AM");
  striker.x = PITCH.centerX - state.dirs[teamWithBall] * 16;
  striker.y = PITCH.centerY;
  mid.x = PITCH.centerX - state.dirs[teamWithBall] * 86;
  mid.y = PITCH.centerY + 54;
  givePossession(state, striker);
  if (teamWithBall === 0) state.controlledId = striker.id;
  if (!quiet) setBanner(state, "KICK OFF", state.players[teamWithBall * 10].team === 0 ? "Ember to restart" : "Harbor to restart", 1.0);
}
export function givePossession(state, player) {
  const ball = state.ball;
  ball.owner = player; ball.lastTouch = player; ball.intended = null;
  ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0; ball.speed = 0;
  ball.x = player.x + Math.cos(player.facing) * 24;
  ball.y = player.y + Math.sin(player.facing) * 24;
  player.decideTimer = 0.75;
  if (player.team === 0 && !player.isKeeper) state.controlledId = player.id;
}
export function setBanner(state, title, sub, seconds = 1.6) {
  state.banner = { title, sub }; state.bannerTimer = seconds;
}
export function say(state, text) { state.commentary = text; }
function releaseBall(state, from, angle, speed, lift = 0, intended = null) {
  const ball = state.ball;
  ball.owner = null; ball.lastTouch = from; ball.intended = intended;
  ball.x = from.x + Math.cos(angle) * 26;
  ball.y = from.y + Math.sin(angle) * 26;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.z = 2; ball.vz = lift; ball.speed = speed;
  spawnGrassKick(state, ball.x, ball.y, angle);
}
export function passBall(state, from, target, through = false) {
  if (!target) return;
  const lead = through ? 0.42 : 0.16;
  const aim = { x: target.x + Math.cos(target.facing) * target.speedNow * lead + state.dirs[from.team] * (through ? 66 : 0),
    y: target.y + Math.sin(target.facing) * target.speedNow * lead };
  const angle = Math.atan2(aim.y - from.y, aim.x - from.x);
  const dist = Math.hypot(aim.x - from.x, aim.y - from.y);
  const speed = clamp((through ? MATCH.throughSpeed : MATCH.passSpeed) * (0.72 + dist / 720), 380, 820);
  releaseBall(state, from, angle, speed, 0, target);
  state.stats[from.team].passes++;
  state.events.push({ type: through ? "through" : "pass", player: from, target });
  say(state, through ? `Threaded through for ${target.name}!` : `${from.name} finds ${target.name}.`);
  if (from.team === 0) state.controlledId = target.id;
}
export function passToPoint(state, from, point) {
  const mate = nearestPlayer(state.players, point, (p) => p.team === from.team && p !== from && !p.isKeeper);
  if (mate && distance(mate, point) < 190) passBall(state, from, mate, false);
  else {
    const angle = Math.atan2(point.y - from.y, point.x - from.x);
    releaseBall(state, from, angle, 540, 0, mate);
    state.stats[from.team].passes++;
    state.events.push({ type: "pass", player: from, target: mate });
  }
}
export function bestPassTarget(state, from, vector) {
  const mates = state.players.filter((p) => p.team === from.team && p !== from && !p.isKeeper);
  let best = null, bestScore = -Infinity;
  for (const mate of mates) {
    const dx = mate.x - from.x, dy = mate.y - from.y;
    const dist = Math.hypot(dx, dy) || 1;
    const alignment = vector.active ? (dx / dist) * vector.x + (dy / dist) * vector.y : (dx / dist) * state.dirs[from.team];
    const forward = dx * state.dirs[from.team];
    const score = alignment * 340 + forward * 0.55 - dist * 0.22;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}
export function shootBall(state, from, power, aimY = null) {
  const dir = state.dirs[from.team];
  const goal = goalMouthCenter(dir);
  const corner = aimY !== null ? aimY
    : PITCH.centerY + (from.y <= PITCH.centerY ? 1 : -1) * (GOAL.halfMouth - 14);
  const skill = from.team === 1 ? state.difficulty.shotSkill : 1;
  const wobble = (Math.random() - 0.5) * (power > 0.86 ? 86 : 30) / skill;
  const angle = Math.atan2(corner + wobble - from.y, goal.x - from.x);
  const speed = MATCH.shotMinSpeed + (MATCH.shotMaxSpeed - MATCH.shotMinSpeed) * power;
  const lift = 60 + power * power * 330;
  releaseBall(state, from, angle, speed, lift, null);
  state.stats[from.team].shots++;
  state.crowd = Math.min(1, state.crowd + 0.35);
  state.events.push({ type: "shot", player: from, power });
  say(state, power > 0.8 ? `${from.name} unleashes one!` : `${from.name} shoots!`);
}
export function attemptTackle(state, tackler) {
  const ball = state.ball;
  const carrier = ball.owner;
  if (!carrier || carrier.team === tackler.team || tackler.tackleTimer > 0) return;
  tackler.tackleTimer = MATCH.tackleCooldown;
  tackler.lungeTimer = 0.28;
  tackler.facing = Math.atan2(carrier.y - tackler.y, carrier.x - tackler.x);
  const dist = distance(tackler, carrier);
  state.events.push({ type: "tackle", player: tackler });
  if (dist > MATCH.tackleRange + 14) { say(state, `${tackler.name} lunges and misses!`); return; }
  const fromBehind = Math.cos(carrier.facing - tackler.facing) < -0.35;
  if (fromBehind && Math.random() < 0.34) {
    state.freezeTimer = 1.15;
    setBanner(state, "FREE KICK", `${tackler.name} catches ${carrier.name} from behind`, 1.15);
    say(state, `Foul by ${tackler.name}. Free kick to ${carrier.team === 0 ? "Ember" : "Harbor"}.`);
    state.events.push({ type: "whistle" });
    carrier.x = clamp(carrier.x, PITCH.left + 50, PITCH.right - 50);
    givePossession(state, carrier);
    return;
  }
  state.stats[tackler.team].tackles++;
  say(state, `Crunching tackle! ${tackler.name} wins it cleanly.`);
  givePossession(state, tackler);
  spawnGrassKick(state, tackler.x, tackler.y, tackler.facing);
}
export function switchControlled(state) {
  const ball = state.ball;
  const candidates = state.players.filter((p) => p.team === 0 && !p.isKeeper && p.id !== state.controlledId);
  const next = nearestPlayer(candidates, ball);
  if (next) state.controlledId = next.id;
}
export function spawnGrassKick(state, x, y, angle) {
  for (let i = 0; i < 9; i++) {
    state.particles.push({ kind: "grass", x, y, vx: Math.cos(angle) * (30 + Math.random() * 90) + (Math.random() - 0.5) * 70,
      vy: Math.sin(angle) * (30 + Math.random() * 90) + (Math.random() - 0.5) * 70, life: 0.45 + Math.random() * 0.3, maxLife: 0.75, size: 2 + Math.random() * 3 });
  }
}
export function spawnConfetti(state, x, y) {
  const colors = ["#ffd84d", "#0db5a6", "#ffffff", "#e63b4e", "#4f7cff"];
  for (let i = 0; i < 130; i++) {
    state.particles.push({ kind: "confetti", x: x + (Math.random() - 0.5) * 260, y: y - 40 - Math.random() * 120,
      vx: (Math.random() - 0.5) * 170, vy: 40 + Math.random() * 150, life: 1.6 + Math.random() * 1.3, maxLife: 2.9,
      size: 4 + Math.random() * 6, color: colors[i % colors.length], rot: Math.random() * Math.PI });
  }
}
function goalScored(state, scoringTeam) {
  state.score[scoringTeam]++;
  state.stats[scoringTeam].onTarget++;
  const scorer = state.ball.lastTouch;
  state.lastScorer = scorer;
  state.screen = "goal";
  state.freezeTimer = 2.6;
  state.crowd = 1; state.shake = 7;
  for (const p of state.players) if (p.team === scoringTeam) p.celebrate = 2.4;
  spawnConfetti(state, state.ball.x, state.ball.y);
  setBanner(state, "GOAL!", `${scorer ? scorer.name : "Ember"} scores for ${scoringTeam === 0 ? "Ember Strikers" : "Harbor Rovers"}`, 2.6);
  say(state, `GOAL! ${scorer ? scorer.name : ""} buries it — the crowd goes wild!`);
  state.events.push({ type: "goal", team: scoringTeam, player: scorer });
  state.ball.vx *= 0.18; state.ball.vy *= 0.18;
}
function setPiece(state, kind, team, spot) {
  state.freezeTimer = 1.15;
  const taker = nearestPlayer(state.players, spot, (p) => p.team === team && !p.isKeeper);
  taker.x = clamp(spot.x, PITCH.left + 24, PITCH.right - 24);
  taker.y = clamp(spot.y, PITCH.top + 24, PITCH.bottom - 24);
  taker.facing = Math.atan2(PITCH.centerY - taker.y, PITCH.centerX - taker.x);
  state.ball.x = taker.x; state.ball.y = taker.y;
  givePossession(state, taker);
  const labels = { throw: "THROW-IN", corner: "CORNER", goalkick: "GOAL KICK" };
  setBanner(state, labels[kind], `${team === 0 ? "Ember" : "Harbor"} ball`, 1.1);
  say(state, `${labels[kind].toLowerCase()} to ${team === 0 ? "Ember" : "Harbor"}.`);
  state.events.push({ type: "whistle" });
}
function updateLooseBall(state, dt) {
  const ball = state.ball;
  if (ball.owner) return;
  ball.x += ball.vx * dt; ball.y += ball.vy * dt;
  ball.z += ball.vz * dt; ball.vz -= 620 * dt;
  if (ball.z <= 0) { ball.z = 0; ball.vz = Math.abs(ball.vz) > 90 ? -ball.vz * 0.42 : 0; }
  const drag = Math.exp(-MATCH.ballFriction * dt * (ball.z > 4 ? 0.35 : 1));
  ball.vx *= drag; ball.vy *= drag;
  ball.speed = Math.hypot(ball.vx, ball.vy);
  ball.trail.push({ x: ball.x, y: ball.y - ball.z * 0.55, life: 0.28 });
  if (ball.trail.length > 22) ball.trail.shift();
  // Goalkeepers dive, then anyone may collect, block or parry.
  for (const keeper of state.players.filter((p) => p.isKeeper)) {
    if (keeperShouldDive(state, keeper)) startKeeperDive(state, keeper);
  }
  for (const p of state.players) {
    const reach = p.isKeeper ? (p.diveTimer > 0 ? 48 : 40) : 25;
    if (distance(p, ball) < reach && ball.z < 52) {
      if (ball.speed > 500) {
        if (p.isKeeper) {
          state.stats[1 - p.team].onTarget++;
          ball.vx = state.dirs[p.team] * (240 + Math.random() * 180);
          ball.vy = (ball.y >= PITCH.centerY ? 1 : -1) * (190 + Math.random() * 160);
          ball.vz = 130; ball.lastTouch = p; ball.speed = Math.hypot(ball.vx, ball.vy);
          state.crowd = Math.min(1, state.crowd + 0.4);
          say(state, `What a save by ${p.name}!`);
          state.events.push({ type: "save", player: p });
          return;
        }
        ball.vx *= -0.32; ball.vy = (Math.random() - 0.5) * 320; ball.lastTouch = p;
        say(state, `Blocked by ${p.name}!`);
        state.events.push({ type: "block", player: p });
        return;
      }
      if (ball.intended && ball.intended !== p && ball.speed > 300 && p.team === ball.intended.team) continue;
      givePossession(state, p);
      if (p.isKeeper) {
        // Keeper distributes to a defender after a beat.
        state.freezeTimer = Math.max(state.freezeTimer, 0.55);
        setTimeoutSafe(state, p);
      }
      return;
    }
  }
  checkBoundaries(state);
}
function setTimeoutSafe(state, keeper) {
  state.keeperDistribute = { keeper, timer: 0.55 };
}
function checkBoundaries(state) {
  const ball = state.ball;
  const inMouth = Math.abs(ball.y - PITCH.centerY) <= GOAL.halfMouth;
  if (ball.x <= PITCH.left || ball.x >= PITCH.right) {
    const rightGoal = ball.x >= PITCH.right;
    const defendingTeam = state.dirs[0] > 0 ? (rightGoal ? 1 : 0) : (rightGoal ? 0 : 1);
    if (inMouth && ball.z <= GOAL.barHeight) { goalScored(state, 1 - defendingTeam); return; }
    if (inMouth && ball.z > GOAL.barHeight) say(state, "Over the bar! So close.");
    // Post bounce.
    const postY = PITCH.centerY + Math.sign(ball.y - PITCH.centerY || 1) * GOAL.halfMouth;
    if (Math.abs(ball.y - postY) < 13 && ball.z <= GOAL.barHeight) {
      ball.x = rightGoal ? PITCH.right - 8 : PITCH.left + 8;
      ball.vx *= -0.62; ball.vy += (ball.y >= PITCH.centerY ? 1 : -1) * 90;
      state.shake = 4; say(state, "Off the post! The woodwork saves them!");
      state.events.push({ type: "post" });
      return;
    }
    const lastTeam = ball.lastTouch?.team ?? defendingTeam;
    if (lastTeam === defendingTeam) {
      const cornerY = ball.y < PITCH.centerY ? PITCH.top + 26 : PITCH.bottom - 26;
      setPiece(state, "corner", 1 - defendingTeam, { x: rightGoal ? PITCH.right - 26 : PITCH.left + 26, y: cornerY });
    } else {
      setPiece(state, "goalkick", defendingTeam, { x: (rightGoal ? PITCH.right : PITCH.left) + state.dirs[defendingTeam] * 92, y: PITCH.centerY });
    }
    return;
  }
  if (ball.y <= PITCH.top || ball.y >= PITCH.bottom) {
    const lastTeam = ball.lastTouch?.team ?? 0;
    setPiece(state, "throw", 1 - lastTeam, { x: clamp(ball.x, PITCH.left + 40, PITCH.right - 40), y: ball.y <= PITCH.top ? PITCH.top + 26 : PITCH.bottom - 26 });
  }
}
export function updateMatch(state, input, dt) {
  state.time += dt;
  state.bannerTimer = Math.max(0, state.bannerTimer - dt);
  if (state.bannerTimer === 0) state.banner = null;
  state.crowd = Math.max(0.22, state.crowd - dt * 0.14);
  state.shake = Math.max(0, state.shake - dt * 18);
  for (const particle of state.particles) {
    particle.life -= dt; particle.x += particle.vx * dt; particle.y += particle.vy * dt;
    if (particle.kind === "confetti") { particle.vy += 55 * dt; particle.rot += dt * 5; }
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const t of state.ball.trail) t.life -= dt;
  state.ball.trail = state.ball.trail.filter((t) => t.life > 0);
  if (state.screen !== "play" && state.screen !== "goal") return;
  if (state.freezeTimer > 0) {
    state.freezeTimer -= dt;
    if (state.screen === "goal") {
      state.ball.x += state.ball.vx * dt; state.ball.y += state.ball.vy * dt;
      for (const p of state.players) { p.celebrate = Math.max(0, p.celebrate - dt); p.runPhase += dt * 9; }
    }
    if (state.freezeTimer <= 0 && state.screen === "goal") {
      state.screen = "play";
      resetKickoff(state, state.lastScorer ? 1 - state.lastScorer.team : 1);
      state.events.push({ type: "whistle" });
    }
    return;
  }
  // Clock: a full match in about two and a half minutes.
  state.clockMinutes += dt * (45 / MATCH.halfRealSeconds);
  if (state.half === 1 && state.clockMinutes >= 45) {
    state.half = 2; state.dirs = [-1, 1];
    state.freezeTimer = 1.8;
    setBanner(state, "SECOND HALF", "Teams switch ends — Ember attack left", 1.8);
    say(state, "Half-time. The teams switch ends for the second half.");
    resetKickoff(state, 1, true);
    state.events.push({ type: "whistle" });
    return;
  }
  if (state.clockMinutes >= 90) {
    state.clockMinutes = 90; state.screen = "fulltime";
    setBanner(state, "FULL TIME", "", 3);
    state.events.push({ type: "fulltime" });
    return;
  }
  const ball = state.ball;
  if (ball.owner) state.stats[ball.owner.team].possession += dt;
  if (state.keeperDistribute) {
    state.keeperDistribute.timer -= dt;
    if (state.keeperDistribute.timer <= 0) {
      const keeper = state.keeperDistribute.keeper;
      state.keeperDistribute = null;
      if (ball.owner === keeper) {
        const target = state.players.find((p) => p.team === keeper.team && p.role === "CM");
        passBall(state, keeper, target, false);
      }
    }
  }
  // Human-controlled player.
  const me = controlledPlayer(state);
  const vector = input.moveVector();
  const sprinting = input.down("shift", "sprint") && vector.active;
  const mySpeed = sprinting ? sprintSpeedFor(me) : MATCH.walkSpeed;
  if (!(state.charging && ball.owner === me)) movePlayerByVector(me, vector, mySpeed, dt);
  else me.speedNow *= 0.7;
  updateStamina(me, sprinting, dt);
  keepPlayerOnPitch(me);
  me.tackleTimer = Math.max(0, me.tackleTimer - dt);
  me.lungeTimer = Math.max(0, me.lungeTimer - dt);
  if (ball.owner === me) {
    if (input.wasPressed("j", "z", "pass")) passBall(state, me, bestPassTarget(state, me, vector), false);
    else if (input.wasPressed("l", "c", "tackle")) passBall(state, me, bestPassTarget(state, me, vector), true);
    else if (input.mousePressed) passToPoint(state, me, { x: input.mouseX, y: input.mouseY });
  } else if (ball.owner && ball.owner.team === 1) {
    if (input.wasPressed("l", "c", "tackle", "j", "z", "pass")) attemptTackle(state, me);
  }
  if (input.wasPressed(" ", "q")) switchControlled(state);
  // Charged shot (keyboard K/X, touch SHOOT, or hold mouse).
  const shootHeld = input.down("k", "x", "shoot") || (input.mouseDown && ball.owner === me);
  if (ball.owner === me && shootHeld) {
    state.charging = true;
    state.charge = clamp(state.charge + dt * 1.35, 0, 1);
  } else if (state.charging) {
    if (ball.owner === me) {
      const aimY = vector.active && Math.abs(vector.y) > 0.35
        ? PITCH.centerY + Math.sign(vector.y) * (GOAL.halfMouth - 12) : null;
      shootBall(state, me, 0.3 + state.charge * 0.7, aimY);
    }
    state.charging = false; state.charge = 0;
  }
  // AI teams (your teammates support; Harbor press, dribble, pass and shoot).
  updateAiTeam(state, 0, dt, state.controlledId);
  updateAiTeam(state, 1, dt, -1);
  if (state.pendingAiTackle) { attemptTackle(state, state.pendingAiTackle); state.pendingAiTackle = null; }
  const carrier = ball.owner;
  if (carrier && carrier.team === 1 && !carrier.isKeeper) {
    const decision = aiCarrierDecision(state, carrier, dt);
    if (decision.action === "shoot") shootBall(state, carrier, 0.42 + Math.random() * 0.3);
    else if (decision.action === "pass" && decision.target) passBall(state, carrier, decision.target, Math.random() < 0.3);
  }
  // Dribbling: the ball rides just ahead of its owner, closer at speed.
  if (ball.owner) {
    const owner = ball.owner;
    const ahead = 22 + Math.min(14, owner.speedNow / 26);
    ball.x = owner.x + Math.cos(owner.facing) * ahead;
    ball.y = owner.y + Math.sin(owner.facing) * ahead;
    ball.z = 0; ball.speed = owner.speedNow;
    ball.trail = [];
  } else {
    updateLooseBall(state, dt);
  }
  separatePlayers(state.players);
  for (const p of state.players) keepPlayerOnPitch(p, p.isKeeper);
}
