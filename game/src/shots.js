// STARLIGHT PROSPECTOR — screenshot scenes.
// Each scene plays the real rules forward from a fresh world, steered by a
// simple autopilot, so a screenshot is what a short game really looks like
// and the same seed always gives the same frame. The autopilot flies like
// a careful player: toward the nearest body the contracts still need,
// scanning on the way, docking to harvest, and scooping fuel at Zephyrus
// when the tank runs low.
import { ANOMALY, RESCUE, SHIP, STATION, STEP } from './config.js';
import { createWorld, nearestDockable, SCREEN_COMPLETE, SCREEN_FAILED, SCREEN_PLAY, stepWorld } from './world.js';

const SAMPLE = STEP;

/** What the autopilot still needs from each body, in cargo terms. */
function neededResource(world) {
  const want = {};
  for (const contract of world.contracts) {
    if (contract.done) continue;
    for (const [res, n] of Object.entries(contract.needs)) {
      const have = world.cargo[res] ?? 0;
      if (have < n) want[res] = Math.max(want[res] ?? 0, n - have);
    }
  }
  return want;
}

/** The body the autopilot should head for next, or null. */
function pickTarget(world) {
  const ship = world.ship;
  const want = neededResource(world);
  const resourceIds = Object.keys(want);
  if (resourceIds.length === 0) return null;
  // Fuel first when the tank is low: Zephyrus, or Meridian if closer.
  if (ship.fuel < 30) {
    const gas = world.bodies.find((b) => b.kind === 'gas');
    const station = world.bodies.find((b) => b.kind === 'station');
    const dGas = Math.hypot(ship.x - gas.x, ship.y - gas.y);
    const dStation = Math.hypot(ship.x - station.x, ship.y - station.y);
    return dGas < dStation ? gas : station;
  }
  let best = null;
  let bestScore = Infinity;
  for (const body of world.bodies) {
    if (!body.resource || !resourceIds.includes(body.resource) || body.remaining <= 0) continue;
    const d = Math.hypot(ship.x - body.x, ship.y - body.y);
    const score = d - (body.scanned ? 0 : 400); // prefer unscanned worlds: the log grows
    if (score < bestScore) {
      bestScore = score;
      best = body;
    }
  }
  return best;
}

/**
 * One autopilot decision for this frame. Returns a controls object shaped
 * like the keyboard input: thrustVector(), isHeld(), wasPressed(),
 * mouseClicked(). The pilot presses each action for exactly one step.
 */
function pilotControls(world) {
  const ship = world.ship;
  const actions = new Set();
  let tx = 0;
  let ty = 0;

  if (ship.docked) {
    const body = world.bodies.find((b) => b.id === ship.docked);
    if (body) {
      if (body.kind === 'station' && ship.fuel < SHIP.fuelCapacity - 5 && world.credits >= STATION.fuelPrice) {
        actions.add('buy');
      }
      const doneHere = !body.resource || body.remaining <= 0
        || (body.kind === 'gas' && ship.fuel >= SHIP.fuelCapacity - 1)
        || (body.kind === 'station' && body.remaining <= 0 && ship.fuel >= SHIP.fuelCapacity - 1);
      if (doneHere) actions.add('dock'); // undock
    }
    return {
      thrustVector: () => ({ x: 0, y: 0 }),
      isHeld: () => false,
      wasPressed: (a) => actions.has(a),
      mouseClicked: () => false,
    };
  }

  const target = pickTarget(world);
  if (!target) return {
    thrustVector: () => ({ x: 0, y: 0 }),
    isHeld: () => false,
    wasPressed: () => false,
    mouseClicked: () => false,
  };

  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const distance = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  // Desired speed: fast far away, gentle near the body.
  const wantSpeed = Math.min(SHIP.maxSpeed * 0.85, 60 + distance * 0.45);
  const wantVx = distance > 1 ? (dx / distance) * wantSpeed : 0;
  const wantVy = distance > 1 ? (dy / distance) * wantSpeed : 0;
  const ax = wantVx - ship.vx;
  const ay = wantVy - ship.vy;
  const aLen = Math.hypot(ax, ay);
  if (aLen > 30) {
    tx = ax / aLen;
    ty = ay / aLen;
  }
  // Scan when a body is in range and the cooldown is ready.
  if (ship.scanTimer <= 0 && distance < SHIP.scanRadius + target.radius + 120) actions.add('scan');
  // Dock when close and slow.
  if (distance < target.radius + 46 && speed < SHIP.dockSpeed - 8) actions.add('dock');
  // Rescue if stranded.
  if (ship.fuel <= 0 && world.credits >= RESCUE.cost) actions.add('rescue');

  return {
    thrustVector: () => ({ x: tx, y: ty }),
    isHeld: () => false,
    wasPressed: (a) => actions.has(a),
    mouseClicked: () => false,
  };
}

/** Step the world once under the autopilot. */
function pilotStep(world) {
  return stepWorld(world, SAMPLE, pilotControls(world));
}

/**
 * Stage the named scene on a fresh world and return the screen to draw.
 * start: the title card. cruise: 24 seconds of real play, mid-flight.
 * harvest: play until the first unit is harvested. complete: play until
 * every contract is done (or the mission ends), showing the end card.
 */
export function stageShot(name, seed = 1) {
  const world = createWorld(seed);
  if (name === 'start') {
    // A few seconds of starfield drift behind the title card.
    for (let i = 0; i < 3 / SAMPLE; i += 1) {
      world.elapsed += SAMPLE;
      for (const rock of world.rocks) rock.angle += rock.spin * SAMPLE;
    }
    return { world, screen: 'title' };
  }
  // Launch the game first.
  stepWorld(world, SAMPLE, {
    thrustVector: () => ({ x: 0, y: 0 }),
    isHeld: () => false,
    wasPressed: (a) => a === 'start',
    mouseClicked: () => false,
  });
  if (name === 'cruise') {
    for (let i = 0; i < 24 / SAMPLE; i += 1) {
      if (world.screen !== SCREEN_PLAY) break;
      pilotStep(world);
    }
    return { world, screen: 'play' };
  }
  if (name === 'harvest') {
    for (let i = 0; i < 240 / SAMPLE; i += 1) {
      if (world.screen !== SCREEN_PLAY) break;
      const before = Object.values(world.cargo).reduce((s, n) => s + n, 0);
      pilotStep(world);
      const after = Object.values(world.cargo).reduce((s, n) => s + n, 0);
      if (after > before) break;
    }
    return { world, screen: 'play' };
  }
  // complete: play the whole mission out.
  for (let i = 0; i < 600 / SAMPLE; i += 1) {
    if (world.screen === SCREEN_COMPLETE || world.screen === SCREEN_FAILED) break;
    pilotStep(world);
  }
  return { world, screen: world.screen === SCREEN_COMPLETE ? 'complete' : 'failed' };
}
