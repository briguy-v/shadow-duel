import { view } from './view.js';

// Android can hide the browser's bars. An iPhone only does so for a page opened from the
// Home Screen, so there the pause menu says how.
const root = document.documentElement;
export function screenOffer() {
  if (
    !view.phone ||
    matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches ||
    navigator.standalone
  )
    return document.fullscreenElement ? 'leave' : '';
  if (document.fullscreenEnabled) return document.fullscreenElement ? 'leave' : 'fill';
  return window.top === window && /iPhone|iPod/.test(navigator.userAgent) ? 'home' : '';
}
export function fillScreen() {
  const done = document.fullscreenElement
    ? document.exitFullscreen()
    : root.requestFullscreen({ navigationUI: 'hide' });
  done?.catch(() => {}); // refused: the game goes on in the page
}
