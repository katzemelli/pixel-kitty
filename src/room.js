// ---------- rain in the window ----------
// Glass areas [x, y, w, h]. The sofa and the plants on the sill are left out so the rain stays behind them.
const GLASS = [
  [512, 46, 144, 336],   // left pane
  [682, 46, 452, 308],   // middle pane, above the plants
  [682, 354, 386, 32],   // middle pane, strip left of the hanging plant
  [1162, 46, 136, 302],  // right pane
];
const RAIN_SLANT = 0.2;  // drops drift left as they fall, like the painted streaks

function newDrop(anywhere) {
  const near = Math.random() < 0.35;
  return {
    x: 512 + Math.random() * 870,
    y: anywhere ? Math.random() * 420 : -30 - Math.random() * 100,
    speed: (near ? 650 : 420) + Math.random() * 120,
    len: near ? 5 : 3,
    alpha: near ? 0.85 : 0.5,
  };
}
const drops = Array.from({ length: 110 }, () => newDrop(true));

function updateRain(dt) {
  for (let i = 0; i < drops.length; i++) {
    const d = drops[i];
    d.y += d.speed * dt;
    d.x -= d.speed * RAIN_SLANT * dt;
    if (d.y > 420) drops[i] = newDrop(false);
  }
}

function drawRain() {
  ctx.save();
  ctx.beginPath();
  for (const [x, y, w, h] of GLASS) ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = "#a8d4ff";
  for (const d of drops) {
    ctx.globalAlpha = d.alpha;
    // a stepped, pixel-style streak: blocks of 2x4 shifting left as they go down
    const x = Math.round(d.x / 2) * 2, y = Math.round(d.y / 2) * 2;
    for (let i = 0; i < d.len; i++) ctx.fillRect(x - Math.round(i * 4 * RAIN_SLANT), y + i * 4, 2, 4);
  }
  const flash = lightning(performance.now());
  if (flash > 0) {
    ctx.globalAlpha = flash * 0.75;
    ctx.fillStyle = "#eef2ff";
    for (const [x, y, w, h] of GLASS) ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
}

// ---------- the lamp: lights off leaves only the TV (and the city outside) ----------
const LAMP = { x: 370, y: 215, w: 130, h: 175 };   // shade and pole of the floor lamp behind the sofa
const TV = { x: 1454, y: 387, screen: [1370, 294, 168, 186] };
const lights = { on: true, dark: 0 };              // dark eases from 0 (lamp on) to 1 (lamp off)
try { lights.on = localStorage.getItem("pixelkitty.lamp") !== "off"; } catch {}
lights.dark = lights.on ? 0 : 1;

// The darkness is painted once onto its own canvas, with the lit areas cut out of it.
const darkness = document.createElement("canvas");
darkness.width = canvas.width;
darkness.height = canvas.height;
(function paintDarkness() {
  const g = darkness.getContext("2d");
  g.fillStyle = "rgba(14, 10, 36, 0.8)";
  g.fillRect(0, 0, darkness.width, darkness.height);
  // the warm glow painted around the lamp should go darker than the rest
  const lamp = g.createRadialGradient(435, 300, 0, 435, 300, 330);
  lamp.addColorStop(0, "rgba(14, 10, 36, 0.5)");
  lamp.addColorStop(1, "rgba(14, 10, 36, 0)");
  g.fillStyle = lamp;
  g.fillRect(0, 0, darkness.width, darkness.height);

  g.globalCompositeOperation = "destination-out";
  const cut = (x, y, r, a, sy = 1) => {
    g.save();
    g.translate(x, y);
    g.scale(1, sy);
    const rg = g.createRadialGradient(0, 0, 0, 0, 0, r);
    rg.addColorStop(0, `rgba(0, 0, 0, ${a})`);
    rg.addColorStop(1, "rgba(0, 0, 0, 0)");
    g.fillStyle = rg;
    g.fillRect(-r, -r, 2 * r, 2 * r);
    g.restore();
  };
  cut(TV.x, TV.y, 520, 0.55);              // the TV lights up the stand and the wall around it
  cut(TV.x - 120, 760, 480, 0.4, 0.45);    // and spills across the floor in front of it
  g.fillStyle = "rgba(0, 0, 0, 0.45)";     // the city lights through the window
  for (const [x, y, w, h] of GLASS) g.fillRect(x, y, w, h);
  cut(905, 220, 420, 0.2, 0.7);
  g.fillStyle = "#000";                    // the screen itself stays fully bright
  g.beginPath();
  if (g.roundRect) g.roundRect(...TV.screen, 16); else g.rect(...TV.screen);
  g.fill();
})();

function overLamp(p) {
  return p.x > LAMP.x && p.x < LAMP.x + LAMP.w && p.y > LAMP.y && p.y < LAMP.y + LAMP.h;
}

function toggleLamp() {
  lights.on = !lights.on;
  playClick();
  try { localStorage.setItem("pixelkitty.lamp", lights.on ? "on" : "off"); } catch {}
}

function drawDarkness(now) {
  if (lights.dark <= 0) return;
  ctx.save();
  ctx.globalAlpha = lights.dark;
  ctx.drawImage(darkness, 0, 0);
  // the TV flickers a little as the picture changes
  const flicker = channel() === "fire"
    ? 0.8 + 0.25 * Math.sin(now / 90) * Math.sin(now / 230)
    : 0.75 + 0.15 * Math.sin(now / 370) + 0.1 * Math.sin(now / 97);
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = lights.dark * flicker * 0.16;
  const glow = ctx.createRadialGradient(TV.x, TV.y, 40, TV.x, TV.y, 560);
  glow.addColorStop(0, `rgb(${tvGlow()})`);
  glow.addColorStop(1, `rgba(${tvGlow()}, 0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(TV.x - 560, TV.y - 560, 1120, 1120);
  ctx.restore();
}

// ---------- the TV: click it to change the channel ----------
const CHANNELS = ["city", "fire", "birds"];   // "city" is the picture painted in the room
const TV_GLASS = [[1372, 302], [1537, 294], [1538, 482], [1371, 470]];  // the screen is a little skewed
const TV_BOX = { x: 1371, y: 294, w: 168, h: 189 };
const TV_PX = 3;                               // room pixels per TV pixel
const tvCanvas = document.createElement("canvas");
tvCanvas.width = TV_BOX.w / TV_PX;
tvCanvas.height = TV_BOX.h / TV_PX;
const tctx = tvCanvas.getContext("2d");
const tv = { channel: 0, switchedAt: -Infinity, tick: 0, birds: [], flyer: null, nextFlyer: 0 };
try { tv.channel = Math.max(0, CHANNELS.indexOf(localStorage.getItem("pixelkitty.tv"))); } catch {}
const channel = () => CHANNELS[tv.channel];

function overTV(p) {
  return p.x > TV_BOX.x && p.x < TV_BOX.x + TV_BOX.w && p.y > TV_BOX.y && p.y < TV_BOX.y + TV_BOX.h;
}

function changeChannel(now) {
  tv.channel = (tv.channel + 1) % CHANNELS.length;
  tv.switchedAt = now;
  playStatic();
  try { localStorage.setItem("pixelkitty.tv", channel()); } catch {}
  if (channel() === "birds" || channel() === "fire") callCatToTV(now);
}

// Fireplace: the classic "doom fire" — heat rises from the bottom row and cools as it climbs.
const FIRE_W = 36, FIRE_H = 34;
const FIRE_COLORS = ["#1c1020", "#3a1830", "#5c2038", "#8a2c40", "#c0404a", "#e06a4a", "#f2905a",
  "#f7b06a", "#fbcb7a", "#ffe08e", "#fff0c0"];
const fire = new Uint8Array(FIRE_W * FIRE_H);
for (let x = 0; x < FIRE_W; x++) fire[(FIRE_H - 1) * FIRE_W + x] = FIRE_COLORS.length - 1;

function stepFire() {
  for (let x = 0; x < FIRE_W; x++) {
    for (let y = 1; y < FIRE_H; y++) {
      const src = y * FIRE_W + x;
      const heat = fire[src];
      if (!heat) { fire[src - FIRE_W] = 0; continue; }
      const r = Math.floor(Math.random() * 3);
      const dst = clamp(src - FIRE_W - r + 1, 0, fire.length - 1);
      fire[dst] = Math.max(0, heat - (Math.random() < 0.55 ? 1 : 0));
    }
  }
}

function drawFireChannel() {
  const w = tvCanvas.width, h = tvCanvas.height;
  tctx.fillStyle = "#4a2a3a";                       // brick wall
  tctx.fillRect(0, 0, w, h);
  tctx.fillStyle = "#3a2030";
  for (let y = 0; y < h; y += 4) {
    tctx.fillRect(0, y, w, 1);
    for (let x = (y / 4) % 2 ? 0 : 3; x < w; x += 6) tctx.fillRect(x, y, 1, 4);
  }
  tctx.fillStyle = "#cdb4db";                       // mantel
  tctx.fillRect(4, 10, w - 8, 4);
  tctx.fillStyle = "#a08ab0";
  tctx.fillRect(4, 13, w - 8, 1);
  const ox = Math.round((w - FIRE_W) / 2), oy = 16;
  tctx.fillStyle = "#140a14";                       // the opening
  tctx.fillRect(ox - 1, oy, FIRE_W + 2, h - oy - 4);
  for (let y = 0; y < FIRE_H; y++) {
    for (let x = 0; x < FIRE_W; x++) {
      const heat = fire[y * FIRE_W + x];
      if (heat < 2) continue;
      tctx.fillStyle = FIRE_COLORS[heat];
      const fy = h - 7 - FIRE_H + y;                   // the hottest row sits behind the logs
      if (fy >= oy) tctx.fillRect(ox + x, fy, 1, 1);
    }
  }
  tctx.fillStyle = "#6b4438";                       // logs
  tctx.fillRect(ox + 6, h - 9, 24, 3);
  tctx.fillStyle = "#4a2e2a";
  tctx.fillRect(ox + 10, h - 7, 18, 2);
  tctx.fillStyle = "#cdb4db";                       // hearth
  tctx.fillRect(0, h - 4, w, 4);
}

// Bird channel: little birds hopping and pecking along a branch, and now and then one flies past.
const BIRD_KINDS = [
  { B: "#5b8fd8", C: "#f2a65a", H: "#5b8fd8" },   // bluebird
  { B: "#8a6a58", C: "#e0604a", H: "#8a6a58" },   // robin
  { B: "#e8c84a", C: "#f7e08a", H: "#3a3a44" },   // finch with a dark cap
];
const BIRD_POSES = {
  stand: ["...HH.", "..HHEk", "TBBCC.", ".BBCC.", "..l.l."],
  peck: ["......", "..BB..", "TBBBHH", ".BBCHE", "..l.lk"],
  hop: ["...HH.", "..HHEk", "TBBCC.", ".BBCC.", "......"],
  fly0: ["..BB...", "...BBHH", "TBBCCHE", "..CC..k", "......."],
  fly1: [".......", "....HH.", "TBBCCHE", "..BB..k", ".BB...."],
};

const BIRD_PX = 2;  // birds are drawn at double size so they read on the little screen

function drawBird(kind, pose, x, y, left) {
  const rows = BIRD_POSES[pose];
  const colors = { ...kind, E: "#1c1020", k: "#f2905a", l: "#5a3d5c", T: kind.B };
  rows.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch === ".") return;
    tctx.fillStyle = colors[ch];
    tctx.fillRect(Math.round(x) + (left ? row.length - 1 - i : i) * BIRD_PX, Math.round(y) + j * BIRD_PX, BIRD_PX, BIRD_PX);
  }));
}

for (let i = 0; i < 3; i++) tv.birds.push({ kind: BIRD_KINDS[i], x: 3 + i * 17, left: i === 2, pose: "stand", until: 0, hop: 0 });

function updateBirds(now, dt) {
  for (const b of tv.birds) {
    if (now > b.until) {  // pick something new to do
      const r = Math.random();
      b.pose = r < 0.4 ? "peck" : r < 0.7 ? "hop" : "stand";
      b.until = now + (b.pose === "peck" ? 300 : b.pose === "hop" ? 450 : 600 + Math.random() * 1200);
      if (b.pose === "hop") b.left = Math.random() < 0.5;
    }
    if (b.pose === "hop") b.x = clamp(b.x + (b.left ? -14 : 14) * dt, 1, tvCanvas.width - 13);
    b.hop = b.pose === "hop" ? Math.abs(Math.sin(now / 70)) * 3 : 0;
  }
  if (!tv.flyer && now > tv.nextFlyer) {
    const left = Math.random() < 0.5;
    tv.flyer = { kind: BIRD_KINDS[Math.floor(Math.random() * 3)], left, x: left ? tvCanvas.width + 2 : -16, y: 4 + Math.random() * 10, t: 0 };
  }
  if (tv.flyer) {
    const f = tv.flyer;
    f.t += dt;
    f.x += (f.left ? -26 : 26) * dt;
    if (f.x < -17 || f.x > tvCanvas.width + 3) { tv.flyer = null; tv.nextFlyer = now + 3000 + Math.random() * 4000; }
  }
}

function drawBirdChannel(now) {
  const w = tvCanvas.width, h = tvCanvas.height;
  const sky = tctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#a2d2ff");
  sky.addColorStop(1, "#e6f3ff");
  tctx.fillStyle = sky;
  tctx.fillRect(0, 0, w, h);
  tctx.fillStyle = "#ffffff";                       // a cloud drifting by
  const cx = ((now / 400) % (w + 20)) - 14;
  tctx.fillRect(cx, 7, 10, 2);
  tctx.fillRect(cx + 2, 5, 5, 2);
  tctx.fillStyle = "#9ccc8a";                       // hedge at the bottom
  for (let x = 0; x < w; x++) tctx.fillRect(x, h - 9 - Math.round(Math.sin(x * 0.7) * 1.5 + Math.sin(x * 0.23) * 1.5), 1, 12);
  tctx.fillStyle = "#7aa86e";
  tctx.fillRect(0, h - 4, w, 4);
  tctx.fillStyle = "#8a5a48";                       // the branch
  tctx.fillRect(0, 38, w, 3);
  tctx.fillRect(w - 16, 36, 7, 2);
  tctx.fillStyle = "#6b4438";
  tctx.fillRect(0, 41, w, 1);
  tctx.fillStyle = "#7ab870";
  for (const lx of [14, 33, 50]) { tctx.fillRect(lx, 41, 3, 3); tctx.fillRect(lx + 1, 44, 2, 1); }
  for (const b of tv.birds) drawBird(b.kind, b.pose, b.x, 30 - b.hop, b.left);
  const f = tv.flyer;
  if (f) drawBird(f.kind, Math.floor(f.t * 8) % 2 ? "fly0" : "fly1", f.x, f.y + Math.sin(f.t * 6) * 2, f.left);
}

function updateTV(now, dt) {
  if (channel() === "fire" && (tv.tick += dt) > 0.05) { tv.tick = 0; stepFire(); }
  if (channel() === "birds") updateBirds(now, dt);
}

function drawTV(now) {
  const staticFor = now - tv.switchedAt < 280;
  if (channel() === "city" && !staticFor) return;  // the painting already shows it
  const w = tvCanvas.width, h = tvCanvas.height;
  if (staticFor) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const v = 90 + Math.floor(Math.random() * 165);
        tctx.fillStyle = `rgb(${v}, ${v - 10}, ${v + 5})`;
        tctx.fillRect(x, y, 1, 1);
      }
    }
  } else if (channel() === "fire") drawFireChannel();
  else drawBirdChannel(now);
  ctx.save();
  ctx.beginPath();
  TV_GLASS.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(tvCanvas, TV_BOX.x, TV_BOX.y, TV_BOX.w, TV_BOX.h);
  ctx.fillStyle = "rgba(20, 10, 30, 0.07)";         // scanlines
  for (let y = TV_BOX.y; y < TV_BOX.y + TV_BOX.h; y += TV_PX * 2) ctx.fillRect(TV_BOX.x, y, TV_BOX.w, 1);
  ctx.restore();
}

// She can't resist the birds: she comes over and sits in front of the TV.
const WATCH_SPOT = { x: 1275, y: 792 };

function callCatToTV(now) {
  cat.tvCall = true;
  if (cat.mode === "sit" && cat.place === "floor") cat.sitUntil = now;   // straight away
  if (cat.mode === "walk" && !cat.after) {
    cat.target = null;
    sitDown(now, 0);
    cat.sitUntil = now;
  }
  if (channel() === "fire" && cat.mode === "sleep") {
    cat.activityUntil = Math.max(cat.activityUntil, now + 30000);  // already curled up on the sofa: stay there
  } else if (cat.mode === "sleep" || cat.mode === "sill") {
    cat.activityUntil = now;  // wakes up / turns around
  }
}

function tvGlow() {
  return { city: "150, 170, 255", fire: "255, 150, 90", birds: "170, 215, 255" }[channel()];
}
