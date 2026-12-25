// Small helpers for the page.
const ENDINGS = { 1: 'st', 2: 'nd', 3: 'rd' };

export const $ = (id) => document.getElementById(id);
export const ordinal = (place) => `${place}<sup>${ENDINGS[place] ?? 'th'}</sup>`;

export function replay(element, animation) {
  element.classList.remove(animation);
  void element.offsetWidth;
  element.classList.add(animation);
}
