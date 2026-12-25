// The start screen and the results card. It only shows what it is given and reports clicks.
import { $, ordinal } from './dom.js';

const SCREENS = ['loading', 'lobby', 'hud', 'results'];
const MEDALS = { 1: 'gold', 2: 'silver', 3: 'bronze' };

export function createMenu(on) {
  const clicks = { race: on.go, cup: on.cup, daily: on.daily, next: on.next, double: on.double };
  for (const [id, action] of Object.entries(clicks)) $(id).addEventListener('click', action);
  for (const [id, action, step] of [['previous-ride', on.swapRide, -1], ['next-ride', on.swapRide, 1], ['previous-course', on.swapCourse, -1], ['next-course', on.swapCourse, 1]]) {
    $(id).addEventListener('click', () => action(step));
  }
  const arrows = { ArrowLeft: () => on.swapRide(-1), ArrowRight: () => on.swapRide(1), ArrowUp: () => on.swapCourse(-1), ArrowDown: () => on.swapCourse(1) };
  // After a tap the keys go back to the game; only the Tab key keeps a button selected.
  window.addEventListener('click', ({ detail }) => { if (detail > 0) document.activeElement.blur(); });
  window.addEventListener('keydown', (event) => {
    if (!$('lobby').hidden) arrows[event.code]?.();
    // A button reached with the Tab key keeps its own Enter key.
    if (!['Enter', 'Space'].includes(event.code) || document.querySelector('button:focus-visible')) return;
    event.preventDefault();
    if (!$('lobby').hidden) $('race').click();
    else if (!$('results').hidden) $('next').click();
  });

  return {
    show(name) { for (const id of SCREENS) $(id).hidden = id !== name; },
    loading: (share) => { $('bar').style.transform = `scaleX(${share})`; },
    lobby({ coins, racer, course, best, action, cup, daily }) {
      $('purse').textContent = coins;
      $('ride').textContent = racer.ride;
      $('driver').textContent = racer.driver;
      $('course').textContent = course.name;
      $('best').innerHTML = best ? `<i class="medal ${MEDALS[best] ?? ''}"></i>Best: ${ordinal(best)}` : 'Not raced yet';
      setButton('race', action);
      setButton('cup', cup);
      setButton('daily', daily);
    },
    results({ place, verdict, lines, table = [], next, canDouble }) {
      $('final').innerHTML = ordinal(place);
      $('verdict').textContent = verdict;
      $('earned').replaceChildren(...lines.map(({ label, coins }) => row([label, `+${coins}`])));
      $('table').hidden = table.length === 0;
      $('table').replaceChildren(...table.map(({ driver, points, isPlayer }, i) => row([`${i + 1}. ${driver}`, points], isPlayer ? 'me' : '')));
      $('next').textContent = next;
      $('next').disabled = false;
      $('double').hidden = !canDouble;
      $('double').textContent = 'Double your coins with an ad';
      $('double').disabled = false;
    },
    wait() { $('next').disabled = $('double').disabled = true; },
    doubled(coins) {
      if (coins > 0) {
        $('earned').append(row(['Doubled', `+${coins}`]));
        $('double').hidden = true;
      } else $('double').textContent = 'No bonus this time';
      $('next').disabled = false;
    },
  };
}

function setButton(id, { label, note = '', price = null, enabled = true }) {
  const parts = [document.createTextNode(label)];
  if (price !== null) parts.push(Object.assign(document.createElement('i'), { className: 'coin' }), document.createTextNode(price));
  if (note) parts.push(Object.assign(document.createElement('small'), { textContent: note }));
  $(id).replaceChildren(...parts);
  $(id).disabled = !enabled;
}

function row(cells, className = '') {
  const line = Object.assign(document.createElement('li'), { className });
  line.append(...cells.map((text) => Object.assign(document.createElement('span'), { textContent: text })));
  return line;
}
