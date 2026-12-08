// Starlight Strikers entry point: screens, fixed-step loop and sound reactions.
import { createMatchAudio } from "./audio.js";
import { createInput } from "./input.js";
import { createMatch, resetKickoff, updateMatch } from "./match.js";
import { renderMatch } from "./render.js";
import { applyShotScene, shotFromUrl } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const input = createInput(canvas);
const audio = createMatchAudio();
let state = createMatch(1);
const shot = shotFromUrl();
const frozenShot = shot ? applyShotScene(state, shot) : false;

function startMatch() {
  const difficulty = state.difficultyIndex;
  state = createMatch(difficulty);
  state.screen = "play";
  resetKickoff(state, 0);
  audio.unlock(); audio.whistle(false);
}
function reactToEvents() {
  for (const event of state.events) {
    if (event.type === "pass" || event.type === "through") audio.passTap();
    else if (event.type === "shot") audio.kick(event.power || 0.6);
    else if (event.type === "tackle") audio.tackle();
    else if (event.type === "post") { audio.post(); audio.groan(); }
    else if (event.type === "save" || event.type === "block") audio.save();
    else if (event.type === "goal") { audio.goalCheer(); audio.whistle(false); }
    else if (event.type === "whistle") audio.whistle(false);
    else if (event.type === "fulltime") audio.whistle(true);
  }
  state.events.length = 0;
  audio.setCrowdExcitement(state.crowd);
}
function handleScreenKeys() {
  if (input.wasPressed("m")) audio.toggleMute();
  if (state.screen === "title") {
    if (input.wasPressed("1")) { state.difficultyIndex = 0; state.difficulty = createMatch(0).difficulty; audio.click(); }
    if (input.wasPressed("2")) { state.difficultyIndex = 1; state.difficulty = createMatch(1).difficulty; audio.click(); }
    if (input.wasPressed("3")) { state.difficultyIndex = 2; state.difficulty = createMatch(2).difficulty; audio.click(); }
    if (input.wasPressed("enter", " ") || input.mousePressed) startMatch();
  } else if (state.screen === "play" || state.screen === "goal") {
    if (input.wasPressed("p", "escape")) state.screen = "paused";
    if (input.wasPressed("r")) startMatch();
  } else if (state.screen === "paused") {
    if (input.wasPressed("p", "escape", "enter")) state.screen = "play";
    if (input.wasPressed("r")) startMatch();
  } else if (state.screen === "fulltime") {
    if (input.wasPressed("enter", " ") || input.mousePressed) startMatch();
  }
}
let last = performance.now();
let accumulator = 0;
function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!frozenShot) {
    handleScreenKeys();
    accumulator += elapsed;
    const step = 1 / 60;
    while (accumulator >= step) {
      if (state.screen === "title" || state.screen === "fulltime") state.time += step;
      else if (state.screen !== "paused") updateMatch(state, input, step);
      accumulator -= step;
    }
    reactToEvents();
  }
  renderMatch(ctx, state, input, audio.isMuted());
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
