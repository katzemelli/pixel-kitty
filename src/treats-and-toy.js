// ---------- treats ----------
function throwTreat() {
  if (treats.length >= 6) return;
  const y = pointer.y + 7 * SCALE;  // the cracker hangs just below the cursor
  treats.push({
    x: pointer.x, y,
    vx: clamp(pointer.vx * 0.7, -1400, 1400),
    vy: clamp(pointer.vy * 0.7, -1400, 1400),
    landY: clamp(y + 60, FLOOR_TOP + 10, FLOOR_BOTTOM - 5),
    flying: true,
  });
}

function updateTreats(dt) {
  for (const t of treats) {
    if (!t.flying) continue;
    t.vy += GRAVITY * dt;
    t.x += t.vx * dt;
    t.y += t.vy * dt;
    if (t.x < WALL_LEFT || t.x > WALL_RIGHT) { t.x = clamp(t.x, WALL_LEFT, WALL_RIGHT); t.vx *= -0.5; }
    if (t.y >= t.landY && t.vy > 0) {
      t.y = t.landY;
      if (t.vy > 350) { t.vy *= -0.35; t.vx *= 0.6; }  // one little bounce
      else { t.flying = false; ontoFloor(t); }
    }
  }
}

function nearestTreat() {
  let best = null, bestD = Infinity;
  for (const t of treats) {
    if (t.flying) continue;
    const d = Math.hypot(t.x - cat.x, t.y - cat.y);
    if (d < bestD) { best = t; bestD = d; }
  }
  return best;
}

// ---------- toy mouse on a string ----------
function dropToy() {
  toy.held = false;
  toy.floorY = clamp(Math.max(toy.y + 9 * SCALE, pointer.y + 40), FLOOR_TOP + 10, FLOOR_BOTTOM + 5);
  toy.droppedAt = performance.now();
}

function updateToy(dt) {
  if (!toy) return;
  toy.vy += GRAVITY * dt;
  toy.vx *= 0.995;
  toy.x += toy.vx * dt;
  toy.y += toy.vy * dt;
  const floorY = toy.held ? clamp(pointer.y + 40, FLOOR_TOP + 10, FLOOR_BOTTOM + 5) : toy.floorY;

  if (toy.held) {
    // the string can go slack, but never longer than STRING_LENGTH
    const dx = toy.x - pointer.x, dy = toy.y - pointer.y;
    const d = Math.hypot(dx, dy);
    if (d > STRING_LENGTH) {
      const nx = dx / d, ny = dy / d;
      toy.x = pointer.x + nx * STRING_LENGTH;
      toy.y = pointer.y + ny * STRING_LENGTH;
      const outward = toy.vx * nx + toy.vy * ny;
      if (outward > 0) { toy.vx -= outward * nx; toy.vy -= outward * ny; }
    }
  }
  if (toy.y + 9 * SCALE > floorY) {  // the toy's bottom touches the floor
    toy.y = floorY - 9 * SCALE;
    toy.vy = Math.min(0, toy.vy);
    toy.vx *= 0.9;
  }
  toy.x = clamp(toy.x, WALL_LEFT, WALL_RIGHT);
}

function toyIsInteresting(now) {
  return toy && (toy.held || now - toy.droppedAt < 4000);
}
