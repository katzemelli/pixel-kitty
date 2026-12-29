// ---------- state ----------
const cat = {
  x: 800, y: 800,
  target: null,         // wander destination
  mode: "sit",          // "walk" | "sit" | "eat" | "play" | "jump" | "sleep" | "sill" | "close" | "knock" | "watch"
  place: "floor",       // "floor" | "couch" | "sill"
  after: null,          // where to jump once she reaches cat.target
  jump: null,
  lift: 0,              // how high above the ground she is mid-jump
  top: 665,             // y of the top of her sprite, for hearts and Zzz
  activityUntil: 0,     // how long she naps or watches the rain
  nextZ: 0,
  knockPlan: null,      // the thing she's jumping up to knock over
  knock: null,
  mischief: false,      // set when a close-up demand was ignored
  running: false,
  sitUntil: 0,
  facingLeft: false,
  blinkUntil: 0,
  nextBlink: 2000,
  lastPet: -Infinity,
  happyUntil: 0,
  eatUntil: 0,
  food: null,           // the treat being eaten
  nextBat: 0,
};

let tool = "pet";
const pointer = { x: -1, y: -1, down: false, over: false, inside: false, vx: 0, vy: 0, lastMove: 0 };
const particles = [];
const treats = [];      // { x, y, vx, vy, landY, flying }
let toy = null;         // { x, y, vx, vy, held, floorY, droppedAt } — x, y is where the string ties on
let strokeDistance = 0;

const stats = { pets: 0, treats: 0 };
try { Object.assign(stats, JSON.parse(localStorage.getItem("pixelkitty.stats")) || {}); } catch {}
try { stats.pets = Math.max(stats.pets, Number(localStorage.getItem("pixelkitty.pets")) || 0); } catch {}

// ---------- helpers ----------
function insideFloor(x, y) {
  let inside = false;
  for (let i = 0, j = FLOOR.length - 1; i < FLOOR.length; j = i++) {
    const [xi, yi] = FLOOR[i], [xj, yj] = FLOOR[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function randomFloorPoint() {
  for (;;) {
    const x = WALL_LEFT + Math.random() * (WALL_RIGHT - WALL_LEFT);
    const y = FLOOR_TOP + Math.random() * (FLOOR_BOTTOM - FLOOR_TOP);
    if (insideFloor(x, y)) return { x, y };
  }
}

// Nudge a point toward the middle of the room until it is on the floor.
function ontoFloor(p) {
  for (let i = 0; i < 50 && !insideFloor(p.x, p.y); i++) {
    p.x += (900 - p.x) * 0.1;
    p.y += (800 - p.y) * 0.1;
  }
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// A generous box around the cat, so hovering doesn't flicker between sprites.
function pointerOverCat() {
  if (closeUp) return overCloseUp(pointer.x, pointer.y);
  return Math.abs(pointer.x - cat.x) < 17 * SCALE && pointer.y > cat.top - 2 * SCALE && pointer.y < cat.y + 2 * SCALE;
}

function toRoomCoords(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) * canvas.width) / r.width,
    y: ((e.clientY - r.top) * canvas.height) / r.height,
  };
}

function saveStats() {
  try { localStorage.setItem("pixelkitty.stats", JSON.stringify(stats)); } catch {}
  document.getElementById("pets").textContent =
    `♥ ${stats.pets} pet${stats.pets === 1 ? "" : "s"} · ${stats.treats} treat${stats.treats === 1 ? "" : "s"}`;
}

function spawn(kind, x = cat.x, y = cat.top) {
  const crumb = kind === "crumb" || kind === "drop" || kind === "dirt", zzz = kind === "zzz";
  particles.push({
    kind,
    x: x + (Math.random() - 0.5) * (kind === "heart" ? 16 : crumb || zzz ? 6 : 28) * SCALE,
    y: y - Math.random() * 4 * SCALE,
    vx: crumb ? (Math.random() - 0.5) * 160 : zzz ? 25 : 0,
    vy: crumb ? -150 - Math.random() * 120 : -(30 + Math.random() * 25),
    gravity: crumb ? 900 : 0,
    age: 0,
    life: kind === "heart" ? 1.6 : crumb ? 0.5 : zzz ? 2 : 0.7,
  });
}
