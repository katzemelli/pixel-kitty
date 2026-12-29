// Pixel Kitty — a tiny tamagotchi-like cat that wanders the room, loves pets, treats and play.
// Coordinates are in room-image pixels (the canvas is the same size as assets/room/room.png).

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;

const SCALE = 5;          // one sprite pixel = 5 room pixels
const WALK_SPEED = 70;    // room pixels per second
const RUN_SPEED = 190;    // when going for a treat or a toy
const GRAVITY = 2200;
const STRING_LENGTH = 130;
const JUMP_TIME = 550;    // ms

// The floor area the cat's feet may stand on (a convex polygon).
const FLOOR = [[540, 700], [1180, 700], [1340, 820], [1320, 900], [460, 900], [460, 810]];
const FLOOR_TOP = 705, FLOOR_BOTTOM = 900, WALL_LEFT = 470, WALL_RIGHT = 1330;

// Places she can jump up to: where she sits up there, and where she jumps from on the floor.
const PLACES = {
  couch: { spot: { x: 800, y: 553 }, launch: { x: 800, y: 712 } },
  sill: { spot: { x: 940, y: 418 }, launch: { x: 940, y: 712 } },
  stand: { spot: { x: 1545, y: 548 }, launch: { x: 1335, y: 815 } },  // the TV stand, next to the plant
};
const BACK_TAIL = 10;     // the window-sill sprite's tail hangs this many pixels below her paws

const HINTS = {
  pet: "Hold your mouse button (or finger) and stroke the kitty to pet her.",
  treat: "Hold the mouse button to pick up a fish cracker. Let go to drop it, or flick to throw!",
  play: "Hold the mouse button to dangle the toy mouse. Wiggle it and she'll chase it!",
};
