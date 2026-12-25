// Runs the game: start screen, countdown, race, results.
import * as youtube from './platform.js';
import { bayCity } from './course.js';
import { buildTrack } from './track.js';
import { createRace, stepRace } from './race.js';
import { createRival } from './rival.js';
import { CAST } from './cast.js';
import { Batch, loadModels } from './models.js';
import { buildRoad, createCoins, createObstacles } from './road.js';
import { buildScenery } from './scenery.js';
import { createRacerView } from './racer-view.js';
import { createStage } from './stage.js';
import { createEffects } from './effects.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import { createSound } from './sound.js';

const COUNTDOWN = 3;
const LONGEST_STEP = 1 / 50;

const canvas = document.getElementById('stage');
const hud = createHud({ onRace: beginCountdown, onSwap: swapRide, onAgain: openLobby });
const sound = createSound();
const input = createInput(canvas);
const stage = createStage(canvas);
const effects = createEffects(stage.scene, stage.camera);
const track = buildTrack(bayCity);
stage.scene.add(stage.camera);

let models;
let scenery;
let hideHaze;
let race;
let me;
let views = [];
let coins;
let obstacles;
let chosen = 0;
let state = 'loading';
let paused = false;
let clock = 0;
let timer = 0;
let streak = 0;
let lastCoin = 0;
let lastFrame = 0;

async function open() {
  youtube.firstFrameReady();
  youtube.listen({ onPause: pause, onResume: resume, onSound: (on) => sound.allow(on) });
  models = await loadModels(hud.loading);
  const batch = new Batch(models.pieces);
  buildRoad(stage.scene, track, batch);
  scenery = buildScenery(stage.scene, track, { pieces: models.pieces, batch });
  hideHaze = batch.build(stage.scene);
  window.addEventListener('pointerdown', () => sound.wake());
  window.addEventListener('keydown', () => sound.wake());
  openLobby();
  if (!paused) resume();
  youtube.gameReady();
}

function pause() {
  paused = true;
  stage.renderer.setAnimationLoop(null);
  sound.sleep();
}

function resume() {
  paused = false;
  if (state === 'loading') return;
  lastFrame = performance.now();
  sound.allow(youtube.soundAllowed());
  sound.rouse();
  stage.renderer.setAnimationLoop(frame);
}

function openLobby() {
  setUpRace();
  state = 'lobby';
  hud.lobby(CAST[chosen]);
}

function swapRide(step) {
  sound.click();
  chosen = (chosen + step + CAST.length) % CAST.length;
  openLobby();
}

// The chosen racer starts last, so the player has everybody to overtake.
function setUpRace() {
  views.forEach((view) => view.remove());
  coins?.remove();
  obstacles?.remove();
  const rivals = CAST.filter((_, index) => index !== chosen);
  const seed = Math.floor(performance.now()) % 10000;
  const player = { collects: true, steer: () => (state === 'race' ? input.steer : 0) };
  race = createRace(track, [...rivals.map((rival, i) => createRival({ ...rival, seed: seed + i * 17 })), player]);
  me = race.racers.at(-1);
  views = [...rivals, CAST[chosen]].map(({ id }) => createRacerView(stage, models.racers, id));
  coins = createCoins(stage.scene, models.pieces, race.coins);
  obstacles = createObstacles(stage.scene, models.pieces, race);
}

function beginCountdown() {
  if (state !== 'lobby') return;
  sound.wake();
  sound.click();
  state = 'countdown';
  timer = COUNTDOWN + 0.4;
  hud.start(race.racers);
  stage.chase(me, 1, true);
}

function frame(now) {
  const dt = Math.min((now - lastFrame) / 1000, 0.1);
  lastFrame = now;
  clock += dt;
  advance(dt);
  stage.watchPace(dt);
  stage.render();
}

function advance(dt) {
  if (state === 'countdown') countDown(dt);
  for (let left = dt; left > 0; left -= LONGEST_STEP) {
    stepRace(race, Math.min(left, LONGEST_STEP));
    race.events.forEach(react);
  }
  race.racers.forEach((racer, i) => views[i].update(racer, track, { clock, dt }));
  leaveTrails();
  coins.update(clock);
  obstacles.update(dt);
  scenery.update(clock);
  effects.update(dt, me.boost > 0 && state === 'race');
  sound.update({ speed: me.speed, airborne: me.mode === 'air' });
  moveCamera(dt);
  hideHaze(stage.camera);
  if (state === 'race') hud.race(race, me);
  if (me.steer !== 0) hud.hideHint();
}

function countDown(dt) {
  const before = Math.ceil(timer);
  timer -= dt;
  const now = Math.ceil(timer);
  if (now === before || now > COUNTDOWN) return;
  hud.callout(now > 0 ? now : 'Go!');
  sound.count(now === 0);
  if (now > 0) return;
  state = 'race';
  race.started = true;
  sound.music(true);
  sound.cheer();
}

function moveCamera(dt) {
  if (state === 'lobby') stage.orbit(me.position, { turn: Math.PI + Math.sin(clock * 0.35) * 0.55, reach: 6.8, height: 2.5, portrait: true });
  else if (state === 'results') stage.orbit({ ...me.position, y: me.position.y - 1.1 }, { turn: clock * 0.4, reach: 9.5, height: 4.6 });
  else stage.chase(me, dt);
}

const REACTIONS = {
  takeoff: ({ racer }) => { if (racer === me) sound.open(); },
  boost: ({ racer }) => { if (racer === me) sound.boost(); },
  scrape: ({ racer }) => { effects.sparks(racer.position); if (racer === me) stage.shake(0.35); },
  coin({ coin }) {
    streak = clock - lastCoin < 0.9 ? streak + 1 : 0;
    lastCoin = clock;
    effects.coin(coin);
    sound.coin(streak);
  },
  land({ racer, airTime, shortcut }) {
    views[racer.index].squash(airTime);
    effects.dust(racer.position, track.zoneAt(racer.s).kind, 8);
    if (racer !== me) return;
    sound.land();
    stage.shake(Math.min(airTime, 1) * 0.6);
    if (shortcut) hud.callout('Shortcut!');
    else if (airTime > 1.4) hud.callout('Big air!');
  },
  bump({ racer, victim }) { if (state === 'race' && (racer === me || victim === me)) { sound.bump(); stage.shake(0.3); } },
  knock({ racer, victim }) {
    effects.sparks(victim.position);
    if (state !== 'race' || (racer !== me && victim !== me)) return;
    sound.knock();
    stage.shake(0.8);
    if (racer === me) hud.callout('Bonk!');
  },
  smash({ racer, obstacle, slowed }) {
    obstacles.strike(obstacle, racer);
    if (obstacle.kind === 'hay') effects.straw(racer.position);
    if (racer !== me) return;
    if (slowed) sound.land();
    else sound.bump();
    stage.shake(slowed ? 0.7 : 0.25);
  },
  lost({ racer }) { effects.puff(racer.position); if (racer === me) { sound.lost(); hud.callout('Oops!'); } },
  back: ({ racer }) => effects.puff(racer.position),
  finish({ racer }) {
    views[racer.index].cheer();
    if (racer === me) celebrate();
  },
};

function react(event) {
  REACTIONS[event.type](event);
}

function celebrate() {
  state = 'results';
  hud.results(me);
  sound.music(false);
  sound.fanfare(me.place === 1);
  sound.cheer();
}

function leaveTrails() {
  for (const { mode, speed, position, s, boost } of race.racers) {
    if (mode === 'road' && speed > 20 && Math.random() < (boost > 0 ? 0.6 : 0.14)) effects.dust(position, track.zoneAt(s).kind);
  }
  if (CAST[chosen].id === 'josie' && me.speed > 5 && Math.random() < 0.25) effects.bubble({ ...me.position, y: me.position.y + 1.5 });
  if (state === 'results' && Math.random() < 0.25) effects.confetti({ ...me.position, y: me.position.y + 1 });
}


open().catch((error) => {
  youtube.logError();
  throw error;
});
