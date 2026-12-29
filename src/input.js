// ---------- tools menu ----------
const toolButtons = document.querySelectorAll("[data-tool]");
for (const b of toolButtons) {
  const icon = makeSprite(SPRITES[b.dataset.icon], false, 3);
  b.querySelector("img").src = icon.toDataURL();
  b.addEventListener("click", () => setTool(b.dataset.tool));
}

function setTool(name) {
  tool = name;
  for (const b of toolButtons) b.setAttribute("aria-pressed", b.dataset.tool === name);
  if (name !== "play" && toy && toy.held) dropToy();
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape") setTool("pet"); });

// ---------- input ----------
canvas.addEventListener("pointerdown", (e) => {
  const p = toRoomCoords(e);
  const fallen = fallenAt(p.x, p.y);
  if (fallen) {
    restore(fallen);
    return;
  }
  if (overLamp(p) && tool === "pet") {
    toggleLamp();
    return;
  }
  if (overTV(p) && tool === "pet" && !pointer.over) {
    changeChannel(performance.now());
    return;
  }
  Object.assign(pointer, p, { down: true, inside: true, vx: 0, vy: 0 });
  try { canvas.setPointerCapture(e.pointerId); } catch {}
  if (tool === "play") {
    if (!toy) toy = { x: pointer.x, y: pointer.y + STRING_LENGTH, vx: 0, vy: 0 };
    toy.held = true;
  }
});

canvas.addEventListener("pointermove", (e) => {
  const now = performance.now();
  const p = toRoomCoords(e);
  const dx = p.x - pointer.x, dy = p.y - pointer.y;
  const moved = Math.hypot(dx, dy);
  const dt = (now - pointer.lastMove) / 1000;
  if (dt > 0 && dt < 0.1) {
    pointer.vx = pointer.vx * 0.4 + (dx / dt) * 0.6;
    pointer.vy = pointer.vy * 0.4 + (dy / dt) * 0.6;
  }
  pointer.lastMove = now;
  Object.assign(pointer, p, { inside: true });
  pointer.over = pointerOverCat();

  if (tool === "pet" && pointer.down && pointer.over && moved > 0 && cat.mode !== "eat" && cat.mode !== "jump") {
    if (now - cat.lastPet > 1500) {
      stats.pets++;
      saveStats();
    }
    cat.lastPet = now;
    if (closeUp && closeUp.want === "pet" && !closeUp.doneAt && (closeUp.progress += moved) > 1200) satisfy(now);
    const at = closeUp ? [pointer.x, pointer.y - 4 * SCALE] : [];
    strokeDistance += moved;
    if (strokeDistance > 70) {
      strokeDistance = 0;
      spawn("heart", ...at);
      if (Math.random() < 0.6) spawn("sparkle", ...at);
    }
  }
});

function release() {
  if (!pointer.down) return;
  pointer.down = false;
  if (tool === "treat") {
    if (closeUp && !closeUp.doneAt && pointerOverCat()) feedCloseUp(performance.now());
    else throwTreat();
  }
  if (tool === "play" && toy) dropToy();
}
canvas.addEventListener("pointerup", release);
canvas.addEventListener("pointercancel", release);
canvas.addEventListener("pointerleave", () => {
  if (pointer.down) return;  // still dragging outside the canvas
  Object.assign(pointer, { over: false, inside: false, x: -1, y: -1 });
});
