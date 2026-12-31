// Garde l'écran allumé pendant un traitement. Si l'appareil refuse, le traitement continue normalement.
let wanted = false, lock = null;
async function acquire() {
  if (!wanted || lock || document.visibilityState !== 'visible' || !navigator.wakeLock) return;
  try {
    const got = await navigator.wakeLock.request('screen');
    if (!wanted || lock) { got.release().catch(() => {}); return; } // traitement fini entre-temps
    lock = got;
    got.addEventListener('release', () => { if (lock === got) lock = null; });
  } catch { /* économie d'énergie ou non pris en charge */ }
}
export function keepAwake(on) {
  wanted = on;
  if (on) acquire();
  else if (lock) { const l = lock; lock = null; l.release().catch(() => {}); }
}
// iOS retire le verrou quand on quitte l'app : on le redemande au retour.
document.addEventListener('visibilitychange', acquire);
