// STARLIGHT PROSPECTOR — the main loop.
// Wires input, world, rendering and sound together. Two modes:
//  - Play: requestAnimationFrame with a fixed-step accumulator, so the
//    simulation runs at the same rate on any display.
//  - Shot (?shot=start|cruise|harvest|complete): stage one frame with the
//    autopilot and draw it once, for the screenshots. The page then sets
//    window.__shotReady so the screenshot tool knows the frame is done.
import { SEED_DEFAULT, STEP, VIEW } from './config.js';
import { createInput } from './input.js';
import {
  EVENT_CONTRACT, EVENT_DISCOVER, EVENT_DOCK, EVENT_HARVEST, EVENT_HIT,
  EVENT_LOSE, EVENT_REFUEL, EVENT_RESCUE, EVENT_SCAN, EVENT_WIN,
  SCREEN_COMPLETE, SCREEN_FAILED, SCREEN_PLAY, createWorld, stepWorld,
} from './world.js';
import { buildSky, render } from './render.js';
import {
  playContract, playDiscover, playDock, playHarvest, playHit, playLose,
  playRefuel, playScan, playWin, setMuted, setThrusting, unlockAudio,
} from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? SEED_DEFAULT) || SEED_DEFAULT;
const shotName = params.get('shot');

function playEvents(events) {
  if (events & EVENT_SCAN) playScan();
  if (events & EVENT_DISCOVER) playDiscover();
  if (events & EVENT_DOCK) playDock();
  if (events & EVENT_HARVEST) playHarvest();
  if (events & EVENT_CONTRACT) playContract();
  if (events & EVENT_HIT) playHit();
  if (events & EVENT_REFUEL) playRefuel();
  if (events & EVENT_RESCUE) playRefuel();
  if (events & EVENT_WIN) playWin();
  if (events & EVENT_LOSE) playLose();
}

function announce(world) {
  const last = world.log[world.log.length - 1];
  statusLine.textContent = last ? `${world.screen}: ${last.text}` : world.screen;
}

if (shotName) {
  // Screenshot mode: one staged frame, then stop.
  const staged = stageShot(shotName, seed);
  const sky = buildSky(seed);
  render(ctx, staged.world, sky, staged.world.elapsed);
  announce(staged.world);
  document.title = `Starlight Prospector — ${shotName}`;
  window.__shotReady = true;
} else {
  const world = createWorld(seed);
  const sky = buildSky(seed);
  const input = createInput(canvas);
  let muted = false;
  let last = performance.now();
  let accumulator = 0;
  let announcedScreen = world.screen;

  function frame(now) {
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    let steps = 0;
    while (accumulator >= STEP && steps < 8) {
      const events = stepWorld(world, STEP, input);
      playEvents(events);
      setThrusting(world.ship.thrusting && world.screen === SCREEN_PLAY);
      accumulator -= STEP;
      steps += 1;
    }
    if (steps === 8) accumulator = 0;
    if (input.wasPressed('mute')) {
      muted = !muted;
      setMuted(muted);
    }
    if (input.mouseClicked() || input.wasPressed('start')) unlockAudio();
    if (world.screen !== announcedScreen || (world.log.length > 0 && world.screen === SCREEN_PLAY)) {
      announce(world);
      announcedScreen = world.screen;
    }
    render(ctx, world, sky, world.elapsed);
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
