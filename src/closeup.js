// ---------- close-up: she comes to the screen and asks for something ----------
// Two frames, one paw up on the glass and then the other, plus a happy face for when she gets her wish.
const closeImgs = {};
for (const k of ["a", "b", "happy"]) {
  closeImgs[k] = new Image();
  closeImgs[k].src = `assets/cat/close_${k}.png`;
}
const CLOSE_SIZE = 468;
// Where the raised paw is in each frame, as a fraction of the picture
const RAISED_PAW = { a: { x: 0.18, y: 0.52 }, b: { x: 0.83, y: 0.6 } };
const DEMANDS = {
  pet: { icon: "heart", hint: "Kitty wants pets! Pick \u2665 pet and stroke her." },
  treat: { icon: "fish", hint: "Kitty wants a treat! Pick treat and drop a cracker on her." },
  play: { icon: "toy", hint: "Kitty wants to play! Pick play and dangle the mouse in front of her." },
};
let closeUp = null;
const prints = [];  // paw prints on the "glass"

function startCloseUp(now) {
  const wants = Object.keys(DEMANDS);
  closeUp = {
    want: wants[Math.floor(Math.random() * wants.length)],
    start: now, until: now + 20000,
    frame: "a", nextPaw: now + 700, pawAt: 0,
    progress: 0, batting: false, munchUntil: 0,
    doneAt: 0, leaveAt: 0,
  };
  cat.mode = "close";
  cat.running = false;
  showDemand(true);
  playMeow("ask");
}

function showDemand(on) {
  for (const b of toolButtons) b.classList.toggle("wanted", on && b.dataset.tool === closeUp.want);
}

// Where the big sprite sits on the canvas; it slides up from the bottom edge and back down.
function closeRect(now) {
  const w = CLOSE_SIZE, h = CLOSE_SIZE;
  let rise = Math.min(1, (now - closeUp.start) / 500);
  if (closeUp.leaveAt) rise = Math.max(0, 1 - (now - closeUp.leaveAt) / 500);
  const eased = 1 - (1 - rise) ** 3;
  return { x: canvas.width / 2 - w / 2, y: canvas.height - h + 20 + (1 - eased) * h, w, h };
}

function overCloseUp(x, y) {
  const r = closeRect(performance.now());
  return x > r.x + 0.08 * r.w && x < r.x + 0.92 * r.w && y > r.y + 0.12 * r.h && y < r.y + r.h;
}

function satisfy(now) {
  const r = closeRect(now);
  closeUp.doneAt = now;
  showDemand(false);
  playMeow("trill");
  for (let i = 0; i < 6; i++) spawn(i % 2 ? "sparkle" : "heart", r.x + r.w / 2, r.y + 0.2 * r.h);
}

function feedCloseUp(now) {
  const r = closeRect(now);
  closeUp.munchUntil = now + 1200;
  stats.treats++;
  saveStats();
  for (let i = 0; i < 6; i++) spawn("crumb", r.x + r.w / 2, r.y + 0.6 * r.h);
  if (closeUp.want === "treat") satisfy(now);
}

function updateCloseUp(now, dt) {
  const c = closeUp;
  if (c.leaveAt) {
    if (now - c.leaveAt > 500) {  // back down into the room, at the front
      closeUp = null;
      cat.x = canvas.width / 2;
      cat.y = FLOOR_BOTTOM - 5;
      sitDown(now, 2000);
    }
    return;
  }
  if (c.doneAt) {
    if (now - c.doneAt > 1800) c.leaveAt = now;
    return;
  }
  if (now > c.until) {  // nobody answered; she gives up... and plans some mischief
    showDemand(false);
    cat.mischief = true;
    mischiefHintUntil = now + 6000;
    playMeow("grumpy");
    c.leaveAt = now;
    return;
  }

  c.batting = c.want === "play" && toy && toy.held && overCloseUp(toy.x - 6 * SCALE, toy.y + 5 * SCALE);
  if (c.batting && (c.progress += dt) > 2.5) satisfy(now);

  // paw at the glass, one paw then the other, leaving little prints
  if (now > c.nextPaw && now - c.start > 500) {
    c.nextPaw = now + (c.batting ? 180 : 650);
    c.frame = c.frame === "a" ? "b" : "a";
    c.pawAt = now;
    if (!c.batting) {
      const r = closeRect(now), paw = RAISED_PAW[c.frame];
      prints.push({ x: r.x + paw.x * r.w, y: r.y + paw.y * r.h, age: 0 });
      if (prints.length > 10) prints.shift();
    }
  }
}

function drawCloseUp(now) {
  const c = closeUp;
  const r = closeRect(now);
  const happy = c.doneAt || now < c.munchUntil || now - cat.lastPet < 400;
  const tap = happy ? 0 : 8 * Math.max(0, 1 - (now - c.pawAt) / 150);  // a little bump as the paw hits the glass
  const pic = closeImgs[happy ? "happy" : c.frame];
  if (ready(pic)) ctx.drawImage(pic, Math.round(r.x), Math.round(r.y - tap), r.w, r.h);
}

function drawPrints() {
  const s = 6;
  for (const p of prints) {
    ctx.globalAlpha = 0.5 * Math.max(0, 1 - p.age / 4);
    ctx.drawImage(img.print, Math.round(p.x - 2.5 * s), Math.round(p.y - 3 * s), 5 * s, 6 * s);
  }
  ctx.globalAlpha = 1;
}

function drawBubble(now) {
  const r = closeRect(now);
  const icon = img[closeUp.doneAt ? "heart" : DEMANDS[closeUp.want].icon];
  const s = 7, b = 6;  // icon scale, border size
  const w = icon.width * s + 8 * b, h = icon.height * s + 6 * b;
  const cx = Math.round(r.x + r.w / 2);
  const bob = Math.round(Math.sin(now / 250) * 2) * 3;
  const x = cx - Math.round(w / 2), y = Math.round(r.y - h - 2 * b + bob);
  ctx.fillStyle = PALETTE.R;
  ctx.fillRect(x + b, y, w - 2 * b, h);
  ctx.fillRect(x, y + b, w, h - 2 * b);
  ctx.fillRect(cx - b, y + h, 2 * b, b);
  ctx.fillRect(cx - b, y + h + b, b, b);
  ctx.fillStyle = "#fff";
  ctx.fillRect(x + 2 * b, y + b, w - 4 * b, h - 2 * b);
  ctx.fillRect(x + b, y + 2 * b, w - 2 * b, h - 4 * b);
  ctx.drawImage(icon, cx - (icon.width * s) / 2, y + (h - icon.height * s) / 2, icon.width * s, icon.height * s);
}
