// STARLIGHT PROSPECTOR — the world simulation.
// One step moves the ship, burns fuel, answers scans, docks and harvests,
// settles contracts and watches the mission clock. Everything is pure
// arithmetic on the state: the same inputs always give the same world.
// Screens: title, play, pause, complete, failed.
import {
  ANOMALY, BELT, CONTRACTS, HARVEST, MISSION_SECONDS, PLANETS,
  RESCUE, RESOURCES, SCAN_RING_SECONDS, SHIP, STAR, STATION, STEP, WORLD,
} from './config.js';
import { hashString, mulberry32, range } from './random.js';

// Event flags a step can raise. The main loop turns them into sounds.
export const EVENT_NONE = 0;
export const EVENT_THRUST = 1;
export const EVENT_SCAN = 2;
export const EVENT_DISCOVER = 4;
export const EVENT_DOCK = 8;
export const EVENT_HARVEST = 16;
export const EVENT_CONTRACT = 32;
export const EVENT_WIN = 64;
export const EVENT_LOSE = 128;
export const EVENT_HIT = 256;
export const EVENT_REFUEL = 512;
export const EVENT_RESCUE = 1024;

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_COMPLETE = 'complete';
export const SCREEN_FAILED = 'failed';

/** Distance between two points. */
function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Build the bodies of one fresh system from the seed. */
function buildBodies(seed) {
  const rng = mulberry32(seed);
  const bodies = [];
  for (const def of PLANETS) {
    bodies.push({
      ...def, remaining: def.yield, scanned: false,
      craters: Array.from({ length: 7 }, () => ({
        x: range(rng, -0.55, 0.55), y: range(rng, -0.55, 0.55), r: range(rng, 0.08, 0.2),
      })),
    });
  }
  bodies.push({
    ...STATION, remaining: STATION.yield, scanned: false,
    craters: [],
  });
  const rocks = [];
  for (let i = 0; i < BELT.count; i += 1) {
    const angle = (i / BELT.count) * Math.PI * 2 + range(rng, -0.08, 0.08);
    const radius = range(rng, BELT.inner, BELT.outer);
    const rockRng = mulberry32(hashString(`rock-${i}`));
    rocks.push({
      x: STAR.x + Math.cos(angle) * radius,
      y: STAR.y + Math.sin(angle) * radius,
      r: range(rockRng, 16, 34),
      angle: range(rockRng, 0, Math.PI * 2),
      spin: range(rockRng, -0.3, 0.3),
      remaining: 1,
      scanned: false,
      points: Array.from({ length: 8 }, (_, k) => {
        const a = (k / 8) * Math.PI * 2;
        return { x: Math.cos(a) * range(rockRng, 0.7, 1.15), y: Math.sin(a) * range(rockRng, 0.7, 1.15) };
      }),
    });
  }
  return { bodies, rocks };
}

/** A brand-new world for the given seed. */
export function createWorld(seed = 1) {
  const { bodies, rocks } = buildBodies(seed);
  return {
    seed,
    screen: SCREEN_TITLE,
    elapsed: 0,
    timeLeft: MISSION_SECONDS,
    ship: {
      x: STATION.x - 190, y: STATION.y + 120, vx: 0, vy: 0, angle: -Math.PI / 2,
      fuel: SHIP.fuelCapacity, hull: SHIP.hullMax, docked: null, scanTimer: 0,
      hitTimer: 0, harvestTimer: 0, thrusting: false,
    },
    bodies,
    rocks,
    cargo: {},
    credits: 0,
    contracts: CONTRACTS.map((c) => ({ ...c, needs: { ...c.needs }, done: false })),
    log: [],
    particles: [],
    scanRing: null,
    anomalyFound: false,
    discoveries: 0,
    best: 0,
  };
}

/** Reset a world in place, keeping the seed. Used after a win or a loss. */
export function resetWorld(world) {
  const fresh = createWorld(world.seed);
  fresh.best = world.best;
  Object.assign(world, fresh);
}

function addLog(world, text, kind = 'info') {
  world.log.push({ t: world.elapsed, text, kind });
  if (world.log.length > 7) world.log.shift();
}

function addParticles(world, x, y, count, color, speed, life) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.4 + Math.random() * 0.8);
    world.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: life * (0.6 + Math.random() * 0.6), maxLife: life, color,
      size: 1.5 + Math.random() * 2.5,
    });
  }
  if (world.particles.length > 400) world.particles.splice(0, world.particles.length - 400);
}

function cargoCount(world, resource) {
  return world.cargo[resource] ?? 0;
}

function contractReady(world, contract) {
  return Object.entries(contract.needs).every(([res, n]) => cargoCount(world, res) >= n);
}

function checkContracts(world) {
  let events = EVENT_NONE;
  for (const contract of world.contracts) {
    if (contract.done || !contractReady(world, contract)) continue;
    contract.done = true;
    for (const [res, n] of Object.entries(contract.needs)) world.cargo[res] -= n;
    world.credits += contract.pay;
    world.best = Math.max(world.best, world.credits);
    addLog(world, `Contract complete: ${contract.title}  +${contract.pay} cr`, 'good');
    events |= EVENT_CONTRACT;
  }
  if (world.contracts.every((c) => c.done)) {
    world.screen = SCREEN_COMPLETE;
    addLog(world, 'All contracts complete — the Guild salutes you.', 'good');
    events |= EVENT_WIN;
  }
  return events;
}

function fail(world, text) {
  world.screen = SCREEN_FAILED;
  world.failReason = text;
  addLog(world, text, 'bad');
  return EVENT_LOSE;
}

/** The nearest body the ship can dock with, or null. */
export function nearestDockable(world) {
  const ship = world.ship;
  let bestBody = null;
  let bestD = Infinity;
  for (const body of world.bodies) {
    const d = dist(ship.x, ship.y, body.x, body.y) - body.radius;
    if (d < HARVEST.dockDistance + SHIP.radius && d < bestD) {
      bestD = d;
      bestBody = body;
    }
  }
  return bestBody;
}

/**
 * Advance the world by `dt` seconds. `controls` answers thrustVector(),
 * isHeld(action), wasPressed(action) and mouseClicked(), so the real keyboard
 * and the screenshot autopilot drive the same code. Returns event flags.
 */
export function stepWorld(world, dt, controls) {
  let events = EVENT_NONE;
  const ship = world.ship;

  if (world.screen === SCREEN_TITLE) {
    if (controls.wasPressed('start') || controls.mouseClicked()) {
      world.screen = SCREEN_PLAY;
      addLog(world, 'Launched from the Meridian relay. Good hunting, Prospector.', 'info');
    }
    return events;
  }
  if (world.screen === SCREEN_PAUSE) {
    if (controls.wasPressed('pause') || controls.wasPressed('start')) world.screen = SCREEN_PLAY;
    return events;
  }
  if (world.screen === SCREEN_COMPLETE || world.screen === SCREEN_FAILED) {
    if (controls.wasPressed('rescue') || controls.wasPressed('start')) resetWorld(world);
    return events;
  }

  // Pause.
  if (controls.wasPressed('pause')) {
    world.screen = SCREEN_PAUSE;
    return events;
  }

  world.elapsed += dt;
  world.timeLeft -= dt;
  if (world.timeLeft <= 0) {
    world.timeLeft = 0;
    if (!world.contracts.every((c) => c.done)) return fail(world, 'Mission clock expired — the Guild moved on.');
  }

  ship.scanTimer = Math.max(0, ship.scanTimer - dt);
  ship.hitTimer = Math.max(0, ship.hitTimer - dt);

  // Docked: the ship rides the body. Harvesting, scooping and station
  // services happen here; thrust is ignored until undock.
  if (ship.docked) {
    const body = world.bodies.find((b) => b.id === ship.docked);
    if (body) {
      ship.x = body.x + (body.radius + SHIP.radius + 6) * Math.cos(ship.angle);
      ship.y = body.y + (body.radius + SHIP.radius + 6) * Math.sin(ship.angle);
      ship.vx = 0;
      ship.vy = 0;
      if (body.kind === 'gas') {
        const gained = body.fuelRate * dt;
        if (ship.fuel < SHIP.fuelCapacity) {
          ship.fuel = Math.min(SHIP.fuelCapacity, ship.fuel + gained);
          events |= EVENT_REFUEL;
          if (Math.random() < dt * 6) addParticles(world, ship.x, ship.y, 1, '#f2b25c', 40, 0.5);
        }
      } else if (body.kind === 'station') {
        if (ship.hull < SHIP.hullMax) ship.hull = Math.min(SHIP.hullMax, ship.hull + 5 * dt);
        if (controls.wasPressed('buy') && ship.fuel < SHIP.fuelCapacity && world.credits >= STATION.fuelPrice) {
          world.credits -= STATION.fuelPrice;
          ship.fuel = Math.min(SHIP.fuelCapacity, ship.fuel + STATION.fuelAmount);
          addLog(world, `Bought ${STATION.fuelAmount} fuel at Meridian  -${STATION.fuelPrice} cr`, 'info');
          events |= EVENT_REFUEL;
        }
      }
      if (body.resource && body.remaining > 0) {
        ship.harvestTimer += dt;
        if (ship.harvestTimer >= HARVEST.secondsPerUnit) {
          ship.harvestTimer = 0;
          body.remaining -= 1;
          world.cargo[body.resource] = cargoCount(world, body.resource) + 1;
          addParticles(world, ship.x, ship.y, 6, RESOURCES[body.resource].color, 70, 0.6);
          addLog(world, `Harvested 1 ${RESOURCES[body.resource].name} from ${body.name} (${body.remaining} left)`, 'info');
          events |= EVENT_HARVEST;
          events |= checkContracts(world);
          if (world.screen !== SCREEN_PLAY) return events;
        }
      }
    }
    if (controls.wasPressed('dock')) {
      addLog(world, `Undocked from ${body ? body.name : 'the body'}.`, 'info');
      ship.docked = null;
      ship.harvestTimer = 0;
      events |= EVENT_DOCK;
    }
    updateParticles(world, dt);
    return events;
  }

  // Thrust: Newtonian, with drag and a fuel bill.
  const thrust = controls.thrustVector();
  const thrusting = (thrust.x !== 0 || thrust.y !== 0) && ship.fuel > 0;
  ship.thrusting = thrusting;
  if (thrusting) {
    ship.vx += thrust.x * SHIP.thrust * dt;
    ship.vy += thrust.y * SHIP.thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
    events |= EVENT_THRUST;
    const back = Math.atan2(thrust.y, thrust.x) + Math.PI;
    addParticles(world,
      ship.x + Math.cos(back) * SHIP.radius, ship.y + Math.sin(back) * SHIP.radius,
      2, '#ffb347', 60, 0.35);
  }
  const dragFactor = Math.exp(-SHIP.drag * dt);
  ship.vx *= dragFactor;
  ship.vy *= dragFactor;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.width - SHIP.radius) { ship.x = WORLD.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.height - SHIP.radius) { ship.y = WORLD.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.5; }
  if (speed > 20) {
    const target = Math.atan2(ship.vy, ship.vx);
    let diff = target - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ship.angle += diff * Math.min(1, dt * 8);
  }

  // The star's corona burns the hull.
  const starD = dist(ship.x, ship.y, STAR.x, STAR.y);
  if (starD < STAR.heatRadius) {
    ship.hull -= STAR.heatDrain * dt;
    if (Math.random() < dt * 4) addParticles(world, ship.x, ship.y, 1, '#ff5a3c', 50, 0.4);
    if (ship.hull <= 0) {
      ship.hull = 0;
      return fail(world, 'Hull breached in the corona of Helios Prime.');
    }
  }

  // Asteroid bumps: a shove, a dent, and a short grace period.
  if (ship.hitTimer <= 0) {
    for (const rock of world.rocks) {
      const d = dist(ship.x, ship.y, rock.x, rock.y);
      if (d < rock.r + SHIP.radius) {
        const nx = (ship.x - rock.x) / (d || 1);
        const ny = (ship.y - rock.y) / (d || 1);
        ship.x = rock.x + nx * (rock.r + SHIP.radius + 1);
        ship.y = rock.y + ny * (rock.r + SHIP.radius + 1);
        const into = ship.vx * nx + ship.vy * ny;
        if (into < 0) {
          ship.vx -= 2 * into * nx;
          ship.vy -= 2 * into * ny;
        }
        ship.hull = Math.max(0, ship.hull - 6);
        ship.hitTimer = 0.6;
        addParticles(world, ship.x, ship.y, 8, '#c9c9c9', 90, 0.5);
        addLog(world, 'Hull scrape on an asteroid  -6 hull', 'warn');
        events |= EVENT_HIT;
        if (ship.hull <= 0) return fail(world, 'Hull breached on the belt rocks.');
        break;
      }
    }
  }

  // Scan: a pulse that names what is near.
  if ((controls.wasPressed('scan') || controls.mouseClicked()) && ship.scanTimer <= 0) {
    ship.scanTimer = SHIP.scanCooldown;
    world.scanRing = { x: ship.x, y: ship.y, t: 0 };
    events |= EVENT_SCAN;
    let found = 0;
    for (const body of world.bodies) {
      if (body.scanned) continue;
      if (dist(ship.x, ship.y, body.x, body.y) < SHIP.scanRadius + body.radius) {
        body.scanned = true;
        found += 1;
        world.discoveries += 1;
        const what = body.resource
          ? `${RESOURCES[body.resource].name} detected`
          : body.kind === 'gas' ? 'Fuel scoop detected' : 'Station services detected';
        addLog(world, `Scanned ${body.name}: ${what}`, 'good');
        events |= EVENT_DISCOVER;
      }
    }
    for (const rock of world.rocks) {
      if (!rock.scanned && dist(ship.x, ship.y, rock.x, rock.y) < SHIP.scanRadius + rock.r) {
        rock.scanned = true;
        found += 1;
      }
    }
    if (!world.anomalyFound && dist(ship.x, ship.y, ANOMALY.x, ANOMALY.y) < SHIP.scanRadius + ANOMALY.radius) {
      world.anomalyFound = true;
      world.credits += ANOMALY.bonus;
      world.best = Math.max(world.best, world.credits);
      addLog(world, `Scanned ${ANOMALY.name}: a signal that answers back  +${ANOMALY.bonus} cr`, 'good');
      events |= EVENT_DISCOVER;
      found += 1;
    }
    if (found === 0) addLog(world, 'Scan complete — nothing new in range.', 'info');
  }

  // Dock.
  if (controls.wasPressed('dock')) {
    const body = nearestDockable(world);
    if (body && speed < SHIP.dockSpeed) {
      ship.docked = body.id;
      ship.harvestTimer = 0;
      ship.angle = Math.atan2(ship.y - body.y, ship.x - body.x);
      addLog(world, `Docked at ${body.name}.`, 'info');
      events |= EVENT_DOCK;
    } else if (body) {
      addLog(world, 'Too fast to dock — ease off the thrust.', 'warn');
    }
  }

  // Out of fuel: a rescue tow, if the Guild can be paid.
  if (ship.fuel <= 0 && controls.wasPressed('rescue')) {
    if (world.credits >= RESCUE.cost) {
      world.credits -= RESCUE.cost;
      ship.fuel = RESCUE.refuel;
      ship.x = STATION.x - 190;
      ship.y = STATION.y + 120;
      ship.vx = 0;
      ship.vy = 0;
      addLog(world, `Rescue tug towed you to Meridian  -${RESCUE.cost} cr`, 'warn');
      events |= EVENT_RESCUE;
    } else {
      addLog(world, 'Out of fuel and short on credits for a rescue.', 'bad');
    }
  }

  updateParticles(world, dt);
  if (world.scanRing) {
    world.scanRing.t += dt / SCAN_RING_SECONDS;
    if (world.scanRing.t >= 1) world.scanRing = null;
  }
  return events;
}

function updateParticles(world, dt) {
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      world.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.98;
    p.vy *= 0.98;
  }
  for (const rock of world.rocks) rock.angle += rock.spin * dt;
}

/** Seconds of mission time as M:SS. */
export function clockText(world) {
  const s = Math.max(0, Math.ceil(world.timeLeft));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Cargo as a short "2 Ferrite · 1 Cryo-ice" line, or "empty". */
export function cargoText(world) {
  const parts = Object.entries(world.cargo)
    .filter(([, n]) => n > 0)
    .map(([res, n]) => `${n} ${RESOURCES[res].name}`);
  return parts.length > 0 ? parts.join(' · ') : 'empty';
}
