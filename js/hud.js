// Everything written on top of the 3D view.
const $ = (id) => document.getElementById(id);
const ENDINGS = { 1: 'st', 2: 'nd', 3: 'rd' };
const ordinal = (place) => `${place}<sup>${ENDINGS[place] ?? 'th'}</sup>`;

export function createHud({ onRace, onSwap, onAgain }) {
  $('race').addEventListener('click', onRace);
  $('again').addEventListener('click', onAgain);
  $('previous').addEventListener('click', () => onSwap(-1));
  $('next').addEventListener('click', () => onSwap(1));
  window.addEventListener('keydown', (event) => {
    const inLobby = !$('lobby').hidden;
    if (inLobby && event.code === 'ArrowLeft') onSwap(-1);
    if (inLobby && event.code === 'ArrowRight') onSwap(1);
    // A button reached with the Tab key keeps its own Enter key.
    if (!['Enter', 'Space'].includes(event.code) || document.querySelector('button:focus-visible')) return;
    event.preventDefault();
    if (inLobby) onRace();
    else if (!$('results').hidden) onAgain();
  });
  let shownPlace = 0;
  let calloutTimer;

  function show(name) {
    for (const id of ['loading', 'lobby', 'hud', 'results']) $(id).hidden = id !== name;
  }

  return {
    loading: (share) => { $('bar').style.transform = `scaleX(${share})`; },
    lobby({ driver, ride }) {
      show('lobby');
      $('ride').textContent = ride;
      $('driver').textContent = driver;
    },
    start(racers) {
      show('hud');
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
    results(me) {
      show('results');
      $('callout').hidden = true;
      $('final').innerHTML = ordinal(me.place);
      $('verdict').textContent = me.place === 1 ? 'You won the race!' : me.place <= 3 ? 'You made the podium!' : 'So close. One more run?';
      $('earned').textContent = me.coins;
    },
  };
}

function replay(element, animation) {
  element.classList.remove(animation);
  void element.offsetWidth;
  element.classList.add(animation);
}
