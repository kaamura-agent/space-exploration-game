// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game starts by itself — the title is
// a banner over a live game, never a gate — and moves between title, play,
// paused and game over.
//
// ?seed=N fixes the star system. ?shot=start|cruise|scan|mine (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP, TITLE_HOLD } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_OVER } from './world.js';
import { ACTION_SCAN, ACTION_PAUSE, ACTION_RESTART, ACTION_ANY, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let titleLeft = TITLE_HOLD;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  // The title is a banner, not a gate: the ship already flies behind it.
  // Any key or click, or six seconds, drops the banner and play continues.
  function attractControl() {
    const ship = world.state.ship;
    const st = world.state.station;
    return { aimX: st.x + 260, aimY: st.y - 160, thrust: true, retro: false };
  }

  function restart() {
    world.reset();
    screen = SCREEN_PLAY;
    titleLeft = 0;
    accumulator = 0;
    announce('Flying. Scan with Space, mine with J.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (screen === SCREEN_TITLE && (actions & ACTION_ANY)) {
      screen = SCREEN_PLAY;
      titleLeft = 0;
      return actions;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_RESTART && screen === SCREEN_OVER) restart();
    return actions;
  }

  function readControl() {
    const mouse = input.mouse;
    const control = {
      turn: input.turn(),
      thrust: input.thrust(),
      retro: input.retro(),
      fire: input.firing(),
      scan: false,
    };
    // The mouse aims the ship: hold the button to thrust toward the
    // cursor, and the laser answers what you point at.
    if (mouse.moved) {
      const rect = canvas.getBoundingClientRect();
      const cam = cameraOf();
      control.aimX = cam.x + (mouse.x / rect.width) * cam.w;
      control.aimY = cam.y + (mouse.y / rect.height) * cam.h;
      if (mouse.down) control.fire = true;
    }
    return control;
  }

  // The renderer's camera, recomputed the same way, so a mouse position
  // maps back onto the world it points at.
  function cameraOf() {
    const w = canvas.clientWidth || 1280;
    const h = canvas.clientHeight || 800;
    const ship = world.state.ship;
    const x = Math.max(w / 2, Math.min(6400 - w / 2, ship.x));
    const y = Math.max(h / 2, Math.min(6400 - h / 2, ship.y));
    return { x: x - w / 2, y: y - h / 2, w, h };
  }

  function step(control, attract) {
    const events = world.step(STEP, control, attract);
    if (events & EVENT_OVER) {
      screen = SCREEN_OVER;
      announce(`Ship lost. Score ${world.state.score}. Press R to fly again.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    if (screen === SCREEN_TITLE) {
      titleLeft -= accumulator;
      while (accumulator >= STEP) {
        step(attractControl(), true);
        accumulator -= STEP;
      }
      if (titleLeft <= 0) screen = SCREEN_PLAY;
    } else if (screen === SCREEN_PLAY) {
      const control = readControl();
      if (actions & ACTION_SCAN) control.scan = true;
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step(control, false);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, 0);
  }

  // Leaving the tab pauses a running game rather than letting it drift unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Starfall Prospector. The game is already flying — W thrusts, Space scans.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
