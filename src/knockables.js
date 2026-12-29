// ---------- things she can knock over ----------
const plantImg = new Image();
plantImg.src = "assets/room/plant.png";           // cut out of the room picture; room.png has the wall painted in behind it
const foreground = new Image();
foreground.src = "assets/room/foreground.png";    // the big leaves in the bottom corners, drawn over everything in the room

// Each object has a home, a perch where she sits so her paw reaches it, and the way it falls.
const knockables = {
  vase: {
    label: "vase", home: { x: 1040, y: 418 }, floorY: 714, perch: "sill", perchX: 962,
    nudge: { x: 4, y: 2 }, tip: { vx: 70, vy: -120, spin: 6 }, mess: "water",
    shove: { speed: 170, edge: 22 },   // shoved along the sill until it goes over the edge
    upright: () => img.vase, fallen: () => img.vase_empty, scale: SCALE,
  },
  plant: {
    label: "plant", home: { x: 1626.5, y: 548 }, floorY: 770, perch: "stand", perchX: 1545,
    nudge: { x: -3, y: 2 }, tip: { vx: -360, vy: -240, spin: -5 }, mess: "soil",  // she hooks it toward herself
    upright: () => plantImg, fallen: () => plantImg, scale: 1, shatters: true,
  },
};
for (const o of Object.values(knockables)) resetKnockable(o);
let mischiefHintUntil = 0;

function resetKnockable(o) {
  Object.assign(o, { x: o.home.x, y: o.home.y, angle: 0, state: "home", vx: 0, vy: 0, wobbleAt: -Infinity, spilled: null, pieces: null });
}

const KNOCK_FRAMES = { stare: 0, test: 1, shove: 2 };

function nudge(o, now) {
  o.x += o.nudge.x;
  o.y = Math.min(o.y + o.nudge.y, o.home.y + 8);  // inching toward the edge
  o.wobbleAt = now;
}

function tip(o) {
  Object.assign(o, { state: "falling", vx: o.tip.vx, vy: o.tip.vy });
}

// Her final shove: objects that slide get pushed away from her paw until they pass the edge; the plant just tips.
function shove(o) {
  if (!o.shove) return tip(o);
  const dir = Math.sign(o.x - cat.x) || 1;
  Object.assign(o, { state: "sliding", vx: dir * o.shove.speed, vy: 0, slideFrom: o.x });
}

// The pot breaks on the floor: shards and leaves fly out and land around a pile of soil.
const DEBRIS_SCALE = 4;
const DEBRIS = ["shard_0", "shard_1", "shard_2", "shard_3", "shard_2", "leaf_0", "leaf_1", "leaf_2", "leaf_0", "leaf_1", "leaf_2"];

function shatter(o) {
  Object.assign(o, { state: "floor", angle: 0, vx: 0, vy: 0 });
  o.pieces = [{ sprite: "soil", x: o.x, y: o.floorY + 2, floorY: o.floorY + 2, vx: 0, vy: 0, resting: true }];
  DEBRIS.forEach((name, i) => {
    const side = i % 2 ? 1 : -1;
    const left = Math.random() < 0.5 ? "_left" : "";
    o.pieces.push({
      sprite: name + left, x: o.x + side * 10, y: o.floorY - 20,
      floorY: o.floorY - 14 + Math.random() * 34,      // scattered a little in front of and behind the pile
      vx: side * (50 + Math.random() * 150) + o.tip.vx * 0.15, vy: -200 - Math.random() * 220, resting: false,
    });
  });
  for (let i = 0; i < 14; i++) spawn("dirt", o.x, o.floorY - 6 * SCALE);
}

function updatePieces(o, dt) {
  for (const p of o.pieces) {
    if (p.resting) continue;
    p.vy += GRAVITY * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.y >= p.floorY && p.vy > 0) {
      p.y = p.floorY;
      if (p.vy > 300) { p.vy *= -0.25; p.vx *= 0.4; }
      else p.resting = true;
    }
  }
}

function makeMess(o) {
  playCrash(o.mess);
  const dir = Math.sign(o.tip.spin);
  if (o.mess === "water") {
    o.spilled = { x: o.x + dir * 12 * SCALE, y: o.floorY + 4, r: 0, max: 9 * SCALE, color: "rgba(162, 196, 240, 0.55)", flower: true };
    for (let i = 0; i < 8; i++) spawn("drop", o.x + dir * 8 * SCALE, o.floorY - 4 * SCALE);
  } else {
    o.spilled = { x: o.x + dir * 4, y: o.floorY + 3, r: 0, max: 8 * SCALE, color: "rgba(92, 58, 52, 0.85)" };
    for (let i = 0; i < 10; i++) spawn("dirt", o.x, o.floorY - 6 * SCALE);
  }
}

function updateKnockables(now, dt) {
  for (const o of Object.values(knockables)) {
    if (o.state === "home") {
      const t = (now - o.wobbleAt) / 1000;
      o.angle = t < 0.6 ? Math.sin(t * 25) * 0.12 * (1 - t / 0.6) : 0;
    } else if (o.state === "sliding") {
      o.x += o.vx * dt;
      o.vx *= 1 - 1.5 * dt;                              // a little friction
      if (Math.abs(o.x - o.slideFrom) > o.shove.edge) {  // over the edge: now gravity takes over
        Object.assign(o, { state: "falling", vy: -60 });
      }
    } else if (o.state === "falling") {
      o.vy += GRAVITY * dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.angle = clamp(o.angle + Math.sign(o.vx || o.tip.spin) * Math.abs(o.tip.spin) * dt, -Math.PI / 2, Math.PI / 2);
      if (o.y >= o.floorY && o.vy > 0) {
        o.y = o.floorY;
        if (!o.spilled) makeMess(o);
        if (o.shatters) shatter(o);
        else if (o.vy > 500) { o.vy *= -0.3; o.vx *= 0.5; }
        else Object.assign(o, { state: "floor", angle: Math.sign(o.tip.spin) * Math.PI / 2, vx: 0, vy: 0 });
      }
    }
    if (o.pieces) updatePieces(o, dt);
    if (o.spilled) o.spilled.r = Math.min(o.spilled.max, o.spilled.r + 100 * dt);
  }
}

function fallenAt(x, y) {
  for (const o of Object.values(knockables)) {
    if (o.state !== "floor") continue;
    if (o.pieces) {
      if (o.pieces.some((p) => Math.abs(x - p.x) < 45 && y > p.y - 45 && y < p.y + 20)) return o;
      continue;
    }
    const s = o.upright();
    const len = s.height * o.scale, thick = s.width * o.scale;  // lying on its side
    if (Math.abs(x - o.x) < len / 2 + 30 && y > o.floorY - thick - 10 && y < o.floorY + 15) return o;
  }
  return null;
}

function restore(o) {
  for (let i = 0; i < 4; i++) spawn("sparkle", o.x, o.floorY);
  resetKnockable(o);
  o.wobbleAt = performance.now();
  for (let i = 0; i < 4; i++) spawn("sparkle", o.x, o.y - 50);
}

// Draw a sprite tipped over by `angle`. Upright, (x, y) is its bottom-centre; at 90 degrees it lies on its side at y.
function drawTipped(sprite, x, y, angle, scale = SCALE) {
  if (!ready(sprite)) return;
  const w = sprite.width * scale, h = sprite.height * scale;
  if (angle === 0) {
    ctx.drawImage(sprite, Math.round(x - w / 2), Math.round(y - h), w, h);
    return;
  }
  const t = Math.min(1, Math.abs(angle) / (Math.PI / 2));
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y - (h / 2) * (1 - t) - (w / 2) * t));
  ctx.rotate(angle);
  ctx.drawImage(sprite, -w / 2, -h / 2, w, h);
  ctx.restore();
}

function drawKnockable(o) {
  const sprite = o.spilled ? o.fallen() : o.upright();
  drawTipped(sprite, o.x, o.y, o.angle, o.scale);
}

function drawMess(m) {
  ctx.fillStyle = m.color;
  ctx.beginPath();
  ctx.ellipse(m.x, m.y, m.r, m.r / 4, 0, 0, Math.PI * 2);
  ctx.fill();
}

// She sits on her perch, looks right at you, and slowly paws the thing over the edge.
function updateKnock(now) {
  const k = cat.knock;
  const o = knockables[k.target];
  if (k.doneAt) {
    if (now - k.doneAt > 2000) {
      cat.activityUntil = 0;
      if (cat.place === "sill") {
        cat.mode = "sill";
        cat.activityUntil = now + 5000;
      } else {
        sitDown(now, 1500);
      }
    }
  } else if (now > k.until) {
    // stare (inch it with a test paw) x3, then a short suspicious stare, a last test... and the shove
    const rand = (lo, hi) => lo + Math.random() * (hi - lo);
    if (k.phase === "stare") {
      k.phase = "test";
      k.until = now + rand(140, 180);
      if (k.nudges < 3) nudge(o, now);
    } else if (k.phase === "test") {
      k.nudges++;
      if (k.nudges <= 3) { k.phase = "stare"; k.until = now + (k.nudges === 3 ? rand(350, 500) : 1400); }
      else { k.phase = "shove"; k.until = now + rand(100, 140); shove(o); }
    } else {
      k.doneAt = now;
    }
  }
}

function currentHint(now) {
  if (closeUp && closeUp.doneAt) return "\u2665 Thank you! \u2665";
  if (closeUp && !closeUp.leaveAt) return DEMANDS[closeUp.want].hint;
  if (now < mischiefHintUntil) return "Hmph! Kitty feels ignored\u2026 she looks a little mischievous.";
  const fallen = Object.values(knockables).filter((o) => o.state === "floor").map((o) => o.label);
  if (fallen.length) return `Oh no! Click the ${fallen.join(" and the ")} to put ${fallen.length > 1 ? "them" : "it"} back.`;
  if (tool === "pet" && pointer.inside && !pointer.down && overLamp(pointer)) {
    return lights.on ? "Click the lamp to switch the light off." : "Click the lamp to switch the light back on.";
  }
  if (tool === "pet" && pointer.inside && !pointer.down && !pointer.over && overTV(pointer)) {
    return "Click the TV to change the channel.";
  }
  if (cat.mode === "watch" && tool === "pet") return "Kitty is glued to the bird channel\u2026";
  return HINTS[tool];
}
