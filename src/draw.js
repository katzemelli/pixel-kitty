// ---------- draw ----------
function drawSprite(sprite, x, y) {
  if (!ready(sprite)) return;
  // (x, y) is the bottom-centre of the sprite (where it touches the floor)
  const s = scaleOf(sprite);
  ctx.drawImage(sprite, Math.round(x - (sprite.width * s) / 2), Math.round(y - sprite.height * s),
    sprite.width * s, sprite.height * s);
}

// Asleep: slow breathing, her back rising by a couple of pixels.
function drawSleeping(sprite, now) {
  if (!ready(sprite)) return;
  const w = sprite.width, h = sprite.height + Math.round(1.5 + 1.5 * Math.sin(now / 650));
  ctx.drawImage(sprite, Math.round(cat.x - w / 2), Math.round(cat.y - h), w, h);
}

function drawAt(sprite, x, y) {
  // (x, y) is the top-left corner
  ctx.drawImage(sprite, Math.round(x), Math.round(y), sprite.width * SCALE, sprite.height * SCALE);
}

function shadow(x, y, rx) {
  ctx.fillStyle = "rgba(70, 40, 90, 0.25)";
  ctx.beginPath();
  ctx.ellipse(x, y - 2, rx, Math.max(4, rx / 5), 0, 0, Math.PI * 2);
  ctx.fill();
}

function toyInReach() {
  return toy && Math.abs(toy.x - 6 * SCALE - cat.x) < 30 * SCALE && toy.y + 9 * SCALE > cat.y - 40 * SCALE;
}

function catSprite(now) {
  const left = cat.facingLeft ? "_left" : "";
  if (cat.mode === "walk") return img[`walk_${Math.floor(now / (cat.running ? 90 : 160)) % 4}${left}`];
  if (cat.mode === "sleep") {
    // she snuggles in when petted, and shifts her paws now and then as she dreams
    const dreaming = now % 7000 > 5800;
    return now - cat.lastPet < 900 || dreaming ? img.sleep_b : img.sleep_a;
  }
  if (cat.mode === "sill") return img[`back_${Math.floor(now / 700) % 2 ? "a" : "b"}`];
  if (cat.mode === "eat") return img[`sit_${Math.floor(now / 220) % 2 ? "happy" : "blink"}_a`];  // munch munch
  if (cat.mode === "knock") return img.sit_happy_a;  // done: very pleased with herself
  if (cat.mode === "play") return img.sit_watch_a;  // the toy is out of reach: watching it, wide-eyed
  const happy = isHappy(now);
  const face = happy ? "happy" : now < cat.blinkUntil ? "blink" : "neutral";
  const tail = Math.floor(now / (happy ? 250 : 900)) % 2 ? "b" : "a";
  return img[`sit_${face}_${tail}`];
}

function drawToy() {
  drawAt(img.toy, toy.x - 11 * SCALE, toy.y);
}

function drawString() {
  // a pixel-y line from the fingertips to the toy's tail
  const dx = toy.x - pointer.x, dy = toy.y - pointer.y;
  const steps = Math.ceil(Math.hypot(dx, dy) / 3);
  for (const [color, offset] of [[PALETTE.R, 3], [PALETTE.S, 0]]) {
    ctx.fillStyle = color;
    for (let i = 0; i <= steps; i++) {
      const x = Math.round((pointer.x + (dx * i) / steps) / 3) * 3;
      const y = Math.round((pointer.y + (dy * i) / steps) / 3) * 3;
      ctx.fillRect(x, y + offset, 4, 4);
    }
  }
}

function draw(now) {
  if (ready(room)) ctx.drawImage(room, 0, 0, canvas.width, canvas.height);
  drawRain();
  drawTV(now);

  // shadows first, then everything on the floor sorted by depth
  const frame = catSheetFrame(now);
  const sprite = frame ? null : catSprite(now);
  const size = frame ? cellSize(frame.sheet) : { w: sprite.width * scaleOf(sprite), h: sprite.height * scaleOf(sprite) };
  const tailBelow = cat.mode === "sill" ? BACK_TAIL * SCALE : 0;
  cat.top = cat.y - cat.lift - size.h + tailBelow;
  const things = [];
  if (cat.mode !== "close") {
    if (cat.mode !== "jump") shadow(cat.x, cat.y, Math.min(size.w, 34 * SCALE) / 2);
    things.push({
      y: cat.y,
      draw: () => frame ? drawSheetFrame(frame.sheet, frame.i, cat.x, cat.y - cat.lift, frame.left ?? cat.facingLeft)
        : cat.mode === "sleep" ? drawSleeping(sprite, now)
        : drawSprite(sprite, cat.x, cat.y - cat.lift + tailBelow),
    });
  }
  for (const o of Object.values(knockables)) {
    const m = o.spilled;
    if (m) {
      drawMess(m);
      if (m.flower) things.push({ y: m.y, draw: () => drawTipped(img.flower, m.x + 4 * SCALE, m.y, Math.PI / 2) });
    }
    if (o.pieces) {
      for (const p of o.pieces) things.push({ y: p.y, draw: () => drawTipped(img[p.sprite], p.x, p.y, 0, DEBRIS_SCALE) });
    } else if (o.state !== "falling") {
      // while she paws at it, draw it just before her so her paw lands in front of it
      const pawing = cat.mode === "knock" && knockables[cat.knock.target] === o;
      things.push({ y: pawing ? Math.min(o.y, cat.y) - 0.5 : o.y, draw: () => drawKnockable(o) });
    }
  }
  for (const t of treats) {
    shadow(t.x, t.landY, 4 * SCALE);
    if (!t.flying) things.push({ y: t.y, draw: () => drawSprite(img.fish, t.x, t.y) });
  }
  if (cat.food && cat.eatUntil - now > 1000) {
    things.push({ y: cat.food.y, draw: () => drawSprite(img.fish, cat.food.x, cat.food.y) });
  }
  if (toy && !toy.held) {
    shadow(toy.x - 6 * SCALE, toy.floorY, 5 * SCALE);
    things.push({ y: toy.floorY, draw: drawToy });
  }
  things.sort((a, b) => a.y - b.y).forEach((t) => t.draw());
  drawFluff();

  // things in the air, then the big foreground leaves, then the close-up at the "glass"
  for (const t of treats) if (t.flying) drawSprite(img.fish, t.x, t.y);
  for (const o of Object.values(knockables)) if (o.state === "falling") drawKnockable(o);
  if (ready(foreground)) ctx.drawImage(foreground, 0, 0);
  drawPrints();  // smudges on the glass, behind her paws
  if (closeUp) drawCloseUp(now);
  if (toy && toy.held) { drawString(); drawToy(); }
  drawDarkness(now);
  const flash = lightning(now);
  if (flash > 0) {  // the lightning lights up the whole room for a moment
    ctx.fillStyle = `rgba(220, 228, 255, ${flash * (0.08 + 0.25 * lights.dark)})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    if (p.kind === "crumb" || p.kind === "drop" || p.kind === "dirt") {
      ctx.fillStyle = p.kind === "drop" ? PALETTE.A : p.kind === "dirt" ? "#5c3a34" : PALETTE.O;
      ctx.fillRect(p.x, p.y, SCALE, SCALE);
    }
    else drawSprite(img[p.kind], p.x, p.y);
  }
  ctx.globalAlpha = 1;

  if (closeUp && !closeUp.leaveAt) drawBubble(now);

  // a held cracker dangles just below the cursor
  if (tool === "treat" && pointer.down) drawSprite(img.fish, pointer.x, pointer.y + 7 * SCALE);
}
