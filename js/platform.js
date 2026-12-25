// The only file that talks to YouTube. In a normal browser its calls do nothing.
const yt = typeof ytgame !== 'undefined' && ytgame.IN_PLAYABLES_ENV ? ytgame : null;

export const firstFrameReady = () => yt?.game.firstFrameReady();
export const gameReady = () => yt?.game.gameReady();
export const logError = () => yt?.health.logError();
export const soundAllowed = () => (yt ? yt.system.isAudioEnabled() : true);

export function listen({ onPause, onResume, onSound }) {
  yt?.system.onPause(onPause);
  yt?.system.onResume(onResume);
  yt?.system.onAudioEnabledChange(onSound);
}
