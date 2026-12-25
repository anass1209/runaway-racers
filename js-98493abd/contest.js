// One race on screen: the racers, coins and obstacles, and how picture and sound answer to what happens.
import { CAST } from './cast.js';
import { createRace, stepRace } from './race.js';
import { createCoins, createObstacles } from './road.js';
import { createRacerView } from './racer-view.js';
import { createRival } from './rival.js';

const LONGEST_STEP = 1 / 50;

// `show` holds what lasts longer than a race: { stage, effects, sound, hud, racerModels }.
export function createContest(show, world, { ride, seed, steer, onFinish }) {
  const { stage, effects, sound, hud } = show;
  const { track, pieces } = world;
  const rivals = CAST.filter((racer) => racer !== ride);
  // The player starts last, so there is everybody to overtake.
  const player = { ...ride, collects: true, steer: (_, racer) => (isOn() ? steer(racer) : 0) };
  const race = createRace(track, [...rivals.map((rival, i) => ({ ...rival, ...createRival({ ...rival, seed: seed + i * 17 }) })), player]);
  const me = race.racers.at(-1);
  const views = race.racers.map(({ driver }) => createRacerView(stage, show.racerModels, driver.id));
  const coins = createCoins(stage.scene, pieces, race.coins);
  const obstacles = createObstacles(stage.scene, pieces, race);
  let streak = 0;
  let lastCoin = 0;

  const isOn = () => race.started && !race.finishers.includes(me);

  const reactions = {
    takeoff: ({ racer }) => { if (racer === me) sound.open(); },
    boost: ({ racer }) => { if (racer === me) sound.boost(); },
    scrape: ({ racer }) => { effects.sparks(racer.position); if (racer === me) stage.shake(0.35); },
    coin({ coin }) {
      streak = race.clock - lastCoin < 0.9 ? streak + 1 : 0;
      lastCoin = race.clock;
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
    bump({ racer, victim }) { if (isOn() && (racer === me || victim === me)) { sound.bump(); stage.shake(0.3); } },
    knock({ racer, victim }) {
      effects.sparks(victim.position);
      if (!isOn() || (racer !== me && victim !== me)) return;
      sound.knock();
      stage.shake(0.8);
      if (racer === me) hud.callout('Bonk!');
    },
    smash({ racer, obstacle, slowed }) {
      obstacles.strike(obstacle, racer);
      effects.debris(racer.position, obstacle.kind);
      if (racer !== me) return;
      if (slowed) sound.land();
      else sound.bump();
      stage.shake(slowed ? 0.7 : 0.25);
    },
    lost({ racer }) { effects.puff(racer.position); if (racer === me) { sound.lost(); hud.callout('Oops!'); } },
    back: ({ racer }) => effects.puff(racer.position),
    finish({ racer }) {
      views[racer.index].cheer();
      if (racer === me) onFinish(race);
    },
  };

  function leaveTrails() {
    for (const { mode, speed, position, s, boost } of race.racers) {
      if (mode === 'road' && speed > 20 && Math.random() < (boost > 0 ? 0.6 : 0.14)) effects.dust(position, track.zoneAt(s).kind);
    }
    if (ride.id === 'josie' && me.speed > 5 && Math.random() < 0.25) effects.bubble({ ...me.position, y: me.position.y + 1.5 });
    if (race.finishers.includes(me) && Math.random() < 0.25) effects.confetti({ ...me.position, y: me.position.y + 1 });
  }

  return {
    race, me,
    update({ clock, dt }) {
      for (let left = dt; left > 0; left -= LONGEST_STEP) {
        stepRace(race, Math.min(left, LONGEST_STEP));
        race.events.forEach((event) => reactions[event.type](event));
      }
      views.forEach((view, i) => view.update(race.racers[i], track, { clock, dt }));
      leaveTrails();
      coins.update(clock);
      obstacles.update(dt);
      effects.update(dt, me.boost > 0 && isOn());
      sound.update({ speed: me.speed, airborne: me.mode === 'air' });
      if (isOn()) hud.race(race, me);
      if (me.steer !== 0) hud.hideHint();
    },
    remove() {
      views.forEach((view) => view.remove());
      coins.remove();
      obstacles.remove();
    },
  };
}
