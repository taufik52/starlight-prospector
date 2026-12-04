// STARLIGHT PROSPECTOR — all canvas drawing.
// One module owns every pixel: the starfield, the bodies, the ship, the
// particles, and the whole interface (title, HUD, log, minimap, end cards).
// The game draws in a fixed 1280x720 space; the page scales the canvas.
import {
  ANOMALY, BELT, RESOURCES, SHIP, STAR, THEME, VIEW, WORLD,
} from './config.js';
import { clockText, cargoText, SCREEN_COMPLETE, SCREEN_FAILED, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE } from './world.js';
import { hashString, mulberry32, range } from './random.js';

const FONT_TITLE = '700 84px "Trebuchet MS", Verdana, sans-serif';
const FONT_BIG = '700 34px "Trebuchet MS", Verdana, sans-serif';
const FONT_MED = '600 19px "Trebuchet MS", Verdana, sans-serif';
const FONT_SMALL = '15px "Trebuchet MS", Verdana, sans-serif';
const FONT_MONO = '14px "SF Mono", Consolas, monospace';

/** Precompute the parallax starfield and nebula blobs from the seed. */
export function buildSky(seed) {
  const rng = mulberry32(hashString(`sky-${seed}`));
  const layers = [[], [], []];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = [150, 90, 45][layer];
    for (let i = 0; i < count; i += 1) {
      layers[layer].push({
        x: range(rng, 0, WORLD.width), y: range(rng, 0, WORLD.height),
        r: range(rng, 0.6, 1.6 + layer * 0.7),
        tw: range(rng, 0, Math.PI * 2),
      });
    }
  }
  const nebulae = [];
  const palette = ['#1b2f5e', '#3a1e5e', '#0e3a4a', '#4a1e33'];
  for (let i = 0; i < 9; i += 1) {
    nebulae.push({
      x: range(rng, 0, WORLD.width), y: range(rng, 0, WORLD.height),
      r: range(rng, 320, 640), color: palette[i % palette.length],
    });
  }
  return { layers, nebulae };
}

/** Shorten text to at most `max` characters, cutting at a word boundary. */
function truncate(text, max) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max).lastIndexOf(' ');
  return `${text.slice(0, cut > 8 ? cut : max)}…`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, color, bg = '#1a2436') {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.strokeStyle = 'rgba(220,232,245,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

/** Camera: follows the ship, clamped to the world. */
function cameraFor(world) {
  const ship = world.ship;
  return {
    x: Math.max(0, Math.min(WORLD.width - VIEW.width, ship.x - VIEW.width / 2)),
    y: Math.max(0, Math.min(WORLD.height - VIEW.height, ship.y - VIEW.height / 2)),
  };
}

function drawSky(ctx, sky, cam, time) {
  ctx.fillStyle = THEME.bg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (const neb of sky.nebulae) {
    const x = neb.x - cam.x * 0.85;
    const y = neb.y - cam.y * 0.85;
    if (x < -neb.r || x > VIEW.width + neb.r || y < -neb.r || y > VIEW.height + neb.r) continue;
    const g = ctx.createRadialGradient(x, y, 0, x, y, neb.r);
    g.addColorStop(0, `${neb.color}55`);
    g.addColorStop(1, `${neb.color}00`);
    ctx.fillStyle = g;
    ctx.fillRect(x - neb.r, y - neb.r, neb.r * 2, neb.r * 2);
  }
  sky.layers.forEach((stars, layer) => {
    const parallax = 0.35 + layer * 0.25;
    for (const s of stars) {
      const x = s.x * parallax - cam.x * parallax;
      const y = s.y * parallax - cam.y * parallax;
      if (x < -4 || x > VIEW.width + 4 || y < -4 || y > VIEW.height + 4) continue;
      const twinkle = 0.55 + 0.45 * Math.sin(time * 1.7 + s.tw);
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = layer === 2 ? '#fff6d8' : '#cfe0ff';
      ctx.beginPath();
      ctx.arc(x, y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
}

function drawStar(ctx, cam, time) {
  const x = STAR.x - cam.x;
  const y = STAR.y - cam.y;
  const pulse = 1 + 0.02 * Math.sin(time * 2.1);
  const glow = ctx.createRadialGradient(x, y, STAR.radius * 0.4, x, y, STAR.radius * 2.4);
  glow.addColorStop(0, 'rgba(255, 179, 71, 0.55)');
  glow.addColorStop(0.5, 'rgba(255, 120, 40, 0.16)');
  glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - STAR.radius * 2.4, y - STAR.radius * 2.4, STAR.radius * 4.8, STAR.radius * 4.8);
  const body = ctx.createRadialGradient(x - STAR.radius * 0.25, y - STAR.radius * 0.25, 10, x, y, STAR.radius * pulse);
  body.addColorStop(0, '#fff3c4');
  body.addColorStop(0.55, '#ffc94d');
  body.addColorStop(1, '#ff7a1a');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, STAR.radius * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 90, 60, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, STAR.heatRadius, 0, Math.PI * 2);
  ctx.setLineDash([8, 10]);
  ctx.stroke();
  ctx.setLineDash([]);
  label(ctx, 'HELIOS PRIME — keep clear', x, y - STAR.radius - 14, '#ffb347');
}

function label(ctx, text, x, y, color = THEME.dim) {
  ctx.font = FONT_SMALL;
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawPlanet(ctx, body, cam, time) {
  const x = body.x - cam.x;
  const y = body.y - cam.y;
  if (x < -body.radius - 80 || x > VIEW.width + body.radius + 80 || y < -body.radius - 80 || y > VIEW.height + body.radius + 80) return;
  if (body.kind === 'gas') {
    // Banded giant: stacked ellipses read as bands at a glance.
    for (let i = 5; i >= 0; i -= 1) {
      ctx.fillStyle = i % 2 === 0 ? body.color : body.dark;
      ctx.beginPath();
      ctx.ellipse(x, y + (i - 2.5) * body.radius * 0.26, body.radius * 0.98, body.radius * 0.30, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(220,232,245,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, body.radius * 1.28, body.radius * 0.32, -0.12, 0, Math.PI * 2);
    ctx.stroke();
  } else if (body.kind === 'station') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(time * 0.4) * 0.06);
    ctx.fillStyle = '#3d5a74';
    ctx.fillRect(-52, -14, 104, 28);
    ctx.fillStyle = '#8affc1';
    ctx.fillRect(-14, -30, 28, 60);
    ctx.fillStyle = '#ffd34d';
    ctx.fillRect(-52, -22, 12, 8);
    ctx.fillRect(40, -22, 12, 8);
    ctx.fillStyle = '#dce8f5';
    ctx.font = FONT_SMALL;
    ctx.textAlign = 'center';
    ctx.fillText('MERIDIAN', 0, 48);
    ctx.restore();
  } else {
    const g = ctx.createRadialGradient(x - body.radius * 0.35, y - body.radius * 0.35, body.radius * 0.1, x, y, body.radius);
    g.addColorStop(0, body.color);
    g.addColorStop(1, body.dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, body.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (const c of body.craters) {
      ctx.beginPath();
      ctx.arc(x + c.x * body.radius, y + c.y * body.radius, c.r * body.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(220,232,245,0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, body.radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Resource tag: what the scan found, or a hint that it is unscanned.
  const tag = body.scanned
    ? (body.resource ? RESOURCES[body.resource].name : body.kind === 'gas' ? 'FUEL SCOOP' : 'SERVICES')
    : 'UNSCANNED';
  const tagColor = body.scanned ? (body.resource ? RESOURCES[body.resource].color : THEME.good) : THEME.dim;
  label(ctx, body.name.toUpperCase(), x, y - body.radius - 28, THEME.text);
  label(ctx, tag, x, y - body.radius - 12, tagColor);
  if (body.resource && body.remaining === 0) label(ctx, 'DEPLETED', x, y + body.radius + 20, THEME.bad);
}

function drawRocks(ctx, world, cam) {
  for (const rock of world.rocks) {
    const x = rock.x - cam.x;
    const y = rock.y - cam.y;
    if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.angle);
    ctx.fillStyle = rock.scanned ? '#8a7f74' : '#6e6a63';
    ctx.beginPath();
    rock.points.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x * rock.r, p.y * rock.r);
      else ctx.lineTo(p.x * rock.r, p.y * rock.r);
    });
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,232,245,0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
}

function drawAnomaly(ctx, cam, time) {
  const x = ANOMALY.x - cam.x;
  const y = ANOMALY.y - cam.y;
  if (x < -120 || x > VIEW.width + 120 || y < -120 || y > VIEW.height + 120) return;
  for (let i = 0; i < 3; i += 1) {
    const r = ANOMALY.radius * (0.5 + 0.3 * Math.sin(time * 1.3 + i * 2.1));
    ctx.strokeStyle = `rgba(255, 138, 240, ${0.7 - i * 0.2})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r, time * 0.8 + i, time * 0.8 + i + Math.PI * 1.4);
    ctx.stroke();
  }
  label(ctx, 'THE SHIMMER', x, y - ANOMALY.radius - 12, '#ff8af0');
}

function drawShip(ctx, world, cam) {
  const ship = world.ship;
  const x = ship.x - cam.x;
  const y = ship.y - cam.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle + Math.PI / 2);
  if (ship.thrusting) {
    const flick = 14 + Math.random() * 10;
    const g = ctx.createLinearGradient(0, 10, 0, 10 + flick + 14);
    g.addColorStop(0, '#fff3c4');
    g.addColorStop(0.5, '#ffb347');
    g.addColorStop(1, 'rgba(255, 90, 60, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-6, 10);
    ctx.lineTo(0, 10 + flick + 12);
    ctx.lineTo(6, 10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8f1ff';
  ctx.strokeStyle = '#2a3f5f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(11, 12);
  ctx.lineTo(4, 8);
  ctx.lineTo(-4, 8);
  ctx.lineTo(-11, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7fd4ff';
  ctx.beginPath();
  ctx.arc(0, -4, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Dock ring while docked.
  if (ship.docked) {
    ctx.strokeStyle = THEME.good;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(x, y, SHIP.radius + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawParticles(ctx, world, cam) {
  for (const p of world.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x - cam.x, p.y - cam.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawScanRing(ctx, world, cam) {
  if (!world.scanRing) return;
  const t = world.scanRing.t;
  ctx.strokeStyle = `rgba(127, 212, 255, ${0.9 * (1 - t)})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(world.scanRing.x - cam.x, world.scanRing.y - cam.y, SHIP.scanRadius * t + 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = `rgba(127, 212, 255, ${0.7 * (1 - t)})`;
  ctx.font = FONT_SMALL;
  ctx.textAlign = 'center';
  ctx.fillText('SCANNING…', world.scanRing.x - cam.x, world.scanRing.y - cam.y - SHIP.scanRadius * t - 8);
}

function drawHud(ctx, world) {
  const ship = world.ship;
  // Top bar.
  ctx.fillStyle = THEME.panel;
  roundRect(ctx, 12, 10, 1256, 54, 8);
  ctx.fill();
  ctx.strokeStyle = THEME.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = THEME.accent;
  ctx.font = FONT_MED;
  ctx.textAlign = 'left';
  ctx.fillText('STARLIGHT PROSPECTOR', 28, 34);
  ctx.fillStyle = THEME.dim;
  ctx.font = FONT_SMALL;
  ctx.fillText('KESTREL · HELIOS SYSTEM', 28, 52);
  // Fuel.
  ctx.fillStyle = THEME.text;
  ctx.font = FONT_MED;
  ctx.fillText('FUEL', 330, 34);
  bar(ctx, 380, 22, 150, 14, ship.fuel / SHIP.fuelCapacity, ship.fuel < 25 ? THEME.bad : THEME.fuel);
  ctx.fillStyle = THEME.text;
  ctx.font = FONT_SMALL;
  ctx.fillText(`${Math.round(ship.fuel)}`, 536, 34);
  // Hull.
  ctx.fillStyle = THEME.text;
  ctx.font = FONT_MED;
  ctx.fillText('HULL', 580, 34);
  bar(ctx, 630, 22, 110, 14, ship.hull / SHIP.hullMax, ship.hull < 35 ? THEME.bad : THEME.good);
  ctx.fillStyle = THEME.text;
  ctx.font = FONT_SMALL;
  ctx.fillText(`${Math.round(ship.hull)}`, 746, 34);
  // Credits, cargo, clock.
  ctx.fillStyle = THEME.accent;
  ctx.font = FONT_MED;
  ctx.textAlign = 'right';
  ctx.fillText(`${world.credits} cr`, 1010, 34);
  ctx.fillStyle = THEME.text;
  ctx.font = FONT_SMALL;
  ctx.fillText(`CARGO  ${cargoText(world)}`, 1010, 52);
  ctx.fillStyle = world.timeLeft < 60 ? THEME.bad : THEME.text;
  ctx.font = FONT_BIG;
  ctx.fillText(clockText(world), 1252, 42);
  ctx.textAlign = 'left';

  // Contracts, left.
  ctx.fillStyle = THEME.panel;
  roundRect(ctx, 12, 76, 300, 150, 8);
  ctx.fill();
  ctx.strokeStyle = THEME.panelEdge;
  ctx.stroke();
  ctx.fillStyle = THEME.accent;
  ctx.font = FONT_MED;
  ctx.fillText('GUILD CONTRACTS', 26, 100);
  const SHORT = { ferrite: 'Ferrite', cryo: 'Cryo-ice', xeno: 'Xeno', relic: 'Relic' };
  world.contracts.forEach((c, i) => {
    const y = 126 + i * 36;
    ctx.fillStyle = c.done ? THEME.good : THEME.text;
    ctx.font = FONT_SMALL;
    ctx.fillText(c.done ? '✓' : '○', 26, y);
    ctx.fillText(c.title, 48, y);
  });
  // The needs line, drawn cleanly under each title line.
  world.contracts.forEach((c, i) => {
    const y = 126 + i * 36;
    ctx.fillStyle = THEME.dim;
    ctx.font = '12px "Trebuchet MS", Verdana, sans-serif';
    const needs = Object.entries(c.needs).map(([res, n]) => `${Math.min(n, world.cargo[res] ?? 0)}/${n} ${SHORT[res] ?? RESOURCES[res].name}`).join(' · ');
    ctx.fillText(`${needs}  —  ${c.pay} cr`, 48, y + 13);
  });

  // Survey log, right.
  ctx.fillStyle = THEME.panel;
  roundRect(ctx, 968, 76, 300, 190, 8);
  ctx.fill();
  ctx.strokeStyle = THEME.panelEdge;
  ctx.stroke();
  ctx.fillStyle = THEME.accent;
  ctx.font = FONT_MED;
  ctx.fillText('SURVEY LOG', 982, 100);
  ctx.font = FONT_MONO;
  const lines = world.log.length > 0 ? world.log : [{ t: 0, text: 'No entries yet — scan a world.', kind: 'info' }];
  lines.slice(-6).forEach((entry, i) => {
    const y = 122 + i * 24;
    const mm = String(Math.floor(entry.t / 60)).padStart(1, '0');
    const ss = String(Math.floor(entry.t % 60)).padStart(2, '0');
    ctx.fillStyle = entry.kind === 'good' ? THEME.good : entry.kind === 'warn' ? THEME.warn : entry.kind === 'bad' ? THEME.bad : THEME.dim;
    ctx.fillText(`${mm}:${ss}`, 982, y);
    ctx.fillStyle = THEME.text;
    ctx.fillText(truncate(entry.text, 26), 1028, y);
  });

  // Hints, bottom left.
  ctx.fillStyle = 'rgba(8, 14, 28, 0.7)';
  roundRect(ctx, 12, 676, 560, 32, 8);
  ctx.fill();
  ctx.fillStyle = THEME.dim;
  ctx.font = FONT_SMALL;
  ctx.fillText('WASD thrust · SPACE scan · E dock / undock · F buy fuel at Meridian · R rescue · P pause', 24, 697);

  // Minimap, bottom right.
  const mw = 190;
  const mh = 138;
  const mx = VIEW.width - mw - 12;
  const my = VIEW.height - mh - 12;
  ctx.fillStyle = THEME.panel;
  roundRect(ctx, mx, my, mw, mh, 8);
  ctx.fill();
  ctx.strokeStyle = THEME.panelEdge;
  ctx.stroke();
  const sx = mw / WORLD.width;
  const sy = mh / WORLD.height;
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(mx + STAR.x * sx, my + STAR.y * sy, 5, 0, Math.PI * 2);
  ctx.fill();
  for (const body of world.bodies) {
    ctx.fillStyle = body.scanned ? body.color : '#5a6b82';
    ctx.beginPath();
    ctx.arc(mx + body.x * sx, my + body.y * sy, body.kind === 'gas' ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ff8af0';
  ctx.beginPath();
  ctx.arc(mx + ANOMALY.x * sx, my + ANOMALY.y * sy, 2.5, 0, Math.PI * 2);
  ctx.fill();
  const px = mx + world.ship.x * sx;
  const py = my + world.ship.y * sy;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(px, py - 5);
  ctx.lineTo(px + 4, py + 4);
  ctx.lineTo(px - 4, py + 4);
  ctx.closePath();
  ctx.fill();
  // Dock prompt.
  if (world.screen === SCREEN_PLAY && !world.ship.docked) {
    const body = world.bodies.find((b) => Math.hypot(world.ship.x - b.x, world.ship.y - b.y) - b.radius < 76);
    if (body) {
      ctx.fillStyle = THEME.good;
      ctx.font = FONT_MED;
      ctx.textAlign = 'center';
      ctx.fillText(`Press E to dock at ${body.name}`, VIEW.width / 2, 660);
      ctx.textAlign = 'left';
    }
  }
  if (world.ship.fuel <= 0 && !world.ship.docked) {
    ctx.fillStyle = THEME.bad;
    ctx.font = FONT_MED;
    ctx.textAlign = 'center';
    ctx.fillText('OUT OF FUEL — press R for a rescue tow (40 cr)', VIEW.width / 2, 630);
    ctx.textAlign = 'left';
  }
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(5, 7, 15, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = THEME.accent;
  ctx.font = FONT_TITLE;
  ctx.fillText('STARLIGHT', VIEW.width / 2, 250);
  ctx.fillText('PROSPECTOR', VIEW.width / 2, 340);
  ctx.fillStyle = THEME.text;
  ctx.font = FONT_BIG;
  ctx.fillText('Chart the Helios system. Bring back what it hides.', VIEW.width / 2, 400);
  ctx.fillStyle = THEME.dim;
  ctx.font = FONT_MED;
  ctx.fillText('WASD / arrows — thrust    ·    SPACE — scan    ·    E — dock & harvest', VIEW.width / 2, 450);
  ctx.fillText('Finish all three Guild contracts before the mission clock runs out.', VIEW.width / 2, 482);
  ctx.fillStyle = THEME.good;
  ctx.font = FONT_BIG;
  ctx.fillText('— Press ENTER to launch —', VIEW.width / 2, 560);
  ctx.fillStyle = THEME.dim;
  ctx.font = FONT_SMALL;
  ctx.fillText('A complete original game: one ship, six worlds, a derelict station, and a signal that answers back.', VIEW.width / 2, 610);
  ctx.textAlign = 'left';
}

function drawEndCard(ctx, world, won) {
  ctx.fillStyle = 'rgba(5, 7, 15, 0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? THEME.good : THEME.bad;
  ctx.font = FONT_TITLE;
  ctx.fillText(won ? 'MISSION COMPLETE' : 'MISSION FAILED', VIEW.width / 2, 260);
  ctx.fillStyle = THEME.text;
  ctx.font = FONT_BIG;
  ctx.fillText(
    won ? 'Every contract delivered. The Guild pays in full.' : (world.failReason ?? 'The mission is over.'),
    VIEW.width / 2, 320,
  );
  ctx.fillStyle = THEME.accent;
  ctx.font = FONT_MED;
  ctx.fillText(`Credits earned: ${world.credits} cr   ·   Discoveries: ${world.discoveries}   ·   Best: ${world.best} cr`, VIEW.width / 2, 380);
  ctx.fillStyle = THEME.good;
  ctx.font = FONT_BIG;
  ctx.fillText('— Press ENTER to fly again —', VIEW.width / 2, 460);
  ctx.textAlign = 'left';
}

/** Draw the whole game for the current world state. `time` is seconds. */
export function render(ctx, world, sky, time) {
  const cam = cameraFor(world);
  drawSky(ctx, sky, cam, time);
  drawStar(ctx, cam, time);
  drawAnomaly(ctx, cam, time);
  drawRocks(ctx, world, cam);
  for (const body of world.bodies) drawPlanet(ctx, body, cam, time);
  drawParticles(ctx, world, cam);
  drawScanRing(ctx, world, cam);
  drawShip(ctx, world, cam);
  if (world.screen === SCREEN_PLAY || world.screen === SCREEN_PAUSE) drawHud(ctx, world);
  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world);
  if (world.screen === SCREEN_COMPLETE) drawEndCard(ctx, world, true);
  if (world.screen === SCREEN_FAILED) drawEndCard(ctx, world, false);
  if (world.screen === SCREEN_PAUSE) {
    ctx.fillStyle = 'rgba(5, 7, 15, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = THEME.text;
    ctx.font = FONT_BIG;
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P to resume', VIEW.width / 2, VIEW.height / 2);
    ctx.textAlign = 'left';
  }
}
