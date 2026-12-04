// The world: one star system, a survey skiff, and everything that can be
// found in it. Fixed 1/60 s steps, no clocks and no Math.random after the
// seed, so a seeded run replays exactly.
import { WORLD, SHIP, GRAVITY, SCAN, LASER, DRONE, PLANETS, SITES, MISSIONS, SCORE } from './config.js';

export const EVENT_NONE = 0;
export const EVENT_DISCOVERY = 1;
export const EVENT_MISSION = 2;
export const EVENT_OVER = 4;
export const EVENT_DOCKED = 8;
export const EVENT_HIT = 16;

const CENTRE = WORLD / 2;
const TAU = Math.PI * 2;

function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}
function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  return d;
}
function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function createWorld(random) {
  const state = {
    time: 0,
    score: 0,
    ore: 0,
    data: 0,
    surveyed: 0,
    scannedSites: 0,
    discovered: [],
    log: [],
    missionIndex: 0,
    missionProgress: 0,
    over: false,
    docked: false,
    scanCooldown: 0,
    laserCooldown: 0,
    scanRings: [],
    particles: [],
    pickups: [],
    bolts: [],
    lasers: [],
    ship: null,
    planets: [],
    asteroids: [],
    sites: [],
    drones: [],
    station: null,
    stars: [],
  };

  function log(text) {
    state.log.unshift({ t: state.time, text });
    if (state.log.length > 6) state.log.length = 6;
  }

  function addScore(points, text) {
    state.score += points;
    if (text) log(text);
  }

  function buildSystem() {
    // Three parallax starfields, seeded once.
    for (let layer = 0; layer < 3; layer += 1) {
      const count = 90 + layer * 60;
      for (let i = 0; i < count; i += 1) {
        state.stars.push({
          x: random.range(0, WORLD), y: random.range(0, WORLD),
          layer, size: random.range(0.6, 1.8 + layer * 0.5),
          twinkle: random.range(0, TAU),
        });
      }
    }
    for (const spec of PLANETS) {
      state.planets.push({
        name: spec.name, color: spec.color, band: spec.band, radius: spec.radius,
        orbit: spec.orbit, speed: spec.speed, angle: spec.angle,
        x: CENTRE + Math.cos(spec.angle) * spec.orbit,
        y: CENTRE + Math.sin(spec.angle) * spec.orbit,
        surveyed: false, spin: random.range(0, TAU),
      });
    }
    // Home station rides a low orbit so docking is a real manoeuvre — far
    // enough out that the star's heat never touches it.
    state.station = {
      name: 'Haven Station', orbit: 900, speed: 0.055, angle: 3.6,
      x: CENTRE + Math.cos(3.6) * 900, y: CENTRE + Math.sin(3.6) * 900, radius: 46,
    };
    // Asteroid belt between Morrow and Halcyon, plus a few strays.
    for (let i = 0; i < 30; i += 1) {
      const angle = random.range(0, TAU);
      const orbit = random.range(2280, 2560);
      const verts = [];
      const n = random.int(7, 10);
      for (let v = 0; v < n; v += 1) verts.push(random.range(0.72, 1.25));
      state.asteroids.push({
        x: CENTRE + Math.cos(angle) * orbit, y: CENTRE + Math.sin(angle) * orbit,
        vx: 0, vy: 0, radius: random.range(13, 30), hp: random.int(2, 3),
        spin: random.range(-0.6, 0.6), angle: random.range(0, TAU), verts,
        orbit, orbitSpeed: random.range(0.008, 0.016), orbitAngle: angle,
      });
    }
    // Six sites, each far from the others so a scan is a real choice.
    const siteAngles = [0.3, 1.4, 2.5, 3.5, 4.6, 5.6];
    const siteOrbits = [980, 1450, 1900, 2350, 2900, 3050];
    for (let i = 0; i < SITES.length; i += 1) {
      const spec = SITES[i];
      state.sites.push({
        name: spec.name, kind: spec.kind, bonus: spec.bonus,
        x: CENTRE + Math.cos(siteAngles[i]) * siteOrbits[i],
        y: CENTRE + Math.sin(siteAngles[i]) * siteOrbits[i],
        found: false, pulse: random.range(0, TAU),
      });
    }
    // Rogue drones guard the wreck and the monolith.
    for (let i = 0; i < 4; i += 1) {
      const site = state.sites[i % 2 === 0 ? 0 : 1];
      state.drones.push({
        x: site.x + random.range(-160, 160), y: site.y + random.range(-160, 160),
        vx: 0, vy: 0, angle: random.range(0, TAU), hp: DRONE.hp,
        cooldown: random.range(1, 3), homeX: site.x, homeY: site.y,
      });
    }
  }

  function resetShip() {
    const s = state.station;
    state.ship = {
      x: s.x + 140, y: s.y + 60, vx: 0, vy: 0, angle: -Math.PI / 2,
      fuel: SHIP.fuelMax, hull: SHIP.hullMax, thrusting: false, heat: 0,
    };
  }

  function reset() {
    state.time = 0;
    state.score = 0;
    state.ore = 0;
    state.data = 0;
    state.surveyed = 0;
    state.scannedSites = 0;
    state.discovered = [];
    state.log = [];
    state.missionIndex = 0;
    state.missionProgress = 0;
    state.over = false;
    state.docked = false;
    state.scanCooldown = 0;
    state.laserCooldown = 0;
    state.scanRings = [];
    state.particles = [];
    state.pickups = [];
    state.bolts = [];
    state.lasers = [];
    state.planets = [];
    state.asteroids = [];
    state.sites = [];
    state.drones = [];
    state.stars = [];
    buildSystem();
    resetShip();
    log('Haven Station: survey the system. Scan, mine, discover.');
  }

  function mission() {
    return MISSIONS[Math.min(state.missionIndex, MISSIONS.length - 1)];
  }

  function checkMission() {
    const m = mission();
    if (state.missionIndex >= MISSIONS.length) return EVENT_NONE;
    let done = false;
    if (m.id === 'survey') done = state.surveyed >= m.need;
    else if (m.id === 'ore') done = state.ore >= m.need;
    else if (m.id === 'probe') done = state.discovered.includes('Lost Probe');
    else if (m.id === 'scan') done = state.scannedSites >= m.need;
    else if (m.id === 'chart') done = dist(state.ship.x, state.ship.y, CENTRE, CENTRE) > 2600;
    if (!done) return EVENT_NONE;
    state.missionIndex += 1;
    state.missionProgress = 0;
    addScore(SCORE.mission, `Mission complete: ${m.text}  +${SCORE.mission}`);
    return EVENT_MISSION;
  }

  function discoverSite(site, how) {
    if (site.found) return EVENT_NONE;
    site.found = true;
    state.discovered.push(site.name);
    state.scannedSites += 1;
    addScore(SCORE.discovery, `Discovered: ${site.name} (${how})  +${SCORE.discovery}`);
    if (site.bonus.ore > 0) {
      state.ore += site.bonus.ore;
      log(`Salvaged ${site.bonus.ore} ore from ${site.name}.`);
    }
    if (site.bonus.data > 0) {
      state.data += site.bonus.data;
      log(`Recovered ${site.bonus.data} data from ${site.name}.`);
    }
    for (let i = 0; i < 26; i += 1) {
      state.particles.push({
        x: site.x, y: site.y,
        vx: random.range(-90, 90), vy: random.range(-90, 90),
        life: random.range(0.5, 1.1), max: 1.1, size: random.range(1.5, 3.5), color: '#ffd97a',
      });
    }
    return EVENT_DISCOVERY;
  }

  function fireLaser(targetX, targetY) {
    const ship = state.ship;
    if (state.laserCooldown > 0 || ship.fuel < SHIP.shotCost) return;
    state.laserCooldown = LASER.cooldown;
    ship.fuel = Math.max(0, ship.fuel - SHIP.shotCost);
    const angle = targetX === undefined ? ship.angle : angleTo(ship.x, ship.y, targetX, targetY);
    state.lasers.push({ x: ship.x, y: ship.y, angle, life: 0.14, max: 0.14 });
    // The bolt hits the first thing along its line within range.
    let best = null;
    let bestD = LASER.range;
    const hit = (x, y, radius, ref) => {
      const d = dist(ship.x, ship.y, x, y);
      if (d > bestD + radius) return;
      const a = angleTo(ship.x, ship.y, x, y);
      if (Math.abs(angleDiff(a, angle)) > 0.22) return;
      if (d < bestD) { bestD = d; best = { ref, x, y }; }
    };
    for (const rock of state.asteroids) hit(rock.x, rock.y, rock.radius, { kind: 'rock', rock });
    for (const drone of state.drones) hit(drone.x, drone.y, DRONE.radius, { kind: 'drone', drone });
    if (!best) return;
    if (best.ref.kind === 'rock') {
      const rock = best.ref.rock;
      rock.hp -= LASER.damage;
      burst(best.x, best.y, '#c9a35a', 8);
      if (rock.hp <= 0) mineRock(rock);
    } else {
      const drone = best.ref.drone;
      drone.hp -= LASER.damage;
      burst(best.x, best.y, '#ff7a6e', 10);
      if (drone.hp <= 0) {
        state.drones = state.drones.filter((d) => d !== drone);
        state.data += 1;
        addScore(SCORE.drone, `Rogue drone down. Data core recovered.  +${SCORE.drone}`);
        burst(drone.x, drone.y, '#ff7a6e', 22);
      }
    }
  }

  function burst(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const a = random.range(0, TAU);
      const speed = random.range(40, 190);
      state.particles.push({
        x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
        life: random.range(0.3, 0.8), max: 0.8, size: random.range(1.5, 3), color,
      });
    }
  }

  function mineRock(rock) {
    state.asteroids = state.asteroids.filter((r) => r !== rock);
    burst(rock.x, rock.y, '#d8c49a', 18);
    const chunks = 3;
    for (let i = 0; i < chunks; i += 1) {
      const a = random.range(0, TAU);
      state.pickups.push({
        x: rock.x, y: rock.y,
        vx: Math.cos(a) * random.range(20, 70), vy: Math.sin(a) * random.range(20, 70),
        life: 14, kind: 'ore',
      });
    }
    log('Asteroid cracked open — ore adrift.');
  }

  function fireScan() {
    const ship = state.ship;
    if (state.scanCooldown > 0 || ship.fuel < SCAN.scanCost) return EVENT_NONE;
    state.scanCooldown = SCAN.cooldown;
    ship.fuel = Math.max(0, ship.fuel - SCAN.scanCost);
    state.scanRings.push({ x: ship.x, y: ship.y, radius: 30, max: SCAN.radius });
    let events = EVENT_NONE;
    for (const site of state.sites) {
      if (!site.found && dist(ship.x, ship.y, site.x, site.y) <= SCAN.radius) {
        events |= discoverSite(site, 'scan');
      }
    }
    for (const planet of state.planets) {
      if (!planet.surveyed && dist(ship.x, ship.y, planet.x, planet.y) <= SCAN.radius) {
        events |= surveyPlanet(planet);
      }
    }
    return events;
  }

  function surveyPlanet(planet) {
    if (planet.surveyed) return EVENT_NONE;
    planet.surveyed = true;
    state.surveyed += 1;
    addScore(SCORE.survey, `Surveyed ${planet.name} — atmosphere, gravity, landing zones mapped.  +${SCORE.survey}`);
    return EVENT_DISCOVERY;
  }

  function gravityAt(x, y) {
    let gx = 0;
    let gy = 0;
    const pull = (cx, cy, mass) => {
      const dx = cx - x;
      const dy = cy - y;
      const d2 = dx * dx + dy * dy;
      const d = Math.sqrt(d2) || 1;
      const force = Math.min(mass / Math.max(d2, 9000), GRAVITY.maxPull);
      gx += (dx / d) * force;
      gy += (dy / d) * force;
    };
    pull(CENTRE, CENTRE, GRAVITY.starMass);
    for (const planet of state.planets) pull(planet.x, planet.y, GRAVITY.planetMass);
    return { gx, gy };
  }

  // `control` is { turn, thrust, retro, aimX, aimY, fire, scan } in world
  // coordinates; the renderer and the shot autopilot both speak it.
  function step(dt, control, attract) {
    if (state.over) return EVENT_OVER;
    state.time += dt;
    if (state.scanCooldown > 0) state.scanCooldown -= dt;
    if (state.laserCooldown > 0) state.laserCooldown -= dt;
    const ship = state.ship;
    let events = EVENT_NONE;

    // Orbits advance: planets, station, belt rocks.
    for (const planet of state.planets) {
      planet.angle += planet.speed * dt;
      planet.x = CENTRE + Math.cos(planet.angle) * planet.orbit;
      planet.y = CENTRE + Math.sin(planet.angle) * planet.orbit;
      planet.spin += dt * 0.05;
    }
    const st = state.station;
    st.angle += st.speed * dt;
    st.x = CENTRE + Math.cos(st.angle) * st.orbit;
    st.y = CENTRE + Math.sin(st.angle) * st.orbit;
    for (const rock of state.asteroids) {
      rock.orbitAngle += rock.orbitSpeed * dt;
      rock.x = CENTRE + Math.cos(rock.orbitAngle) * rock.orbit;
      rock.y = CENTRE + Math.sin(rock.orbitAngle) * rock.orbit;
      rock.angle += rock.spin * dt;
    }
    for (const site of state.sites) site.pulse += dt;

    // Steering: keys turn at once; the mouse aims only when no key turns,
    // so the two never fight over the ship.
    if (control.turn) {
      ship.angle += control.turn * SHIP.turn * dt;
    } else if (control.aimX !== undefined && control.aimY !== undefined) {
      const want = angleTo(ship.x, ship.y, control.aimX, control.aimY);
      const diff = angleDiff(want, ship.angle);
      ship.angle += Math.max(-SHIP.turn * dt, Math.min(SHIP.turn * dt, diff));
    }

    // Gravity always pulls; thrust answers it. Fuel is the route decision.
    const g = gravityAt(ship.x, ship.y);
    ship.vx += g.gx * dt;
    ship.vy += g.gy * dt;
    ship.thrusting = false;
    if (control.thrust && ship.fuel > 0) {
      ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
      ship.thrusting = true;
      if (random.next() < 0.6) {
        state.particles.push({
          x: ship.x - Math.cos(ship.angle) * 16, y: ship.y - Math.sin(ship.angle) * 16,
          vx: -Math.cos(ship.angle) * 120 + random.range(-20, 20),
          vy: -Math.sin(ship.angle) * 120 + random.range(-20, 20),
          life: 0.35, max: 0.35, size: random.range(1.5, 3), color: '#ffb347',
        });
      }
    }
    if (control.retro && ship.fuel > 0) {
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > 1) {
        ship.vx -= (ship.vx / speed) * SHIP.retro * dt;
        ship.vy -= (ship.vy / speed) * SHIP.retro * dt;
        ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * 0.5 * dt);
      }
    }
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // The system edge is a soft wall: drift back in, no cheap escape.
    if (ship.x < 80) { ship.x = 80; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > WORLD - 80) { ship.x = WORLD - 80; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < 80) { ship.y = 80; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > WORLD - 80) { ship.y = WORLD - 80; ship.vy = -Math.abs(ship.vy) * 0.5; }

    // The star burns: heat inside its halo, death on contact.
    const starD = dist(ship.x, ship.y, CENTRE, CENTRE);
    if (starD < GRAVITY.heatRadius) {
      ship.hull -= GRAVITY.heatDamage * dt;
      ship.heat = 1;
      if (random.next() < 0.3) burst(ship.x, ship.y, '#ff9a3c', 1);
    } else ship.heat = 0;
    if (starD < 300) {
      ship.hull = 0;
      log('Flew into the star. The skiff is gone.');
    }

    // Planets: a slow close pass surveys; a hard hit hurts.
    for (const planet of state.planets) {
      const d = dist(ship.x, ship.y, planet.x, planet.y);
      if (d < planet.radius + 90 && speed < 90) events |= surveyPlanet(planet);
      if (d < planet.radius + SHIP.radius) {
        const push = angleTo(planet.x, planet.y, ship.x, ship.y);
        ship.x = planet.x + Math.cos(push) * (planet.radius + SHIP.radius);
        ship.y = planet.y + Math.sin(push) * (planet.radius + SHIP.radius);
        const impact = Math.max(0, speed - 60);
        if (impact > 0) {
          ship.hull -= impact * 0.12;
          ship.vx = Math.cos(push) * 60;
          ship.vy = Math.sin(push) * 60;
          events |= EVENT_HIT;
          burst(ship.x, ship.y, '#e8e0c8', 10);
        }
      }
    }

    // Docking: slow and close to Haven Station refuels and repairs.
    const dockD = dist(ship.x, ship.y, st.x, st.y);
    if (dockD < st.radius + 34 && speed < 60) {
      if (!state.docked) {
        state.docked = true;
        ship.fuel = SHIP.fuelMax;
        ship.hull = SHIP.hullMax;
        ship.vx = 0;
        ship.vy = 0;
        addScore(0, 'Docked at Haven Station — fuel and hull restored.');
        events |= EVENT_DOCKED;
      }
    } else if (dockD > st.radius + 120) state.docked = false;

    // Asteroids: mined by laser, dangerous at speed.
    for (const rock of [...state.asteroids]) {
      const d = dist(ship.x, ship.y, rock.x, rock.y);
      if (d < rock.radius + SHIP.radius) {
        const push = angleTo(rock.x, rock.y, ship.x, ship.y);
        ship.x = rock.x + Math.cos(push) * (rock.radius + SHIP.radius);
        ship.y = rock.y + Math.sin(push) * (rock.radius + SHIP.radius);
        const impact = Math.max(0, speed - 40);
        if (impact > 0) {
          ship.hull -= impact * 0.1;
          ship.vx = Math.cos(push) * 80;
          ship.vy = Math.sin(push) * 80;
          events |= EVENT_HIT;
          burst(ship.x, ship.y, '#d8c49a', 8);
        }
      }
    }

    // Sites: fly close and the discovery lands without a scan.
    for (const site of state.sites) {
      if (!site.found && dist(ship.x, ship.y, site.x, site.y) < 220) {
        events |= discoverSite(site, 'fly-by');
      }
    }

    // Drones: they close in and shoot; the laser answers.
    for (const drone of state.drones) {
      const d = dist(ship.x, ship.y, drone.x, drone.y);
      const home = dist(drone.x, drone.y, drone.homeX, drone.homeY);
      let tx = drone.homeX;
      let ty = drone.homeY;
      if (d < 620) { tx = ship.x; ty = ship.y; }
      const a = angleTo(drone.x, drone.y, tx, ty);
      drone.vx += Math.cos(a) * 90 * dt;
      drone.vy += Math.sin(a) * 90 * dt;
      const ds = Math.hypot(drone.vx, drone.vy);
      if (ds > DRONE.speed) { drone.vx = (drone.vx / ds) * DRONE.speed; drone.vy = (drone.vy / ds) * DRONE.speed; }
      drone.x += drone.vx * dt;
      drone.y += drone.vy * dt;
      drone.angle = a;
      drone.cooldown -= dt;
      if (d < DRONE.fireRange && drone.cooldown <= 0 && home < 900) {
        drone.cooldown = 2.2;
        const ba = angleTo(drone.x, drone.y, ship.x, ship.y);
        state.bolts.push({ x: drone.x, y: drone.y, vx: Math.cos(ba) * DRONE.boltSpeed, vy: Math.sin(ba) * DRONE.boltSpeed, life: 3 });
      }
    }
    for (const bolt of [...state.bolts]) {
      bolt.x += bolt.vx * dt;
      bolt.y += bolt.vy * dt;
      bolt.life -= dt;
      if (bolt.life <= 0) state.bolts = state.bolts.filter((b) => b !== bolt);
      else if (dist(bolt.x, bolt.y, ship.x, ship.y) < SHIP.radius + 4) {
        ship.hull -= DRONE.boltDamage;
        state.bolts = state.bolts.filter((b) => b !== bolt);
        events |= EVENT_HIT;
        burst(ship.x, ship.y, '#ff7a6e', 8);
      }
    }

    // Pickups drift in; flying over one banks it.
    for (const pickup of [...state.pickups]) {
      pickup.x += pickup.vx * dt;
      pickup.y += pickup.vy * dt;
      pickup.life -= dt;
      if (pickup.life <= 0) state.pickups = state.pickups.filter((p) => p !== pickup);
      else if (dist(pickup.x, pickup.y, ship.x, ship.y) < 34) {
        state.pickups = state.pickups.filter((p) => p !== pickup);
        state.ore += 1;
        addScore(SCORE.ore, null);
      }
    }

    // Rings, sparks and laser flashes fade on their own clock.
    for (const ring of [...state.scanRings]) {
      ring.radius += SCAN.ringSpeed * dt;
      if (ring.radius >= ring.max) state.scanRings = state.scanRings.filter((r) => r !== ring);
    }
    for (const p of [...state.particles]) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles = state.particles.filter((q) => q !== p);
    }
    for (const flash of [...state.lasers]) {
      flash.life -= dt;
      if (flash.life <= 0) state.lasers = state.lasers.filter((f) => f !== flash);
    }

    if (control.scan && !attract) events |= fireScan();
    if (control.fire && !attract) fireLaser(control.aimX, control.aimY);
    events |= checkMission();

    if (ship.hull <= 0) {
      ship.hull = 0;
      state.over = true;
      burst(ship.x, ship.y, '#ffb347', 40);
      log(`Ship lost after ${Math.floor(state.time)}s. Score ${state.score}. Press R to fly again.`);
      return EVENT_OVER;
    }
    return events;
  }

  reset();
  return { state, reset, step, fireScan, fireLaser, mission };
}
