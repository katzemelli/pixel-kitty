// ---------- cat brain ----------
// Moves the cat toward a point; returns true once it has arrived.
function moveCat(goal, speed, dt) {
  const dx = goal.x - cat.x, dy = goal.y - cat.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return true;
  const step = Math.min(dist, speed * dt);
  cat.x += (dx / dist) * step;
  cat.y += (dy / dist) * step;
  if (Math.abs(dx) > 1) cat.facingLeft = dx < 0;
  return false;
}

function goTo(goal, dt) {
  cat.mode = "walk";
  cat.running = true;
  cat.target = null;
  cat.after = null;
  cat.knockPlan = null;
  return moveCat(goal, RUN_SPEED, dt);
}

function startJump(to, toPlace, now) {
  cat.mode = "jump";
  cat.running = false;
  cat.jump = { fx: cat.x, fy: cat.y, tx: to.x, ty: to.y, start: now, toPlace };
  if (Math.abs(to.x - cat.x) > 4) cat.facingLeft = to.x < cat.x;
}

function updateJump(now) {
  const j = cat.jump;
  const t = Math.min(1, (now - j.start) / JUMP_TIME);
  cat.x = j.fx + (j.tx - j.fx) * t;
  cat.y = j.fy + (j.ty - j.fy) * t;
  cat.lift = 4 * t * (1 - t) * 70;  // a little arc on top of the straight line
  if (t < 1) return;
  cat.lift = 0;
  cat.place = j.toPlace;
  const knock = cat.knockPlan;
  cat.knockPlan = null;
  if (cat.place === "couch") {
    startKnead(now, "sleep");   // a little kneading to make it comfy first
    cat.mode = "knead";
    cat.activityUntil = now + (channel() === "fire" ? 30000 + Math.random() * 30000 : 15000 + Math.random() * 15000);
  } else if (knock && knockables[knock].state === "home") {
    cat.mode = "knock";
    cat.knock = { target: knock, phase: "stare", until: now + 1500, nudges: 0, doneAt: 0 };
  } else if (cat.place === "sill") {
    cat.mode = "sill";
    cat.activityUntil = now + 10000 + Math.random() * 10000;
  } else {
    sitDown(now, 300);
  }
}

function jumpDown(now) {
  startJump(PLACES[cat.place].launch, "floor", now);
}

// Up on the couch or the window sill.
function updateUpHigh(now, wantsFloor, holdingTreat) {
  const activity = cat.place === "couch" ? "sleep" : cat.place === "sill" ? "sill" : null;
  const petted = tool === "pet" && (pointer.over || now - cat.lastPet < 900);

  if (wantsFloor) {
    jumpDown(now);  // a treat or a toy is worth getting up for
  } else if (cat.mode === "knock") {
    updateKnock(now);  // too busy being naughty to notice you
  } else if (cat.mode === "knead") {
    updateKnead(now);  // making the sofa comfy; petting just makes her purr
  } else if (cat.mode === "stretch") {
    updateStretch(now);
  } else if (cat.mode === "sleep" && (petted || isHappy(now))) {
    cat.activityUntil = Math.max(cat.activityUntil, now + 5000);  // pets while napping: keep dozing
  } else if (petted || holdingTreat || isHappy(now)) {
    sitDown(now, 1500);  // turn around / wake up and look at you
  } else if (cat.mode === activity) {
    if (now > cat.activityUntil) {
      if (cat.mode === "sleep") startStretch(now);   // waking up: a big stretch and a yawn first
      else sitDown(now, 2000);
    }
  } else if (now > cat.sitUntil) {
    if (now < cat.activityUntil) cat.mode = activity;
    else jumpDown(now);
  }

  if (cat.mode === "sleep" && now > cat.nextZ) {
    cat.nextZ = now + 1400;
    spawn("zzz", cat.x - 6 * SCALE, cat.top + 4 * SCALE);  // from her head, on the left
  }
}

// After a little sit on the floor, decide what to do next.
function goToSill() {
  cat.after = "sill";
  PLACES.sill.spot.x = PLACES.sill.launch.x = 870 + Math.random() * 80;
  cat.target = { ...PLACES.sill.launch };
}

// Head for the perch next to something she's about to knock over.
function goKnock(name) {
  const o = knockables[name];
  cat.after = o.perch;
  cat.knockPlan = name;
  if (o.perch === "sill") PLACES.sill.spot.x = PLACES.sill.launch.x = o.perchX;
  cat.target = { ...PLACES[o.perch].launch };
}

function pickActivity() {
  const r = Math.random();
  const standing = Object.keys(knockables).filter((n) => knockables[n].state === "home");
  if (channel() === "birds" && (cat.tvCall || r < 0.5)) {
    cat.tvCall = false;
    cat.after = "watch";
    cat.target = { ...WATCH_SPOT };
  } else if (channel() === "fire" && (cat.tvCall || r < 0.45)) {
    cat.tvCall = false;   // a cosy fire: time to curl up on the sofa
    cat.after = "couch";
    cat.target = { ...PLACES.couch.launch };
  } else if (cat.mischief && standing.length) {
    cat.mischief = false;
    goKnock(standing[Math.floor(Math.random() * standing.length)]);
  } else if (r < (lights.on ? 0.2 : 0.32)) {   // she gets sleepy when the light is off
    cat.after = "couch";
    cat.target = { ...PLACES.couch.launch };
  } else if (r < 0.4) {
    if (knockables.vase.state === "home" && Math.random() < 0.3) goKnock("vase");
    else goToSill();
  } else if (r < 0.48 && knockables.plant.state === "home") {
    goKnock("plant");
  } else if (r < 0.53) {
    startStretch(performance.now());          // a good long stretch, right where she is
  } else if (r < 0.6) {
    startLoaf(performance.now());
  } else if (r < 0.66) {
    const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random());
    cat.after = "knead";                      // knead the soft rug
    cat.target = { x: RUG.x + Math.cos(a) * d * RUG.rx, y: RUG.y + Math.sin(a) * d * RUG.ry };
  } else if (r < 0.72) {
    startGroom(performance.now());
  } else if (r < 0.8) {
    cat.after = "close";  // come up to the screen and ask for something
    cat.target = { x: canvas.width / 2, y: FLOOR_BOTTOM - 5 };
  } else {
    cat.target = randomFloorPoint();
  }
}

// Chattering at the birds: little chirps with her mouth, every second or third one with a nose wrinkle.
function updateChirp(now) {
  const c = cat.chirp;
  if (now < c.until) return;
  if (!c.queue.length) {
    const rand = (lo, hi) => lo + Math.random() * (hi - lo);
    const wrinkle = --c.untilWrinkle <= 0;
    if (wrinkle) c.untilWrinkle = 2 + Math.floor(Math.random() * 2);
    c.queue = [[0, rand(150, 250)], [1, rand(70, 100)], ...(wrinkle ? [[2, rand(70, 100)]] : []),
      [3, rand(100, 150)], [0, rand(250, 700)]];   // ...and a pause before the next one
  }
  const [frame, ms] = c.queue.shift();
  c.frame = frame;
  c.until = now + ms;
  if (frame === 1 || frame === 2) playChatter();
}

// A little frame sequencer: anim.queue holds [frame, ms] steps; refill() is asked for more when it runs dry.
function stepAnim(now, refill) {
  const a = cat.anim;
  if (now < a.until) return false;
  if (!a.queue.length && !refill(a)) return true;   // finished
  const [frame, ms] = a.queue.shift();
  a.frame = frame;
  a.until = now + ms;
  a.entered = frame;
  return false;
}
const rand = (lo, hi) => lo + Math.random() * (hi - lo);

// Stretch & yawn: entering stretch, deep stretch, a huge yawn, sleepy recovery.
function startStretch(now) {
  cat.mode = "stretch";
  cat.running = false;
  cat.anim = { frame: 0, until: 0, queue: [[0, 300], [1, 350], [2, rand(450, 600)], [3, 550]] };
}
function updateStretch(now) {
  const before = cat.anim.frame;
  if (stepAnim(now, () => false)) return sitDown(now, 400);
  if (cat.anim.frame === 2 && before !== 2) playMeow("yawn");
}

// Grooming: lick the paw and wipe the face a few times, the chest, then leg up for the belly, and back to sitting.
function startGroom(now) {
  cat.mode = "groom";
  cat.running = false;
  const lick = () => rand(180, 260);
  const times = () => 2 + Math.floor(Math.random() * 3);
  const queue = [];
  for (let i = times(); i > 0; i--) queue.push([0, lick()], [1, lick()]);
  queue.push([2, 300], [3, lick()]);
  for (let i = times(); i > 0; i--) queue.push([4, lick()], [5, lick()]);
  queue.push([3, lick()]);
  cat.anim = { frame: 0, until: 0, queue };
}
function updateGroom(now) {
  if (stepAnim(now, () => false)) return sitDown(now, 1500);
  const f = cat.anim.entered;
  cat.anim.entered = undefined;
  if (f === 0 || f === 2 || f === 4) playLick();   // tongue out
}

// Loaf: paws tucked away, slow blinks every few seconds, and sleepy eyes after a long while.
function startLoaf(now) {
  cat.mode = "loaf";
  cat.running = false;
  cat.anim = { frame: 0, until: 0, queue: [], since: now, end: now + rand(10000, 25000), nextBlink: now + rand(3000, 7000) };
}
function updateLoaf(now) {
  const a = cat.anim;
  if (now > a.end) return sitDown(now, 800);
  stepAnim(now, (q) => {
    if (now < q.nextBlink) return false;
    q.nextBlink = now + rand(3000, 7000);
    if (now - q.since > 10000 && Math.random() < 0.35) q.queue.push([3, rand(1500, 2500)], [0, 10]);   // so drowsy
    else q.queue.push([1, 150], [2, rand(300, 500)], [1, 150], [0, 10]);                                   // slow blink
    return true;
  });
}

// Kneading on the rug or the sofa: left press, transfer, right press, transfer... and a blissful double press.
const RUG = { x: 880, y: 780, rx: 360, ry: 70 };
function startKnead(now, then) {
  cat.mode = "knead";
  cat.running = false;
  cat.anim = { frame: 1, until: 0, queue: [], then, end: now + rand(4000, 7000), cycles: 0, nextBliss: 3 + Math.floor(Math.random() * 2) };
}
function updateKnead(now) {
  const a = cat.anim;
  const done = stepAnim(now, (q) => {
    if (now > q.end) return false;
    const beat = () => rand(220, 280);
    if (++q.cycles >= q.nextBliss) {
      q.cycles = 0;
      q.nextBliss = 3 + Math.floor(Math.random() * 2);
      q.queue.push([3, rand(600, 900)]);
    } else {
      q.queue.push([0, beat()], [1, beat()], [2, beat()], [1, beat()]);
    }
    return true;
  });
  if (done) {
    if (a.then === "sleep") { cat.mode = "sleep"; return; }
    return sitDown(now, 800);
  }
  if (a.entered !== undefined) {   // a paw just pressed down: claws in, and a little cloud of fluff
    const pressed = a.entered;
    a.entered = undefined;
    for (const [dx, dy] of KNEAD_CLAWS[pressed]) scratchFluff(cat.x + dx, cat.y + dy);
    if (KNEAD_CLAWS[pressed].length) playScratch();
  }
}

// Tiny loose specks in the colour of whatever she's kneading, drifting up around her claws.
let roomPixels = null;
function surfaceColour(x, y, shade = 1) {
  if (!roomPixels && ready(room)) {
    const c = document.createElement("canvas");
    c.width = canvas.width; c.height = canvas.height;
    const g = c.getContext("2d");
    g.drawImage(room, 0, 0, c.width, c.height);
    try { roomPixels = g.getImageData(0, 0, c.width, c.height).data; } catch { roomPixels = false; }
  }
  if (!roomPixels) return "#ffc8dd";
  const i = (Math.round(clamp(y, 0, canvas.height - 1)) * canvas.width + Math.round(clamp(x, 0, canvas.width - 1))) * 4;
  const c = (v) => Math.round(clamp(v * shade, 0, 255));
  return `rgb(${c(roomPixels[i])}, ${c(roomPixels[i + 1])}, ${c(roomPixels[i + 2])})`;
}
const fluff = [];
function scratchFluff(x, y) {
  for (let i = 0; i < 6; i++) {
    const sx = x + rand(-12, 12), sy = y + rand(-2, 4);
    // the fabric's own colour, a touch lighter or darker so the loose fibres catch the light
    const shade = Math.random() < 0.6 ? rand(1.15, 1.35) : rand(0.7, 0.85);
    fluff.push({ x: sx, y: sy, vx: rand(-60, 60), vy: rand(-100, -30), age: 0, life: rand(0.8, 1.5),
      size: Math.random() < 0.5 ? 3 : 4, colour: surfaceColour(sx, sy + 6, shade) });
  }
}
function updateFluff(dt) {
  for (const f of fluff) {
    f.age += dt;
    f.vy += 70 * dt;          // they hang in the air a moment before settling
    f.vx *= 1 - 2 * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
  }
  for (let i = fluff.length - 1; i >= 0; i--) if (fluff[i].age > fluff[i].life) fluff.splice(i, 1);
}
function drawFluff() {
  for (const f of fluff) {
    ctx.globalAlpha = Math.max(0, 1 - f.age / f.life);
    ctx.fillStyle = f.colour;
    ctx.fillRect(Math.round(f.x), Math.round(f.y), f.size, f.size);
  }
  ctx.globalAlpha = 1;
}

function sitDown(now, ms) {
  cat.mode = "sit";
  cat.running = false;
  cat.sitUntil = Math.max(cat.sitUntil, now + ms);
}

function isHappy(now) {
  return now - cat.lastPet < 900 || now < cat.happyUntil;
}

function updateCat(now, dt) {
  const food = nearestTreat();
  const holdingTreat = tool === "treat" && pointer.down;

  if (cat.mode === "close") {
    if (closeUp) updateCloseUp(now, dt);
  } else if (cat.mode === "jump") {
    updateJump(now);
  } else if (cat.place !== "floor") {
    updateUpHigh(now, !!food || toyIsInteresting(now), holdingTreat);
  } else if (cat.mode === "eat") {
    if (Math.random() < dt * 4) spawn("crumb", cat.x, cat.y + 2);
    if (now > cat.eatUntil) {
      cat.food = null;
      stats.treats++;
      saveStats();
      cat.happyUntil = now + 1600;
      for (let i = 0; i < 3; i++) spawn("heart");
      playMeow("trill");
      if (Math.random() < 0.7) startGroom(now);   // after a snack: a good wash
      else sitDown(now, 2500);
    }
  } else if (food) {
    // walk up and sit just behind the cracker
    const side = cat.x < food.x ? 1 : -1;
    if (goTo({ x: food.x, y: food.y - 6 }, dt)) {
      treats.splice(treats.indexOf(food), 1);
      cat.food = food;
      cat.mode = "eat";
      cat.facingLeft = side < 0;
      cat.eatUntil = now + 2200;
    }
  } else if (holdingTreat) {
    sitDown(now, 1000);  // she sits and stares at the cracker
  } else if (toyIsInteresting(now)) {
    const toyX = toy.x - 6 * SCALE;  // middle of the toy's body
    const toyBottom = toy.y + 9 * SCALE;
    const side = cat.x < toyX ? 1 : -1;
    const goal = { x: toyX - side * 15 * SCALE, y: clamp(toyBottom + 10, FLOOR_TOP, FLOOR_BOTTOM) };
    const far = Math.hypot(goal.x - cat.x, goal.y - cat.y) > (cat.mode === "walk" ? 6 : 70);
    if (far) {
      goTo(goal, dt);
    } else {
      cat.mode = "play";
      cat.running = false;
      cat.facingLeft = side < 0;
      cat.sitUntil = now + 1500;
      // bat a toy lying on the floor so it hops away
      if (!toy.held && toyBottom > cat.y - 40 && now > cat.nextBat) {
        cat.nextBat = now + 900;
        toy.vy = -420;
        toy.vx = side * (180 + Math.random() * 120);
        spawn("sparkle", toyX, toy.y);
      }
    }
  } else if (cat.mode === "watch") {
    if (channel() !== "birds" || now > cat.watchUntil) sitDown(now, 1500);  // show's over
    else updateChirp(now);
  } else if (cat.mode === "stretch") {
    updateStretch(now);
  } else if (cat.mode === "groom") {
    updateGroom(now);
  } else if (cat.mode === "loaf") {
    updateLoaf(now);          // petting her in a loaf just makes her blissful
  } else if (cat.mode === "knead") {
    updateKnead(now);
  } else if (tool === "pet" && pointer.over) {
    sitDown(now, 1500);  // stop and look at the visitor
  } else if (isHappy(now)) {
    sitDown(now, 1500);
  } else if (cat.mode === "walk") {
    cat.running = false;
    if (!cat.target) cat.target = randomFloorPoint();
    if (moveCat(cat.target, WALK_SPEED, dt)) {
      cat.target = null;
      if (cat.after === "close") startCloseUp(now);
      else if (cat.after === "knead") startKnead(now, "sit");
      else if (cat.after === "watch") {
        cat.mode = "watch";
        cat.chirp = { frame: 0, queue: [], until: 0, untilWrinkle: 2 };
        cat.watchUntil = now + 10000 + Math.random() * 10000;
      }
      else if (cat.after) startJump(PLACES[cat.after].spot, cat.after, now);
      else sitDown(now, 2000 + Math.random() * 4000);
      cat.after = null;
    }
  } else if (now > cat.sitUntil) {
    cat.mode = "walk";
    pickActivity();
  }

  if (now > cat.nextBlink) {
    cat.blinkUntil = now + 150;
    cat.nextBlink = now + 2000 + Math.random() * 3500;
  }
}
