// The screenshot scenes behind ?shot=start|cruise|scan|mine. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (aim at a target, thrust when lined up,
// fire at the nearest rock when it is close), so the frame is what a short
// game really looks like and the same seed always gives the same frame.
import { STEP, WORLD } from './config.js';

const CENTRE = WORLD / 2;

/** Steer toward a point: aim at it, thrust when roughly lined up. */
function steerTo(state, tx, ty) {
  const ship = state.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const d = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  // Ease off near the target so the ship settles instead of orbiting it.
  const thrust = d > 140 && speed < 460;
  // Never fly into the star: push away from it first.
  const starD = Math.hypot(ship.x - CENTRE, ship.y - CENTRE);
  if (starD < 700) return { aimX: ship.x + (ship.x - CENTRE), aimY: ship.y + (ship.y - CENTRE), thrust: true };
  return { aimX: tx, aimY: ty, thrust, retro: d < 220 && speed > 120 };
}

/** The nearest asteroid ahead of the ship, if one is in laser range. */
function nearestRock(state) {
  const ship = state.ship;
  let best = null;
  let bestD = 520;
  for (const rock of state.asteroids) {
    const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    if (d < bestD) { bestD = d; best = rock; }
  }
  return best;
}

function runSteps(world, seconds, controlFn) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    world.step(STEP, controlFn(world.state), false);
    if (world.state.over) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Unknown names stage the start scene.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'cruise') {
    // Chase the nearest planet and catch the slingshot: stop the moment the
    // planet fills the frame, then brake so it stays there.
    const planet = state.planets[1];
    let close = false;
    for (let i = 0; i < 40 / STEP && !close; i += 1) {
      world.step(STEP, steerTo(world.state, planet.x, planet.y), false);
      if (world.state.over) break;
      const d = Math.hypot(world.state.ship.x - planet.x, world.state.ship.y - planet.y);
      if (d < 400) close = true;
    }
    runSteps(world, 0.8, () => ({ thrust: false, retro: true }));
    return { screen: 'play' };
  }
  if (name === 'scan') {
    // Fly to the nearest site, ping it, and catch the ring mid-bloom.
    const site = state.sites[2];
    runSteps(world, 26, (s) => steerTo(s, site.x, site.y));
    world.fireScan();
    runSteps(world, 0.9, () => ({ thrust: false }));
    return { screen: 'play' };
  }
  if (name === 'mine') {
    // Push into the belt and crack rocks open; ore glints in the frame.
    runSteps(world, 24, (s) => {
      const control = steerTo(s, CENTRE + 2400, CENTRE - 300);
      const rock = nearestRock(s);
      if (rock) {
        control.fire = true;
        control.aimX = rock.x;
        control.aimY = rock.y;
      }
      return control;
    });
    return { screen: 'play' };
  }
  // start: five seconds of gentle flight beside Haven Station, title up.
  runSteps(world, 5, (s) => steerTo(s, s.station.x + 300, s.station.y - 200));
  return { screen: 'title' };
}
