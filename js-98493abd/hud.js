// What is written on the screen during a race.
import { $, ordinal, replay } from './dom.js';

export function createHud() {
  let shownPlace = 0;
  let calloutTimer;
  return {
    start(racers) {
      shownPlace = 0;
      $('hint').hidden = false;
      $('dots').replaceChildren(...racers.map(({ driver }) => Object.assign(document.createElement('i'), { className: driver.collects ? 'me' : '' })));
    },
    hideHint: () => { $('hint').hidden = true; },
    race({ racers, track }, me) {
      // The rank waits for the landing: in the air nobody knows yet what the shortcut is worth.
      if (me.place !== shownPlace && me.mode !== 'air') {
        $('place').innerHTML = `${ordinal(me.place)}<small>of ${racers.length}</small>`;
        $('place').classList.toggle('lead', me.place === 1);
        if (shownPlace > me.place) replay($('place'), 'pop');
        shownPlace = me.place;
      }
      $('coins').textContent = me.coins;
      [...$('dots').children].forEach((dot, i) => { dot.style.left = `${Math.min(racers[i].s / track.course.finish, 1) * 100}%`; });
    },
    callout(text) {
      const callout = $('callout');
      callout.textContent = text;
      callout.hidden = false;
      replay(callout, 'pop');
      clearTimeout(calloutTimer);
      calloutTimer = setTimeout(() => { callout.hidden = true; }, 850);
    },
    quiet: () => { $('callout').hidden = true; },
  };
}
