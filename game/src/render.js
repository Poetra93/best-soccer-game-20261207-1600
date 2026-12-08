// Stadium rendering: crowd, marked pitch, kits, ball lift, HUD and screens.
import { GOAL, PITCH, TEAMS, VIEW, clamp, formatClock, seededRandom } from "./config.js";
import { controlledPlayer } from "./match.js";
import { TOUCH_BUTTONS, isTouchLayout } from "./input.js";

const crowdDots = buildCrowdDots();
function buildCrowdDots() {
  const rand = seededRandom(20261208);
  const colors = ["#ffd84d", "#0db5a6", "#e63b4e", "#ffffff", "#4f7cff", "#f2c79b", "#ff9f43", "#b8c4ff"];
  const dots = [];
  for (let i = 0; i < 2600; i++) {
    const top = rand() < 0.62;
    dots.push({
      x: 14 + rand() * (VIEW.width - 28),
      y: top ? 72 + rand() * 74 : 716 + rand() * 66,
      r: 2.2 + rand() * 2.6, color: colors[Math.floor(rand() * colors.length)],
      phase: rand() * Math.PI * 2,
    });
  }
  return dots;
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(ctx, value, x, y, size, color, align = "center", weight = 800) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = "middle";
  ctx.fillText(value, x, y);
}
export function drawStadiumCrowd(ctx, state) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, "#101b3d"); sky.addColorStop(0.22, "#1b2f5e");
  sky.addColorStop(0.24, "#14532d"); sky.addColorStop(1, "#0c3a20");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Floodlight glow.
  for (const fx of [90, 1190]) {
    const glow = ctx.createRadialGradient(fx, 66, 8, fx, 66, 340);
    glow.addColorStop(0, "rgba(255,244,190,0.5)"); glow.addColorStop(1, "rgba(255,244,190,0)");
    ctx.fillStyle = glow; ctx.fillRect(fx - 340, 0, 680, 420);
    ctx.fillStyle = "#fff7cf";
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(fx - 25 + (i % 3) * 25, 52 + Math.floor(i / 3) * 20, 6, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.fillStyle = "#16264d"; ctx.fillRect(0, 64, VIEW.width, 88);
  ctx.fillStyle = "#132242"; ctx.fillRect(0, 708, VIEW.width, 92);
  const bounce = 1 + state.crowd * 4.5;
  for (const dot of crowdDots) {
    const hop = Math.abs(Math.sin(state.time * (3 + state.crowd * 6) + dot.phase)) * bounce;
    ctx.fillStyle = dot.color;
    ctx.beginPath(); ctx.arc(dot.x, dot.y - hop, dot.r, 0, Math.PI * 2); ctx.fill();
  }
  // Advertising boards with original slogans.
  const boards = ["STARLIGHT PARK", "EMBER v HARBOR", "PLAY BEAUTIFUL", "CUP NIGHT", "GOAL! GOAL! GOAL!", "STARLIGHT PARK"];
  boards.forEach((label, i) => {
    const x = 36 + i * 204;
    ctx.fillStyle = i % 2 ? "#0db5a6" : "#ffd84d";
    roundRect(ctx, x, 700, 192, 24, 5); ctx.fill();
    text(ctx, label, x + 96, 713, 14, i % 2 ? "#ffffff" : "#20242e");
  });
}
export function drawPitchMarkings(ctx) {
  const { left, right, top, bottom, width, height, centerX, centerY } = PITCH;
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = i % 2 ? "#2f9e44" : "#37b24d";
    ctx.fillRect(left + (width / 14) * i, top, width / 14 + 1, height);
  }
  const sheen = ctx.createLinearGradient(left, top, right, bottom);
  sheen.addColorStop(0, "rgba(255,255,255,0.10)"); sheen.addColorStop(0.5, "rgba(255,255,255,0)");
  sheen.addColorStop(1, "rgba(0,0,0,0.12)");
  ctx.fillStyle = sheen; ctx.fillRect(left, top, width, height);
  ctx.strokeStyle = "rgba(255,255,255,0.94)"; ctx.lineWidth = 4;
  ctx.strokeRect(left, top, width, height);
  ctx.beginPath(); ctx.moveTo(centerX, top); ctx.lineTo(centerX, bottom); ctx.stroke();
  ctx.beginPath(); ctx.arc(centerX, centerY, 92, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(centerX, centerY, 6, 0, Math.PI * 2); ctx.fill();
  for (const side of [-1, 1]) {
    const gx = side < 0 ? left : right;
    const boxW = 168, boxH = 330, sixW = 68, sixH = 196;
    ctx.strokeRect(side < 0 ? gx : gx - boxW, centerY - boxH / 2, boxW, boxH);
    ctx.strokeRect(side < 0 ? gx : gx - sixW, centerY - sixH / 2, sixW, sixH);
    const spotX = gx - side * 118;
    ctx.beginPath(); ctx.arc(spotX, centerY, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.arc(spotX, centerY, 76, side < 0 ? -0.93 : Math.PI - 0.93, side < 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
    for (const cy of [top, bottom]) {
      const start = side < 0 ? (cy === top ? 0 : -Math.PI / 2) : (cy === top ? Math.PI / 2 : Math.PI);
      ctx.beginPath();
      ctx.arc(gx, cy, 24, start, start + Math.PI / 2);
      ctx.stroke();
      // Corner flag.
      ctx.strokeStyle = "#ffd84d"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(gx, cy); ctx.lineTo(gx, cy + (cy === top ? -22 : 22)); ctx.stroke();
      ctx.fillStyle = "#e63b4e";
      ctx.beginPath();
      ctx.moveTo(gx, cy + (cy === top ? -22 : 22));
      ctx.lineTo(gx - side * 14, cy + (cy === top ? -16 : 16));
      ctx.lineTo(gx, cy + (cy === top ? -10 : 10));
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.94)"; ctx.lineWidth = 4;
    }
  }
}
export function drawGoalsAndNets(ctx, state) {
  for (const side of [-1, 1]) {
    const gx = side < 0 ? PITCH.left : PITCH.right;
    const nx = gx + side * GOAL.depth;
    const topY = PITCH.centerY - GOAL.halfMouth, botY = PITCH.centerY + GOAL.halfMouth;
    ctx.fillStyle = "rgba(240,248,255,0.20)";
    ctx.fillRect(Math.min(gx, nx), topY, GOAL.depth, GOAL.halfMouth * 2);
    ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 1.4;
    for (let i = 0; i <= 4; i++) {
      const x = gx + side * (GOAL.depth / 4) * i;
      ctx.beginPath(); ctx.moveTo(x, topY); ctx.lineTo(x, botY); ctx.stroke();
    }
    for (let i = 0; i <= 6; i++) {
      const y = topY + (GOAL.halfMouth * 2 / 6) * i;
      ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(nx, y); ctx.stroke();
    }
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 7; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(gx, topY); ctx.lineTo(gx, botY); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    for (const py of [topY, botY]) { ctx.beginPath(); ctx.arc(gx, py, 7, 0, Math.PI * 2); ctx.fill(); }
  }
}
export function drawPlayerKit(ctx, player, state) {
  const team = TEAMS[player.team];
  const jersey = player.isKeeper ? team.keeper : team.jersey;
  const trim = player.isKeeper ? team.keeperTrim : team.trim;
  const run = Math.sin(player.runPhase) * clamp(player.speedNow / 240, 0, 1.25);
  const celebrate = player.celebrate > 0;
  const bob = celebrate ? -Math.abs(Math.sin(state.time * 10 + player.id)) * 10 : Math.abs(Math.sin(player.runPhase)) * 2.2;
  const x = player.x, y = player.y + bob;
  const facingSide = Math.cos(player.facing) >= 0 ? 1 : -1;
  const dive = player.diveTimer > 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.16, 1.16);
  if (dive) ctx.rotate(player.diveDir * 0.85);
  // Shadow stays on the grass.
  ctx.fillStyle = "rgba(0,0,0,0.30)";
  ctx.beginPath(); ctx.ellipse(0, 24 - bob, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  // Legs with animated stride, socks and boots.
  for (const leg of [-1, 1]) {
    const swing = celebrate ? leg * 7 : run * 11 * leg;
    ctx.strokeStyle = player.skin; ctx.lineWidth = 7; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(leg * 6, 8); ctx.lineTo(leg * 6 + swing * facingSide, 21); ctx.stroke();
    ctx.strokeStyle = team.socks; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(leg * 6 + swing * facingSide * 0.72, 16); ctx.lineTo(leg * 6 + swing * facingSide, 21); ctx.stroke();
    ctx.fillStyle = "#16181d";
    ctx.beginPath(); ctx.ellipse(leg * 6 + swing * facingSide + facingSide * 3, 23, 6, 3.4, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Shorts and jersey with a bold sash so kits read at speed.
  ctx.fillStyle = team.shorts;
  roundRect(ctx, -12, 2, 24, 13, 4); ctx.fill();
  ctx.fillStyle = jersey;
  roundRect(ctx, -14, -17, 28, 23, 7); ctx.fill();
  ctx.save();
  roundRect(ctx, -14, -17, 28, 23, 7); ctx.clip();
  ctx.fillStyle = trim;
  ctx.beginPath();
  ctx.moveTo(-16, 2); ctx.lineTo(4, -19); ctx.lineTo(13, -19); ctx.lineTo(-7, 5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.16)"; ctx.fillRect(-14, 1, 28, 5);
  ctx.restore();
  text(ctx, String(player.number), 0, -6, 13, player.team === 0 ? "#063f3a" : "#ffffff");
  // Arms swing opposite the legs; keeper gloves are bright.
  for (const arm of [-1, 1]) {
    const swing = celebrate ? -16 : -run * 9 * arm;
    ctx.strokeStyle = jersey; ctx.lineWidth = 7; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(arm * 13, -13); ctx.lineTo(arm * 18, -13 + (celebrate ? -14 : 11) + swing * 0.3); ctx.stroke();
    ctx.fillStyle = player.isKeeper ? "#ffffff" : player.skin;
    ctx.beginPath(); ctx.arc(arm * 18, -13 + (celebrate ? -16 : 13) + swing * 0.3, player.isKeeper ? 5.5 : 4.2, 0, Math.PI * 2); ctx.fill();
  }
  // Head and hair.
  ctx.fillStyle = player.skin;
  ctx.beginPath(); ctx.arc(0, -25, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = player.hair;
  ctx.beginPath(); ctx.arc(0, -28.5, 9.5, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillRect(-9.5, -29, 19, 4);
  ctx.restore();
  if (player.id === state.controlledId && state.screen === "play") {
    const pulse = 1 + Math.sin(state.time * 7) * 0.08;
    ctx.strokeStyle = "#ffd84d"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(player.x, player.y + 24, 24 * pulse, 9 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#ffd84d";
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - 52); ctx.lineTo(player.x - 8, player.y - 64); ctx.lineTo(player.x + 8, player.y - 64);
    ctx.closePath(); ctx.fill();
  }
}
export function drawBallWithLift(ctx, state) {
  const ball = state.ball;
  for (const ghost of ball.trail) {
    ctx.fillStyle = `rgba(255,255,255,${clamp(ghost.life, 0, 0.28)})`;
    ctx.beginPath(); ctx.arc(ghost.x, ghost.y, 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "rgba(0,0,0,0.34)";
  ctx.beginPath(); ctx.ellipse(ball.x, ball.y + 8, 11 - Math.min(4, ball.z / 14), 4.5, 0, 0, Math.PI * 2); ctx.fill();
  const by = ball.y - ball.z * 0.55;
  const r = 10 + Math.min(5, ball.z / 16);
  const grad = ctx.createRadialGradient(ball.x - 3, by - 4, 2, ball.x, by, r + 2);
  grad.addColorStop(0, "#ffffff"); grad.addColorStop(1, "#c9d2dc");
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(ball.x, by, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#20242e"; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = "#20242e";
  const spin = state.time * 4 + ball.x / 28;
  for (let i = 0; i < 5; i++) {
    const a = spin + (i / 5) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(ball.x + Math.cos(a) * r * 0.58, by + Math.sin(a) * r * 0.58, r * 0.24, 0, Math.PI * 2); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(ball.x, by, r * 0.3, 0, Math.PI * 2); ctx.fill();
}
function drawCrest(ctx, team, x, y) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = team.jersey;
  ctx.beginPath();
  ctx.moveTo(-17, -19); ctx.lineTo(17, -19); ctx.lineTo(17, 4);
  ctx.quadraticCurveTo(17, 19, 0, 25); ctx.quadraticCurveTo(-17, 19, -17, 4);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = team.trim; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, team.short[0], 0, -3, 19, "#ffffff");
  ctx.fillStyle = team.trim; ctx.fillRect(-12, 9, 24, 4);
  ctx.restore();
}
export function drawScoreboardHud(ctx, state, muted) {
  ctx.fillStyle = "rgba(8,14,34,0.92)";
  roundRect(ctx, 292, 8, 696, 52, 14); ctx.fill();
  ctx.strokeStyle = "rgba(255,216,77,0.75)"; ctx.lineWidth = 2; ctx.stroke();
  drawCrest(ctx, TEAMS[0], 350, 34);
  text(ctx, "EMBER", 438, 34, 25, "#ffffff");
  text(ctx, `${state.score[0]}  –  ${state.score[1]}`, 640, 34, 34, "#ffd84d");
  text(ctx, "HARBOR", 842, 34, 25, "#ffffff");
  drawCrest(ctx, TEAMS[1], 930, 34);
  ctx.fillStyle = "#e63b4e"; roundRect(ctx, 556, 46, 168, 24, 8); ctx.fill();
  text(ctx, `${formatClock(state.clockMinutes)}  ·  ${state.half === 1 ? "1ST HALF" : "2ND HALF"}`, 640, 58, 16, "#ffffff");
  // Possession, stamina and controls hint.
  const possTotal = Math.max(1, state.stats[0].possession + state.stats[1].possession);
  const poss = Math.round((state.stats[0].possession / possTotal) * 100);
  ctx.fillStyle = "rgba(8,14,34,0.78)"; roundRect(ctx, 18, 10, 238, 48, 11); ctx.fill();
  text(ctx, `POSSESSION  ${poss}%`, 137, 24, 14, "#ffffff");
  ctx.fillStyle = "#e63b4e"; roundRect(ctx, 34, 38, 206, 9, 5); ctx.fill();
  ctx.fillStyle = "#0db5a6"; roundRect(ctx, 34, 38, 206 * (poss / 100), 9, 5); ctx.fill();
  const me = controlledPlayer(state);
  ctx.fillStyle = "rgba(8,14,34,0.78)"; roundRect(ctx, 1024, 10, 238, 48, 11); ctx.fill();
  text(ctx, `${me.name.toUpperCase()} · STAMINA`, 1143, 24, 14, "#ffffff");
  ctx.fillStyle = "#33415e"; roundRect(ctx, 1040, 38, 206, 9, 5); ctx.fill();
  ctx.fillStyle = me.stamina > 0.35 ? "#ffd84d" : "#e63b4e";
  roundRect(ctx, 1040, 38, 206 * me.stamina, 9, 5); ctx.fill();
  if (state.charging) {
    ctx.fillStyle = "rgba(8,14,34,0.85)"; roundRect(ctx, 500, 656, 280, 34, 10); ctx.fill();
    text(ctx, "SHOT POWER", 640, 666, 12, "#ffffff");
    const grad = ctx.createLinearGradient(520, 0, 760, 0);
    grad.addColorStop(0, "#37b24d"); grad.addColorStop(0.72, "#ffd84d"); grad.addColorStop(1, "#e63b4e");
    ctx.fillStyle = "#33415e"; roundRect(ctx, 520, 676, 240, 9, 5); ctx.fill();
    ctx.fillStyle = grad; roundRect(ctx, 520, 676, 240 * state.charge, 9, 5); ctx.fill();
  }
  text(ctx, muted ? "M sound off" : "P pause · M mute · R restart", 640, 788, 13, "rgba(255,255,255,0.85)");
}
export function drawCommentaryTicker(ctx, state) {
  ctx.fillStyle = "rgba(8,14,34,0.82)";
  roundRect(ctx, 252, 726, 776, 36, 12); ctx.fill();
  ctx.fillStyle = "#ffd84d"; roundRect(ctx, 264, 733, 92, 22, 7); ctx.fill();
  text(ctx, "LIVE", 310, 744, 14, "#20242e");
  text(ctx, state.commentary, 376, 744, 17, "#ffffff", "left", 700);
}
export function drawBanner(ctx, state) {
  if (!state.banner) return;
  const big = state.banner.title === "GOAL!";
  const scale = big ? 1 + Math.sin(Math.min(1, (2.6 - state.bannerTimer) * 3) * Math.PI) * 0.08 : 1;
  ctx.save(); ctx.translate(640, big ? 330 : 300); ctx.scale(scale, scale);
  ctx.fillStyle = big ? "rgba(230,59,78,0.94)" : "rgba(8,14,34,0.90)";
  roundRect(ctx, -300, -62, 600, 124, 22); ctx.fill();
  ctx.strokeStyle = "#ffd84d"; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, state.banner.title, 0, -18, big ? 76 : 52, "#ffffff");
  text(ctx, state.banner.sub, 0, 34, 22, "#ffd84d");
  ctx.restore();
}
export function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const alpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(p.x, p.y);
    if (p.kind === "confetti") { ctx.rotate(p.rot); ctx.fillStyle = p.color; ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); }
    else { ctx.fillStyle = "#7ee787"; ctx.beginPath(); ctx.arc(0, 0, p.size, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
}
export function drawTitleScreen(ctx, state) {
  ctx.fillStyle = "rgba(6,12,30,0.58)"; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = "rgba(8,18,44,0.94)";
  roundRect(ctx, 250, 92, 780, 612, 28); ctx.fill();
  ctx.strokeStyle = "#ffd84d"; ctx.lineWidth = 4; ctx.stroke();
  drawCrest(ctx, TEAMS[0], 430, 178); drawCrest(ctx, TEAMS[1], 850, 178);
  text(ctx, "STARLIGHT", 640, 168, 66, "#ffffff");
  text(ctx, "STRIKERS", 640, 226, 66, "#ffd84d");
  text(ctx, "6-v-6 soccer · pass, press, shoot, lift the cup", 640, 272, 21, "#cfe3ff", "center", 700);
  const labels = ["1  FRIENDLY", "2  LEAGUE", "3  CUP FINAL"];
  labels.forEach((label, i) => {
    const x = 330 + i * 226;
    const selected = state.difficultyIndex === i;
    ctx.fillStyle = selected ? "#ffd84d" : "#22345f";
    roundRect(ctx, x, 306, 200, 58, 14); ctx.fill();
    text(ctx, label, x + 100, 335, 19, selected ? "#20242e" : "#ffffff");
  });
  const lines = [
    "Move  WASD / arrows        Sprint  SHIFT (stamina)",
    "Pass  J        Through ball  L        Shoot  hold K, release",
    "Tackle  L when defending        Switch player  SPACE",
    "Mouse: click to pass there · hold to charge a shot",
    "Aim shots with W/S · corners, throw-ins & free kicks included",
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 410 + i * 34, 20, "#eef4ff", "center", 700));
  const pulse = 0.75 + Math.sin(state.time * 5) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, "PRESS ENTER OR CLICK TO KICK OFF", 640, 622, 27, "#37e08b");
  ctx.globalAlpha = 1;
}
export function drawPauseScreen(ctx, state) {
  ctx.fillStyle = "rgba(6,12,30,0.66)"; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = "rgba(8,18,44,0.95)"; roundRect(ctx, 390, 230, 500, 320, 24); ctx.fill();
  ctx.strokeStyle = "#ffd84d"; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, "PAUSED", 640, 300, 54, "#ffffff");
  text(ctx, `${TEAMS[0].fullName} ${state.score[0]} – ${state.score[1]} ${TEAMS[1].fullName}`, 640, 362, 22, "#ffd84d");
  text(ctx, "P resume · R restart match · M mute", 640, 430, 20, "#eef4ff", "center", 700);
  text(ctx, "Pass J · Through L · Hold K to shoot", 640, 472, 19, "#cfe3ff", "center", 700);
}
export function drawFullTimeScreen(ctx, state) {
  ctx.fillStyle = "rgba(6,12,30,0.55)"; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = "rgba(8,18,44,0.96)"; roundRect(ctx, 270, 108, 740, 584, 28); ctx.fill();
  ctx.strokeStyle = "#ffd84d"; ctx.lineWidth = 4; ctx.stroke();
  const won = state.score[0] > state.score[1];
  const drew = state.score[0] === state.score[1];
  text(ctx, "FULL TIME", 640, 172, 58, "#ffffff");
  text(ctx, drew ? "Honours even at Starlight Park" : won ? "EMBER LIFT THE CUP!" : "Harbor take the trophy", 640, 224, 26, "#ffd84d");
  drawCrest(ctx, TEAMS[0], 430, 306); drawCrest(ctx, TEAMS[1], 850, 306);
  text(ctx, "EMBER", 430, 356, 22, "#ffffff"); text(ctx, "HARBOR", 850, 356, 22, "#ffffff");
  text(ctx, `${state.score[0]} – ${state.score[1]}`, 640, 312, 76, "#ffd84d");
  const possTotal = Math.max(1, state.stats[0].possession + state.stats[1].possession);
  const poss = Math.round((state.stats[0].possession / possTotal) * 100);
  const rows = [
    ["Possession", `${poss}%`, `${100 - poss}%`],
    ["Shots (on target)", `${state.stats[0].shots} (${state.stats[0].onTarget})`, `${state.stats[1].shots} (${state.stats[1].onTarget})`],
    ["Passes", String(state.stats[0].passes), String(state.stats[1].passes)],
    ["Tackles won", String(state.stats[0].tackles), String(state.stats[1].tackles)],
  ];
  rows.forEach((row, i) => {
    const y = 420 + i * 42;
    text(ctx, row[1], 430, y, 22, "#ffffff");
    text(ctx, row[0], 640, y, 19, "#cfe3ff", "center", 700);
    text(ctx, row[2], 850, y, 22, "#ffffff");
  });
  text(ctx, "PRESS ENTER FOR A REMATCH", 640, 632, 25, "#37e08b");
}
export function drawTouchControls(ctx, input) {
  if (!isTouchLayout()) return;
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath(); ctx.arc(input.joyBaseX, input.joyBaseY, 58, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath(); ctx.arc(input.joyBaseX + input.joyX * 38, input.joyBaseY + input.joyY * 38, 26, 0, Math.PI * 2); ctx.fill();
  for (const b of TOUCH_BUTTONS) {
    ctx.globalAlpha = input.touchButtons.has(b.id) ? 0.95 : 0.72;
    ctx.fillStyle = b.color;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    text(ctx, b.label, b.x, b.y, 15, b.id === "tackle" ? "#20242e" : "#ffffff");
    ctx.globalAlpha = 1;
  }
}
export function renderMatch(ctx, state, input, muted) {
  ctx.save();
  if (state.shake > 0) ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  drawStadiumCrowd(ctx, state);
  drawPitchMarkings(ctx);
  drawGoalsAndNets(ctx, state);
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayerKit(ctx, p, state);
  drawBallWithLift(ctx, state);
  drawParticles(ctx, state);
  ctx.restore();
  drawScoreboardHud(ctx, state, muted);
  if (state.screen === "play" || state.screen === "goal") drawCommentaryTicker(ctx, state);
  drawBanner(ctx, state);
  if (state.screen === "title") drawTitleScreen(ctx, state);
  if (state.screen === "paused") drawPauseScreen(ctx, state);
  if (state.screen === "fulltime") drawFullTimeScreen(ctx, state);
  if (state.screen === "play") drawTouchControls(ctx, input);
}
