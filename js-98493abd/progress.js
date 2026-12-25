// What the player owns and has achieved, and the rules to earn more. No graphics and no storage here.
import { CAST } from './cast.js';
import { COURSES } from './courses.js';

export const PODIUM = 3;
const VERSION = 1;
const RACE_PRIZES = [50, 35, 25];
const CONSOLATION = 10;
const CUP_PRIZES = [300, 200, 100];
const DAILY_PRIZES = [150, 100, 60];
const DAY = 24 * 60 * 60 * 1000;

const isPlace = (value) => Number.isInteger(value) && value >= 1 && value <= CAST.length;
const free = CAST.filter(({ price }) => price === 0).map(({ id }) => id);

// Reads a save made by this version or an older one. Whatever is missing or damaged starts from scratch.
export function readSave(text) {
  const saved = parse(text);
  const known = Array.isArray(saved.rides) ? saved.rides.filter((id) => CAST.some((racer) => racer.id === id)) : [];
  const rides = [...new Set([...free, ...known])];
  const places = Object.entries(saved.best ?? {}).filter(([id, place]) => COURSES.some((course) => course.id === id) && isPlace(place));
  return {
    version: VERSION,
    coins: Number.isSafeInteger(saved.coins) && saved.coins > 0 ? saved.coins : 0,
    rides,
    ride: rides.includes(saved.ride) ? saved.ride : rides[0],
    best: Object.fromEntries(places),
    cup: isPlace(saved.cup) ? saved.cup : null,
    daily: Number.isInteger(saved.daily) ? saved.daily : 0,
  };
}

function parse(text) {
  try {
    const saved = JSON.parse(text);
    return typeof saved === 'object' && saved !== null ? saved : {};
  } catch (error) {
    if (error instanceof SyntaxError) return {};
    throw error;
  }
}

const improve = (before, place) => Math.min(before ?? Infinity, place);

export const owns = (progress, { id }) => progress.rides.includes(id);
export const canBuy = (progress, racer) => !owns(progress, racer) && progress.coins >= racer.price;

export function buy(progress, racer) {
  if (!canBuy(progress, racer)) return progress;
  return { ...progress, coins: progress.coins - racer.price, rides: [...progress.rides, racer.id], ride: racer.id };
}

// A podium on a course opens the next one.
export function isOpen(progress, course) {
  const index = COURSES.indexOf(course);
  return index === 0 || progress.best[COURSES[index - 1].id] <= PODIUM;
}

export const cupIsOpen = (progress) => COURSES.every((course) => isOpen(progress, course));
export const sawEverything = (progress) => progress.rides.length === CAST.length && progress.cup === 1;

export const earn = (progress, coins) => ({ ...progress, coins: progress.coins + coins });
export const racePrize = (place) => RACE_PRIZES[place - 1] ?? CONSOLATION;

export function finishRace(progress, course, { place, coins }) {
  return { ...earn(progress, coins + racePrize(place)), best: { ...progress.best, [course.id]: improve(progress.best[course.id], place) } };
}

// --- the cup: every course in a row, points for each place ----------------------------------------------------------

const POINTS = [10, 8, 6, 5, 4, 3, 2, 1];

export const startCup = () => ({ stage: 0, points: Object.fromEntries(CAST.map(({ id }) => [id, 0])) });

export function scoreCup(cup, idsByPlace) {
  return { stage: cup.stage + 1, points: Object.fromEntries(idsByPlace.map((id, index) => [id, cup.points[id] + POINTS[index]])) };
}

// The player wins a tie.
export function standings({ points }, player) {
  return Object.keys(points).sort((a, b) => points[b] - points[a] || (b === player) - (a === player));
}

export const cupPrize = (place) => CUP_PRIZES[place - 1] ?? 0;
export const finishCup = (progress, place) => ({ ...earn(progress, cupPrize(place)), cup: improve(progress.cup, place) });

// --- the daily dash: one course and one borrowed vehicle a day, the same for everybody ------------------------------

export const today = (date = new Date()) => Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / DAY);
export const dailyRace = (day) => ({ course: COURSES[day % COURSES.length], racer: CAST[(day * 3) % CAST.length], seed: day });
export const dailyPrize = (place) => DAILY_PRIZES[place - 1] ?? 0;
export const dailyIsDone = (progress, day) => progress.daily === day;

export function finishDaily(progress, day, place) {
  if (dailyIsDone(progress, day) || place > PODIUM) return progress;
  return { ...earn(progress, dailyPrize(place)), daily: day };
}
