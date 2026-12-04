// STARLIGHT PROSPECTOR — configuration.
// One place for every number that shapes the game: the world, the ship,
// the bodies worth visiting, the contracts, and the mission clock.
// Nothing here is read from the network; the whole game is deterministic
// from SEED, so the same seed always builds the same star system.
export const SEED_DEFAULT = 1;

// Logical canvas size. The page scales the canvas to the window; the game
// always draws in this space so screenshots are identical every run.
export const VIEW = { width: 1280, height: 720 };

// The star system. The camera follows the ship inside it.
export const WORLD = { width: 5200, height: 3800 };

// Fixed step for the simulation (seconds). The loop accumulates real time
// and steps the world at this rate, so play and screenshots agree.
export const STEP = 1 / 60;

// Mission length in seconds. Finish all three contracts before it ends.
export const MISSION_SECONDS = 360;

// Ship handling: thrust acceleration, top speed, drag, and fuel burn.
export const SHIP = {
  radius: 14,
  thrust: 300,
  maxSpeed: 430,
  drag: 0.45,
  fuelCapacity: 100,
  fuelBurn: 1.7, // per second while thrusting
  hullMax: 100,
  dockSpeed: 70, // must be slower than this to dock
  scanRadius: 560,
  scanCooldown: 3,
};

// A survey scan: how long the ring takes to expand, in seconds.
export const SCAN_RING_SECONDS = 1.1;

// Resources. Each has a short id, a display name, a colour for the HUD and
// the log, and the credit value of one unit when a contract pays for it.
export const RESOURCES = {
  ferrite: { name: 'Ferrite', color: '#e07840', value: 8 },
  cryo: { name: 'Cryo-ice', color: '#7fd4ff', value: 10 },
  xeno: { name: 'Xenocrystal', color: '#b78cff', value: 16 },
  magma: { name: 'Magma shard', color: '#ff5a3c', value: 14 },
  aurum: { name: 'Aurum', color: '#ffd34d', value: 18 },
  relic: { name: 'Ancient Relic', color: '#8affc1', value: 60 },
};

// Bodies of the Helios system. `yield` is how many units a body holds;
// `resource` is what a harvest takes from it. The star hurts: `heatRadius`
// drains hull, and the gas giant refuels a ship that lingers near it.
export const STAR = {
  name: 'Helios Prime',
  x: 2600, y: 1900, radius: 230,
  heatRadius: 430, heatDrain: 7, // hull per second inside the heat radius
  color: '#ffb347',
};

export const PLANETS = [
  { id: 'ferrum', name: 'Ferrum', kind: 'rocky', x: 880, y: 880, radius: 92, resource: 'ferrite', yield: 6, color: '#c96a3b', dark: '#7a3a1e', desc: 'Rust-red mining world' },
  { id: 'glacies', name: 'Glacies', kind: 'ice', x: 4320, y: 820, radius: 82, resource: 'cryo', yield: 5, color: '#9fd8ff', dark: '#4a7ea6', desc: 'Frozen ocean world' },
  { id: 'verdania', name: 'Verdania', kind: 'jungle', x: 4240, y: 3020, radius: 96, resource: 'xeno', yield: 4, color: '#7ddc8a', dark: '#2f7a44', desc: 'Overgrown crystal jungle' },
  { id: 'zephyrus', name: 'Zephyrus', kind: 'gas', x: 980, y: 3020, radius: 150, resource: null, yield: 0, color: '#f2b25c', dark: '#a86f2c', desc: 'Banded gas giant — scoop fuel here', fuelRate: 22 },
  { id: 'cinder', name: 'Cinder', kind: 'volcanic', x: 2600, y: 560, radius: 72, resource: 'magma', yield: 3, color: '#e8542f', dark: '#6e1f10', desc: 'Volcanic ember world' },
  { id: 'aurelia', name: 'Aurelia', kind: 'desert', x: 2620, y: 3300, radius: 76, resource: 'aurum', yield: 3, color: '#f2d06b', dark: '#9a7a24', desc: 'Golden dune world' },
];

// The derelict station: the only place to buy fuel and repair hull, and the
// only source of the Ancient Relic.
export const STATION = {
  id: 'meridian', name: 'SS Meridian', kind: 'station',
  x: 4700, y: 1900, radius: 60, resource: 'relic', yield: 1,
  color: '#8affc1', dark: '#2c5a40', desc: 'Derelict relay station',
  fuelPrice: 10, fuelAmount: 25, repairPrice: 20,
};

// The anomaly: scanning it once pays a bonus and writes a special log line.
export const ANOMALY = {
  name: 'The Shimmer', x: 1520, y: 1900, radius: 46,
  bonus: 50, color: '#ff8af0',
};

// Asteroid belt around the star. Count and ring are fixed; each rock's
// exact spot and shape come from the seeded random generator.
export const BELT = { count: 26, inner: 720, outer: 1080, rockResource: 'ferrite' };

// Contracts: what the Guild pays for, and what it pays. A contract
// completes the moment the cargo holds everything it asks for.
export const CONTRACTS = [
  { id: 'c1', title: 'Ferrite Haul', needs: { ferrite: 4 }, pay: 60, blurb: 'The foundry needs hull plate.' },
  { id: 'c2', title: 'Cold Chain', needs: { cryo: 3 }, pay: 70, blurb: 'Coolant for the deep-range array.' },
  { id: 'c3', title: 'First Contact Relic', needs: { relic: 1, xeno: 2 }, pay: 120, blurb: 'Bring back proof we were not first.' },
];

// Rescue: out of fuel far from help. Costs credits, tows the ship to the
// station, and refuels it halfway.
export const RESCUE = { cost: 40, refuel: 50 };

// Docking: how long one harvested unit takes, and how close the ship must be.
export const HARVEST = { secondsPerUnit: 1.2, dockDistance: 30 };

// Colours for the interface, kept in one place so the fiction stays coherent.
export const THEME = {
  bg: '#05070f',
  panel: 'rgba(8, 14, 28, 0.82)',
  panelEdge: '#2a3f5f',
  text: '#dce8f5',
  dim: '#8fa3bd',
  accent: '#ffd34d',
  good: '#8affc1',
  warn: '#ff9a3c',
  bad: '#ff5a5a',
  fuel: '#ffb347',
};
