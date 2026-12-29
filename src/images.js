// ---------- sprites ----------
function makeSprite(rows, flip = false, scale = 1) {
  const c = document.createElement("canvas");
  c.width = rows[0].length * scale;
  c.height = rows.length * scale;
  const g = c.getContext("2d");
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      if (ch === ".") return;
      g.fillStyle = PALETTE[ch];
      g.fillRect((flip ? rows[0].length - 1 - x : x) * scale, y * scale, scale, scale);
    });
  });
  return c;
}

const img = {};
for (const [name, rows] of Object.entries(SPRITES)) {
  img[name] = makeSprite(rows);
  if (/^(shard|leaf)/.test(name)) img[name + "_left"] = makeSprite(rows, true);
}
// Sitting and walking: painted frames with her tabby stripes (assets/cat), drawn at their own size.
const CAT_ART = [
  ...["neutral", "blink", "happy", "watch"].flatMap((f) => [`sit_${f}_a`, `sit_${f}_b`]),
  ...[0, 1, 2, 3].flatMap((i) => [`walk_${i}`, `walk_${i}_left`]),
];
for (const name of CAT_ART) {
  img[name] = new Image();
  img[name].src = `assets/cat/${name}.png`;
  img[name].scale = 1;
}
// Curled up asleep: painted frames (with her tabby stripes), drawn at their own size.
for (const k of ["a", "b"]) {
  img[`sleep_${k}`] = new Image();
  img[`sleep_${k}`].src = `assets/cat/sleep_${k}.png`;
  img[`sleep_${k}`].scale = 1;
}
const scaleOf = (sprite) => sprite.scale || SCALE;
// Loaded and drawable? (A picture that failed to load counts as "complete" too, but drawing it would throw.)
const ready = (im) => !(im instanceof HTMLImageElement) || (im.complete && im.naturalWidth > 0);

// Sprite sheets cut into equal cells, read left to right, top to bottom. They face right; left is mirrored when drawn.
const SHEETS = {
  jump: { img: new Image(), cols: 2, rows: 2 },   // crouch, launch, airborne, landing
  play: { img: new Image(), cols: 2, rows: 1 },   // two batting frames
  knock: { img: new Image(), cols: 3, rows: 1 },  // suspicious sit, testing paw, final shove
};
SHEETS.knock.img.src = "assets/cat/knock_sheet.png";
SHEETS.chirp = { img: new Image(), cols: 2, rows: 2 };   // ready, chirp, nose wrinkle, chirp closing
SHEETS.chirp.img.src = "assets/cat/chirp_sheet.png";
for (const name of ["stretch", "loaf", "kneading"]) {   // stretch & yawn, loaf idle, kneading with claws
  SHEETS[name] = { img: new Image(), cols: 2, rows: 2 };
  SHEETS[name].img.src = `assets/cat/${name}_sheet.png`;
}
// Grooming: paw lick, face wipe, chest lick, leg up, belly lick (eyes open / closed)
SHEETS.groom = { img: new Image(), cols: 3, rows: 2 };
SHEETS.groom.img.src = "assets/cat/groom_sheet.png";
// Where the claws touch down in each kneading frame, relative to her bottom-centre (measured from the art).
const KNEAD_CLAWS = [[[0, -5], [13, -5]], [], [[33, -5]], [[-9, -5], [18, -5]]];
SHEETS.jump.img.src = "assets/cat/jump_sheet.png";
SHEETS.play.img.src = "assets/cat/play_sheet.png";
const cellSize = (sheet) => ({ w: sheet.img.width / sheet.cols, h: sheet.img.height / sheet.rows });

// (x, y) is the bottom-centre, like every other cat sprite.
function drawSheetFrame(sheet, i, x, y, left) {
  if (!ready(sheet.img)) return;
  const { w, h } = cellSize(sheet);
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (left) ctx.scale(-1, 1);
  ctx.drawImage(sheet.img, (i % sheet.cols) * w, Math.floor(i / sheet.cols) * h, w, h, -w / 2, -h, w, h);
  ctx.restore();
}

// Which sheet frame to show right now, or null for the ordinary sprites.
function catSheetFrame(now) {
  if (cat.mode === "jump") {
    const t = (now - cat.jump.start) / JUMP_TIME;
    return { sheet: SHEETS.jump, i: t < 0.15 ? 0 : t < 0.4 ? 1 : t < 0.85 ? 2 : 3 };
  }
  if (cat.mode === "play" && toyInReach()) return { sheet: SHEETS.play, i: Math.floor(now / 180) % 2 };
  if (cat.mode === "stretch") return { sheet: SHEETS.stretch, i: cat.anim.frame };
  if (cat.mode === "groom") return { sheet: SHEETS.groom, i: cat.anim.frame, left: false };
  if (cat.mode === "loaf") return { sheet: SHEETS.loaf, i: isHappy(now) ? 2 : cat.anim.frame, left: false };  // petted: blissful
  if (cat.mode === "knead") return { sheet: SHEETS.kneading, i: cat.anim.frame, left: false };
  if (cat.mode === "watch" && !isHappy(now)) return { sheet: SHEETS.chirp, i: cat.chirp ? cat.chirp.frame : 0, left: TV.x < cat.x };
  if (cat.mode === "knock" && !cat.knock.doneAt) {
    const o = knockables[cat.knock.target];
    return { sheet: SHEETS.knock, i: KNOCK_FRAMES[cat.knock.phase], left: o.x < cat.x };
  }
  return null;
}

const room = new Image();
room.src = "assets/room/room.png";
