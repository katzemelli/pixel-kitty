// ---------- update ----------
const hintEl = document.getElementById("hint");

function update(now, dt) {
  updateRain(dt);
  if (now - pointer.lastMove > 80) pointer.vx = pointer.vy = 0;
  updateTreats(dt);
  updateToy(dt);
  updateCat(now, dt);
  updateKnockables(now, dt);
  updateTV(now, dt);

  for (const p of prints) p.age += dt;
  while (prints.length && prints[0].age > 4) prints.shift();

  updateFluff(dt);
  for (const p of particles) {
    p.age += dt;
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === "heart") p.x += Math.sin(p.age * 6) * 0.6;
  }
  for (let i = particles.length - 1; i >= 0; i--) if (particles[i].age > particles[i].life) particles.splice(i, 1);

  const cosy = cat.mode === "sleep" && channel() === "fire";   // asleep by the fire: a slow, soft purr
  sound.purr(isHappy(now) || cat.mode === "eat" ? 1 : cosy || cat.mode === "knead" ? 0.8 : 0);
  updateSounds(now);
  updateStorm(now);
  lights.dark = clamp(lights.dark + (lights.on ? -dt : dt) * 2.5, 0, 1);
  const overFallen = !pointer.down && fallenAt(pointer.x, pointer.y);
  const overSwitch = !pointer.down && tool === "pet" && pointer.inside && !pointer.over && (overLamp(pointer) || overTV(pointer));
  canvas.style.cursor = overFallen || overSwitch ? "pointer"
    : tool !== "pet" || pointer.over ? (pointer.down ? "grabbing" : "grab") : "default";
  const hint = currentHint(now);
  if (hintEl.textContent !== hint) hintEl.textContent = hint;
}

// ---------- loop ----------
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(now, dt);
  draw(now);
  requestAnimationFrame(loop);
}

saveStats();
setTool("pet");
cat.sitUntil = performance.now() + 1500;
requestAnimationFrame(loop);
