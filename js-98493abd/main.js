// Runs the game: start screen, countdown, race, results, and the way from one to the next.
import * as youtube from './platform.js';
import * as rules from './progress.js';
import { CAST } from './cast.js';
import { COURSES } from './courses.js';
import { createLibrary } from './models.js';
import { buildWorld } from './world.js';
import { createContest } from './contest.js';
import { createStage } from './stage.js';
import { createEffects } from './effects.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import { createMenu } from './menu.js';
import { createSound } from './sound.js';

const COUNTDOWN = 3;
const RACES_PER_AD = 2;
const DOUBLE_REWARD = 'double-race-coins';

const canvas = document.getElementById('stage');
const sound = createSound();
const hud = createHud();
const menu = createMenu({ go, swapRide, swapCourse, cup: beginCup, daily: beginDaily, next: leaveResults, double: doubleCoins });
const input = createInput(canvas);
const stage = createStage(canvas);
const effects = createEffects(stage.scene, stage.camera);
const library = createLibrary();
const show = { stage, effects, sound, hud };

let progress;
let world = null;
let contest = null;
let ride;
let course = COURSES[0];
// What the current race counts for: { kind: 'race' | 'cup' | 'daily', cup?, day? }
let event = { kind: 'race' };
let state = 'loading';
let paused = false;
let clock = 0;
let timer = 0;
let lastFrame = 0;
let won = 0;
let racesSinceAd = 0;

async function open() {
  youtube.firstFrameReady();
  youtube.listen({ onPause: pause, onResume: resume, onSound: (on) => sound.allow(on) });
  const [text, racers] = await Promise.all([youtube.loadText(), library.racers((share) => menu.loading(share * 0.6))]);
  progress = rules.readSave(text);
  show.racerModels = racers;
  ride = CAST.find(({ id }) => id === progress.ride);
  window.addEventListener('pointerdown', () => sound.wake());
  window.addEventListener('keydown', () => sound.wake());
  await visit(course);
  openLobby();
  if (!paused) resume();
  youtube.gameReady();
}

function pause() {
  paused = true;
  stage.renderer.setAnimationLoop(null);
  sound.sleep();
  if (progress) save();
}

function resume() {
  paused = false;
  if (!contest) return;
  lastFrame = performance.now();
  sound.allow(youtube.soundAllowed());
  sound.rouse();
  stage.renderer.setAnimationLoop(frame);
}

const save = () => youtube.saveText(JSON.stringify(progress));

// --- start screen ---------------------------------------------------------------------------------------------------

// Replaces the world on screen. Building one takes a moment, so the loading screen covers it.
// If the download fails, the game stays in the world it already has and this returns false.
async function visit(next) {
  if (world?.course === next) return true;
  state = 'loading';
  menu.loading(0.6);
  menu.show('loading');
  const pieces = await fetchPieces(next);
  if (!pieces) return false;
  await new Promise((painted) => { setTimeout(painted, 30); });
  contest?.remove();
  world?.remove();
  world = buildWorld(stage, next, pieces);
  course = next;
  return true;
}

async function fetchPieces(next) {
  try {
    return await library.pieces(next.world, (share) => menu.loading(0.6 + share * 0.3));
  } catch (error) {
    if (!world) throw error;
    youtube.logError();
    return null;
  }
}

function openLobby() {
  event = { kind: 'race' };
  lineUp({ seed: Math.floor(performance.now()) % 10000 });
  state = 'lobby';
  menu.show('lobby');
  menu.lobby(lobbyView());
}

function lineUp({ racer = ride, seed }) {
  contest?.remove();
  contest = createContest(show, world, { ride: racer, seed, steer: () => input.steer, onFinish: celebrate });
}

function lobbyView() {
  const day = rules.today();
  const dailyDone = rules.dailyIsDone(progress, day);
  const cupOpen = rules.cupIsOpen(progress);
  return {
    coins: progress.coins, racer: ride, course, best: progress.best[course.id],
    action: mainAction(),
    cup: { label: 'Cup', note: cupOpen ? `${COURSES.length} races` : 'Open every course', enabled: cupOpen },
    daily: { label: 'Daily Dash', note: dailyDone ? 'Back tomorrow' : `Win ${rules.dailyPrize(1)} coins`, enabled: !dailyDone },
  };
}

function mainAction() {
  if (!rules.owns(progress, ride)) return { label: 'Unlock', price: ride.price, enabled: rules.canBuy(progress, ride) };
  if (!rules.isOpen(progress, course)) return { label: 'Locked', note: `Finish in the top 3 in ${COURSES[COURSES.indexOf(course) - 1].name}`, enabled: false };
  return { label: 'Race' };
}

const neighbour = (list, item, step) => list[(list.indexOf(item) + step + list.length) % list.length];

function swapRide(step) {
  sound.click();
  ride = neighbour(CAST, ride, step);
  if (rules.owns(progress, ride)) progress = { ...progress, ride: ride.id };
  openLobby();
}

async function swapCourse(step) {
  if (state !== 'lobby') return;
  sound.click();
  await visit(neighbour(COURSES, course, step));
  openLobby();
}

function go() {
  if (state !== 'lobby') return;
  if (rules.owns(progress, ride)) {
    beginCountdown();
    return;
  }
  progress = rules.buy(progress, ride);
  save();
  sound.fanfare(true);
  effects.confetti({ ...contest.me.position, y: contest.me.position.y + 1 });
  menu.lobby(lobbyView());
}

async function beginCup() {
  if (state !== 'lobby') return;
  ride = CAST.find(({ id }) => id === progress.ride);
  await openCupRace(rules.startCup());
}

async function openCupRace(cup) {
  if (!await visit(COURSES[cup.stage])) return openLobby();
  event = { kind: 'cup', cup };
  lineUp({ seed: Math.floor(performance.now()) % 10000 });
  return beginCountdown();
}

async function beginDaily() {
  if (state !== 'lobby') return undefined;
  const day = rules.today();
  const { course: where, racer, seed } = rules.dailyRace(day);
  if (!await visit(where)) return openLobby();
  event = { kind: 'daily', day };
  lineUp({ racer, seed });
  return beginCountdown();
}

// --- race -----------------------------------------------------------------------------------------------------------

function beginCountdown() {
  sound.wake();
  sound.click();
  state = 'countdown';
  timer = COUNTDOWN + 0.4;
  menu.show('hud');
  hud.start(contest.race.racers);
  stage.chase(contest.me, 1, true);
}

function frame(now) {
  // The first frame can be stamped slightly before the clock was started.
  const dt = Math.min(Math.max(now - lastFrame, 0) / 1000, 0.1);
  lastFrame = now;
  advance(dt);
  stage.watchPace(dt);
  stage.render();
}

function advance(dt) {
  if (state === 'loading') return;
  clock += dt;
  if (state === 'countdown') countDown(dt);
  contest.update({ clock, dt });
  moveCamera(dt);
  world.update(clock);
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
  contest.race.started = true;
  sound.music(true);
  sound.cheer();
}

function moveCamera(dt) {
  const { me } = contest;
  if (state === 'lobby') stage.orbit(me.position, { turn: Math.PI + Math.sin(clock * 0.35) * 0.55, reach: 6.8, height: 2.5, portrait: true });
  else if (state === 'results' || state === 'leaving') stage.orbit({ ...me.position, y: me.position.y - 1.1 }, { turn: clock * 0.4, reach: 9.5, height: 4.6 });
  else stage.chase(me, dt);
}

// --- results --------------------------------------------------------------------------------------------------------

const VERDICTS = { 1: 'You won the race!', 2: 'You made the podium!', 3: 'You made the podium!' };

function celebrate(race) {
  const { place, coins } = contest.me;
  state = 'results';
  hud.quiet();
  sound.music(false);
  sound.fanfare(place === 1);
  sound.cheer();
  const before = progress;
  const opened = COURSES.filter((item) => !rules.isOpen(before, item));
  const report = COUNTS[event.kind]({ race, place, coins });
  won = progress.coins - before.coins;
  save();
  const news = opened.find((item) => rules.isOpen(progress, item));
  menu.results({ place, verdict: VERDICTS[place] ?? 'So close. One more run?', next: 'Continue', canDouble: youtube.hasAds && won > 0, ...report, ...(news && { verdict: `${news.name} is open!` }) });
  menu.show('results');
}

// How each kind of event pays the player. Returns what the results card says.
const COUNTS = {
  race({ place, coins }) {
    progress = rules.finishRace(progress, course, { place, coins });
    return { lines: [{ label: 'Coins found', coins }, { label: 'Prize', coins: rules.racePrize(place) }] };
  },
  daily({ place, coins }) {
    progress = rules.finishDaily(rules.earn(progress, coins), event.day, place);
    const verdict = place <= rules.PODIUM ? 'Daily Dash done! Back tomorrow.' : 'Reach the top 3 to win.';
    return { verdict, lines: [{ label: 'Coins found', coins }, { label: 'Daily prize', coins: rules.dailyPrize(place) }] };
  },
  cup({ race, coins }) {
    const cup = rules.scoreCup(event.cup, [...race.racers].sort((a, b) => a.place - b.place).map(({ driver }) => driver.id));
    event = { kind: 'cup', cup };
    const order = rules.standings(cup, ride.id);
    const rank = order.indexOf(ride.id) + 1;
    const table = order.map((id) => ({ driver: CAST.find((racer) => racer.id === id).driver, points: cup.points[id], isPlayer: id === ride.id }));
    progress = rules.earn(progress, coins);
    if (cup.stage < COURSES.length) return { table, verdict: `Race ${cup.stage} of ${COURSES.length}`, next: 'Next race', lines: [{ label: 'Coins found', coins }] };
    progress = rules.finishCup(progress, rank);
    return { place: rank, table, verdict: cupVerdict(rank), lines: [{ label: 'Coins found', coins }, { label: 'Cup prize', coins: rules.cupPrize(rank) }] };
  },
};

function cupVerdict(rank) {
  if (rules.sawEverything(progress)) return 'That is every course and every ride. See you at the Daily Dash!';
  return rank === 1 ? 'You won the Cup!' : 'The Cup is over. Try again?';
}

async function leaveResults() {
  if (state !== 'results') return;
  state = 'leaving';
  menu.wait();
  sound.click();
  racesSinceAd += 1;
  if (racesSinceAd >= RACES_PER_AD) {
    racesSinceAd = 0;
    await youtube.showBreakAd();
  }
  if (event.kind === 'cup' && event.cup.stage < COURSES.length) {
    await openCupRace(event.cup);
    return;
  }
  // The daily dash may have been on a course that is still locked.
  if (!rules.isOpen(progress, course)) await visit(COURSES[0]);
  openLobby();
}

async function doubleCoins() {
  menu.wait();
  const watched = await youtube.showRewardAd(DOUBLE_REWARD);
  if (!watched) won = 0;
  progress = rules.earn(progress, won);
  save();
  menu.doubled(won);
}


open().catch((error) => {
  youtube.logError();
  throw error;
});
