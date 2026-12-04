// The painter: one canvas, flat 2D fills and gradients only — no WebGL,
// no images, no external assets. Everything on screen is drawn from the
// world state, so a screenshot is always the real game.
import { WORLD, SHIP, MISSIONS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CENTRE = WORLD / 2;
const TAU = Math.PI * 2;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fitCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || VIEW_W;
    const h = canvas.clientHeight || VIEW_H;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  }

  function camera(state, w, h) {
    const ship = state.ship;
    const x = Math.max(w / 2, Math.min(WORLD - w / 2, ship.x));
    const y = Math.max(h / 2, Math.min(WORLD - h / 2, ship.y));
    return { x: x - w / 2, y: y - h / 2 };
  }

  function drawStarfield(state, cam, w, h) {
    ctx.fillStyle = '#04060d';
    ctx.fillRect(0, 0, w, h);
    for (const star of state.stars) {
      const par = 1 - star.layer * 0.22;
      let sx = (star.x * par - cam.x * par) % WORLD;
      let sy = (star.y * par - cam.y * par) % WORLD;
      if (sx < 0) sx += WORLD;
      if (sy < 0) sy += WORLD;
      // Fold the wrapped field onto the screen.
      sx = ((sx % w) + w) % w;
      sy = ((sy % h) + h) % h;
      const tw = 0.55 + 0.45 * Math.sin(state.time * 1.4 + star.twinkle);
      ctx.globalAlpha = tw * (0.35 + star.layer * 0.25);
      ctx.fillStyle = star.layer === 2 ? '#cfe8ff' : '#ffffff';
      ctx.fillRect(sx, sy, star.size, star.size);
    }
    ctx.globalAlpha = 1;
    // A faint nebula wash so the black never reads as empty.
    const neb = ctx.createRadialGradient(w * 0.8, h * 0.2, 40, w * 0.8, h * 0.2, 420);
    neb.addColorStop(0, 'rgba(64, 48, 120, 0.16)');
    neb.addColorStop(1, 'rgba(64, 48, 120, 0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, w, h);
    const neb2 = ctx.createRadialGradient(w * 0.15, h * 0.85, 30, w * 0.15, h * 0.85, 380);
    neb2.addColorStop(0, 'rgba(20, 90, 90, 0.14)');
    neb2.addColorStop(1, 'rgba(20, 90, 90, 0)');
    ctx.fillStyle = neb2;
    ctx.fillRect(0, 0, w, h);
  }

  function drawSun(cam) {
    const x = CENTRE - cam.x;
    const y = CENTRE - cam.y;
    const glow = ctx.createRadialGradient(x, y, 60, x, y, 560);
    glow.addColorStop(0, 'rgba(255, 214, 120, 0.55)');
    glow.addColorStop(0.45, 'rgba(255, 150, 60, 0.16)');
    glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, 560, 0, TAU);
    ctx.fill();
    const body = ctx.createRadialGradient(x - 60, y - 60, 20, x, y, 260);
    body.addColorStop(0, '#fff6d8');
    body.addColorStop(0.55, '#ffd76a');
    body.addColorStop(1, '#ff8c2e');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, 260, 0, TAU);
    ctx.fill();
  }

  function drawPlanet(planet, cam) {
    const x = planet.x - cam.x;
    const y = planet.y - cam.y;
    const r = planet.radius;
    const glow = ctx.createRadialGradient(x, y, r * 0.9, x, y, r * 1.9);
    glow.addColorStop(0, 'rgba(140, 180, 255, 0.10)');
    glow.addColorStop(1, 'rgba(140, 180, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.9, 0, TAU);
    ctx.fill();
    const body = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.2, x, y, r);
    body.addColorStop(0, planet.band);
    body.addColorStop(0.6, planet.color);
    body.addColorStop(1, '#101828');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    // Surface bands, drifting with the planet's spin.
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 5;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.arc(x, y + i * r * 0.36 + Math.sin(planet.spin + i) * 6, r * 0.92, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#eaf6ff';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(planet.surveyed ? `✓ ${planet.name}` : planet.name, x, y - r - 12);
  }

  function drawStation(station, cam, time) {
    const x = station.x - cam.x;
    const y = station.y - cam.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 0.25);
    ctx.strokeStyle = '#8fd8ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, station.radius, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-station.radius - 18, 0);
    ctx.lineTo(station.radius + 18, 0);
    ctx.moveTo(0, -station.radius - 18);
    ctx.lineTo(0, station.radius + 18);
    ctx.stroke();
    ctx.rotate(-time * 0.25);
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#cfe8ff';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Haven Station — dock to refuel', x, y - station.radius - 26);
  }

  function drawAsteroid(rock, cam) {
    const x = rock.x - cam.x;
    const y = rock.y - cam.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.angle);
    ctx.beginPath();
    const n = rock.verts.length;
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * TAU;
      const r = rock.radius * rock.verts[i];
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = '#6e6252';
    ctx.fill();
    ctx.strokeStyle = '#a08b6d';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#8a7a64';
    ctx.beginPath();
    ctx.arc(-rock.radius * 0.25, -rock.radius * 0.2, rock.radius * 0.22, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawSite(site, cam) {
    const x = site.x - cam.x;
    const y = site.y - cam.y;
    const pulse = 1 + 0.18 * Math.sin(site.pulse * 2.4);
    ctx.save();
    ctx.translate(x, y);
    if (site.kind === 'monolith') {
      ctx.fillStyle = site.found ? '#9adbe8' : '#5a6b8a';
      ctx.fillRect(-7 * pulse, -22 * pulse, 14 * pulse, 44 * pulse);
      ctx.strokeStyle = '#dfeaff';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-7 * pulse, -22 * pulse, 14 * pulse, 44 * pulse);
    } else if (site.kind === 'beacon') {
      ctx.strokeStyle = site.found ? '#ffd97a' : '#8a94a8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 16 * pulse, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = '#ffd97a';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, TAU);
      ctx.fill();
    } else if (site.kind === 'comet') {
      ctx.fillStyle = '#bfe3ff';
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(191, 227, 255, 0.5)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-8, 6);
      ctx.lineTo(-44, 34);
      ctx.stroke();
    } else {
      // wreck / probe / storm: a broken ring with a core.
      ctx.strokeStyle = site.found ? '#ffd97a' : '#7d8aa0';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 15 * pulse, 0.4, Math.PI * 1.5);
      ctx.stroke();
      ctx.fillStyle = '#e8eef7';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    if (site.found || site.kind === 'beacon') {
      ctx.fillStyle = site.found ? '#ffd97a' : '#9fb2cc';
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(site.found ? `✓ ${site.name}` : '? unknown signal', x, y - 30);
    }
  }

  function drawShip(state, cam) {
    const ship = state.ship;
    const x = ship.x - cam.x;
    const y = ship.y - cam.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flick = 18 + Math.sin(state.time * 31) * 5;
      const flame = ctx.createLinearGradient(-14, 0, -14 - flick, 0);
      flame.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
      flame.addColorStop(1, 'rgba(255, 120, 40, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-12, -6);
      ctx.lineTo(-14 - flick, 0);
      ctx.lineTo(-12, 6);
      ctx.closePath();
      ctx.fill();
    }
    // A dart the eye knows at a glance: pale hull, amber cockpit, twin fins.
    ctx.fillStyle = '#dfe9f5';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1b2b44';
    ctx.beginPath();
    ctx.arc(6, 0, 4.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(6, 0, 2.5, 0, TAU);
    ctx.fill();
    ctx.restore();
    if (ship.heat > 0) {
      ctx.strokeStyle = 'rgba(255, 120, 50, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 22 + Math.sin(state.time * 9) * 3, 0, TAU);
      ctx.stroke();
    }
  }

  function drawHud(state, w, h, screen) {
    const ship = state.ship;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    // Top-left: the ship's vitals.
    ctx.fillStyle = 'rgba(4, 10, 20, 0.55)';
    ctx.fillRect(12, 12, 300, 86);
    ctx.strokeStyle = 'rgba(127, 231, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(12, 12, 300, 86);
    bar(24, 26, 180, 10, ship.fuel / 100, '#7fe7ff', 'FUEL');
    bar(24, 48, 180, 10, ship.hull / 100, ship.hull < 30 ? '#ff7a6e' : '#8dff9a', 'HULL');
    ctx.fillStyle = '#eaf6ff';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText(`ORE ${state.ore}`, 24, 80);
    ctx.fillText(`DATA ${state.data}`, 110, 80);
    ctx.fillStyle = '#ffd97a';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(`SCORE ${state.score}`, 210, 80);
    if (ship.fuel <= 0) {
      ctx.fillStyle = '#ff7a6e';
      ctx.font = '700 14px system-ui, sans-serif';
      ctx.fillText('OUT OF FUEL — drift to Haven Station', 24, 116);
    }
    // Top-centre: the current mission.
    const mission = MISSIONS[Math.min(state.missionIndex, MISSIONS.length - 1)];
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(4, 10, 20, 0.55)';
    const missionText = state.missionIndex >= MISSIONS.length
      ? 'All missions complete — free exploration'
      : `MISSION ${state.missionIndex + 1}/${MISSIONS.length}: ${mission.text}`;
    const mw = ctx.measureText(missionText).width + 28;
    ctx.fillRect(w / 2 - mw / 2, 12, mw, 30);
    ctx.strokeStyle = 'rgba(255, 217, 122, 0.4)';
    ctx.strokeRect(w / 2 - mw / 2, 12, mw, 30);
    ctx.fillStyle = '#ffe9b0';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(missionText, w / 2, 32);
    // Top-right: clock and discoveries.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#eaf6ff';
    ctx.font = '600 14px system-ui, sans-serif';
    const mins = Math.floor(state.time / 60);
    const secs = Math.floor(state.time % 60);
    ctx.fillText(`T+${mins}:${String(secs).padStart(2, '0')}`, w - 16, 30);
    ctx.fillText(`DISCOVERED ${state.discovered.length}/6   SURVEYED ${state.surveyed}/5`, w - 16, 52);
    // Discovery log, right edge under the clock.
    ctx.textAlign = 'left';
    ctx.font = '12px system-ui, sans-serif';
    let ly = 76;
    for (const entry of state.log.slice(0, 5)) {
      const t = Math.floor(entry.t);
      const line = `[${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}] ${entry.text}`;
      ctx.fillStyle = 'rgba(4, 10, 20, 0.5)';
      const lw = ctx.measureText(line).width + 12;
      ctx.fillRect(w - lw - 12, ly - 11, lw, 17);
      ctx.fillStyle = '#cfe8ff';
      ctx.fillText(line, w - lw - 6, ly + 2);
      ly += 21;
    }
    // Bottom hint: controls, always visible so a new player is never lost.
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(234, 246, 255, 0.85)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('W thrust · A/D steer · S brake · SPACE scan · J fire laser · mouse aims, hold to thrust · P pause', w / 2, h - 12);
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(4, 8, 16, 0.6)';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#eaf6ff';
      ctx.font = '700 34px system-ui, sans-serif';
      ctx.fillText('PAUSED', w / 2, h / 2);
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText('Press P to keep flying', w / 2, h / 2 + 30);
    }
  }

  function bar(x, y, width, height, fraction, color, label) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width * Math.max(0, Math.min(1, fraction)), height);
    ctx.fillStyle = '#eaf6ff';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + width + 8, y + height - 1);
  }

  function drawMinimap(state, w, h) {
    const size = 148;
    const x0 = w - size - 14;
    const y0 = h - size - 34;
    const scale = size / WORLD;
    ctx.fillStyle = 'rgba(4, 10, 20, 0.6)';
    ctx.fillRect(x0, y0, size, size);
    ctx.strokeStyle = 'rgba(127, 231, 255, 0.4)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x0, y0, size, size);
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(x0 + CENTRE * scale, y0 + CENTRE * scale, 5, 0, TAU);
    ctx.fill();
    for (const planet of state.planets) {
      ctx.fillStyle = planet.color;
      ctx.beginPath();
      ctx.arc(x0 + planet.x * scale, y0 + planet.y * scale, Math.max(2.5, planet.radius * scale * 3), 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#8fd8ff';
    ctx.fillRect(x0 + state.station.x * scale - 2, y0 + state.station.y * scale - 2, 4, 4);
    for (const site of state.sites) {
      if (!site.found) continue;
      ctx.fillStyle = '#ffd97a';
      ctx.beginPath();
      ctx.arc(x0 + site.x * scale, y0 + site.y * scale, 2.5, 0, TAU);
      ctx.fill();
    }
    const ship = state.ship;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x0 + ship.x * scale, y0 + ship.y * scale, 3.5, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.beginPath();
    ctx.arc(x0 + ship.x * scale, y0 + ship.y * scale, 6, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#cfe8ff';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('SYSTEM MAP', x0, y0 - 6);
  }

  function drawTitle(state, w, h) {
    ctx.fillStyle = 'rgba(3, 6, 14, 0.45)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd97a';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText('M A K E . F U N   ·   B E S T   S P A C E   E X P L O R A T I O N   G A M E', w / 2, h / 2 - 128);
    ctx.fillStyle = '#f2f7ff';
    ctx.font = '800 64px system-ui, sans-serif';
    ctx.fillText('STARFALL', w / 2, h / 2 - 58);
    ctx.fillText('PROSPECTOR', w / 2, h / 2 + 8);
    ctx.fillStyle = '#bfe3ff';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Slingshot the star. Survey five worlds. Find what the dark is hiding.', w / 2, h / 2 + 46);
    ctx.fillStyle = '#eaf6ff';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText('W thrust · A/D steer · S brake · SPACE scan · J fire laser · mouse aims, hold to thrust', w / 2, h / 2 + 88);
    ctx.fillStyle = '#9fb2cc';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('The game is already flying — no click needed. Dock at Haven Station to refuel.', w / 2, h / 2 + 114);
  }

  function drawOver(state, w, h) {
    ctx.fillStyle = 'rgba(8, 4, 8, 0.62)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8a7a';
    ctx.font = '800 52px system-ui, sans-serif';
    ctx.fillText('SHIP LOST', w / 2, h / 2 - 30);
    ctx.fillStyle = '#eaf6ff';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText(`Score ${state.score} · Ore ${state.ore} · Data ${state.data} · Discovered ${state.discovered.length}/6`, w / 2, h / 2 + 8);
    ctx.fillStyle = '#9fb2cc';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Press R to fly again', w / 2, h / 2 + 42);
  }

  function draw(state, screen, best) {
    const { w, h } = fitCanvas();
    const cam = camera(state, w, h);
    drawStarfield(state, cam, w, h);
    drawSun(cam);
    for (const planet of state.planets) drawPlanet(planet, cam);
    drawStation(state.station, cam, state.time);
    for (const site of state.sites) drawSite(site, cam);
    for (const rock of state.asteroids) drawAsteroid(rock, cam);
    // Ore pickups glint so the eye can chase them.
    for (const pickup of state.pickups) {
      const x = pickup.x - cam.x;
      const y = pickup.y - cam.y;
      const tw = 0.6 + 0.4 * Math.sin(state.time * 6 + pickup.x);
      ctx.globalAlpha = tw;
      ctx.fillStyle = '#ffd97a';
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(state.time * 2);
      ctx.fillRect(-4, -4, 8, 8);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    for (const drone of state.drones) {
      const x = drone.x - cam.x;
      const y = drone.y - cam.y;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(drone.angle);
      ctx.fillStyle = '#ff7a6e';
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-9, -9);
      ctx.lineTo(-9, 9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    for (const bolt of state.bolts) {
      ctx.fillStyle = '#ff9a8a';
      ctx.beginPath();
      ctx.arc(bolt.x - cam.x, bolt.y - cam.y, 4, 0, TAU);
      ctx.fill();
    }
    for (const ring of state.scanRings) {
      const x = ring.x - cam.x;
      const y = ring.y - cam.y;
      const alpha = Math.max(0, 1 - ring.radius / ring.max);
      ctx.strokeStyle = `rgba(127, 231, 255, ${0.75 * alpha})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y, ring.radius, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = `rgba(127, 231, 255, ${0.4 * alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, ring.radius * 0.55, 0, TAU);
      ctx.stroke();
    }
    for (const flash of state.lasers) {
      const ship = state.ship;
      const alpha = flash.life / flash.max;
      ctx.strokeStyle = `rgba(255, 240, 170, ${alpha})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ship.x - cam.x, ship.y - cam.y);
      ctx.lineTo(ship.x - cam.x + Math.cos(flash.angle) * 520, ship.y - cam.y + Math.sin(flash.angle) * 520);
      ctx.stroke();
    }
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - cam.x - p.size / 2, p.y - cam.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    drawShip(state, cam);
    drawHud(state, w, h, screen);
    drawMinimap(state, w, h);
    if (screen === SCREEN_TITLE) drawTitle(state, w, h);
    if (screen === SCREEN_OVER) drawOver(state, w, h);
  }

  return { draw };
}
