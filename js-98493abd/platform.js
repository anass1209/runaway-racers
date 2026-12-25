// The only file that talks to YouTube. In a normal browser there are no ads and the browser keeps the save.
const yt = typeof ytgame !== 'undefined' && ytgame.IN_PLAYABLES_ENV ? ytgame : null;
const LOCAL_KEY = 'runaway-racers';
let saveIsSafe = false;

export const hasAds = Boolean(yt?.ads);
export const firstFrameReady = () => yt?.game.firstFrameReady();
export const gameReady = () => yt?.game.gameReady();
export const logError = () => yt?.health.logError();
export const soundAllowed = () => (yt ? yt.system.isAudioEnabled() : true);

export function listen({ onPause, onResume, onSound }) {
  yt?.system.onPause(onPause);
  yt?.system.onResume(onResume);
  yt?.system.onAudioEnabledChange(onSound);
}

// If YouTube cannot give the save back, the game still runs but saves nothing: it must not erase the old progress.
export async function loadText() {
  if (!yt) return localStorage.getItem(LOCAL_KEY) ?? '';
  try {
    const text = await yt.game.loadData();
    saveIsSafe = true;
    return text ?? '';
  } catch {
    yt.health.logWarning();
    return '';
  }
}

export async function saveText(text) {
  if (!yt) {
    localStorage.setItem(LOCAL_KEY, text);
    return;
  }
  if (!saveIsSafe) return;
  try {
    await yt.game.saveData(text);
  } catch {
    yt.health.logWarning();
  }
}

// Both may find no ad to show: the game simply goes on.
export async function showBreakAd() {
  try {
    await yt?.ads.requestInterstitialAd();
  } catch {
    yt.health.logWarning();
  }
}

export async function showRewardAd(rewardId) {
  if (!yt) return false;
  try {
    return await yt.ads.requestRewardedAd(rewardId);
  } catch {
    yt.health.logWarning();
    return false;
  }
}
