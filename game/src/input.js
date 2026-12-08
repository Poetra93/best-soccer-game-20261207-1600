// Keyboard, mouse and touch input for moving, passing, shooting and tackling.
export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const state = {
    keys, pressed,
    mouseX: 640, mouseY: 425, mouseDown: false, mousePressed: false, mouseReleased: false,
    joyX: 0, joyY: 0, joyActive: false, joyId: null, joyBaseX: 118, joyBaseY: 664,
    touchButtons: new Set(), touchPressed: new Set(),
  };
  const prevent = new Set(["arrowup", "arrowdown", "arrowleft", "arrowright", " "]);
  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (prevent.has(key)) event.preventDefault();
    if (!keys.has(key)) pressed.add(key);
    keys.add(key);
  });
  window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener("blur", () => { keys.clear(); state.mouseDown = false; });
  function toGame(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }
  canvas.addEventListener("pointermove", (event) => {
    const p = toGame(event); state.mouseX = p.x; state.mouseY = p.y;
    if (state.joyActive && event.pointerId === state.joyId) {
      const dx = p.x - state.joyBaseX, dy = p.y - state.joyBaseY;
      const len = Math.hypot(dx, dy) || 1;
      const mag = Math.min(1, len / 52);
      state.joyX = (dx / len) * mag; state.joyY = (dy / len) * mag;
    }
  });
  canvas.addEventListener("pointerdown", (event) => {
    const p = toGame(event); state.mouseX = p.x; state.mouseY = p.y;
    canvas.setPointerCapture?.(event.pointerId);
    if (event.pointerType === "touch" && p.x < 300 && p.y > 520) {
      state.joyActive = true; state.joyId = event.pointerId;
      state.joyBaseX = p.x; state.joyBaseY = p.y; state.joyX = 0; state.joyY = 0;
      return;
    }
    const button = touchButtonAt(p.x, p.y);
    if (button) { state.touchButtons.add(button); state.touchPressed.add(button); return; }
    state.mouseDown = true; state.mousePressed = true;
  });
  function releasePointer(event) {
    if (event.pointerId === state.joyId) { state.joyActive = false; state.joyId = null; state.joyX = 0; state.joyY = 0; }
    const p = toGame(event);
    const button = touchButtonAt(p.x, p.y);
    if (button) state.touchButtons.delete(button);
    if (state.mouseDown) state.mouseReleased = true;
    state.mouseDown = false;
  }
  canvas.addEventListener("pointerup", releasePointer);
  canvas.addEventListener("pointercancel", releasePointer);
  canvas.addEventListener("contextmenu", (event) => event.preventDefault());
  state.moveVector = () => {
    let x = 0, y = 0;
    if (keys.has("a") || keys.has("arrowleft")) x -= 1;
    if (keys.has("d") || keys.has("arrowright")) x += 1;
    if (keys.has("w") || keys.has("arrowup")) y -= 1;
    if (keys.has("s") || keys.has("arrowdown")) y += 1;
    if (state.joyActive && (state.joyX || state.joyY)) { x = state.joyX; y = state.joyY; }
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y, active: Math.hypot(x, y) > 0.12 };
  };
  state.down = (...names) => names.some((n) => keys.has(n) || state.touchButtons.has(n));
  state.wasPressed = (...names) => names.some((n) => pressed.has(n) || state.touchPressed.has(n));
  state.endFrame = () => { pressed.clear(); state.touchPressed.clear(); state.mousePressed = false; state.mouseReleased = false; };
  return state;
}
export const TOUCH_BUTTONS = [
  { id: "pass", label: "PASS", x: 1052, y: 686, r: 42, color: "#0db5a6" },
  { id: "shoot", label: "SHOOT", x: 1162, y: 626, r: 48, color: "#e63b4e" },
  { id: "tackle", label: "TACKLE", x: 972, y: 616, r: 38, color: "#ffd84d" },
  { id: "sprint", label: "SPRINT", x: 1096, y: 532, r: 38, color: "#4f7cff" },
];
export function touchButtonAt(x, y) {
  for (const b of TOUCH_BUTTONS) if (Math.hypot(x - b.x, y - b.y) <= b.r + 6) return b.id;
  return null;
}
export function isTouchLayout() {
  return window.matchMedia?.("(pointer: coarse)").matches || "ontouchstart" in window;
}
