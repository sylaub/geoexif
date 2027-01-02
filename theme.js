// Apparence : « light », « dark » ou rien (suivre l'appareil). Chargé avant l'affichage pour éviter un éclair de la mauvaise couleur.
(() => {
  const QUERY = '(prefers-color-scheme: dark)', system = matchMedia(QUERY);
  let choice = null;
  try { choice = JSON.parse(localStorage.getItem('geoexif.theme')); } catch { /* sans mémoire */ }
  const apply = () => {
    const device = matchMedia(QUERY).matches, dark = choice === 'dark' || (choice !== 'light' && device);
    document.documentElement.dataset.device = device ? 'dark' : 'light';
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name=theme-color]').content = dark ? '#0D1524' : '#F3F6FB';
  };
  // Une app installée sur iPad n'est pas toujours prévenue d'un changement survenu en arrière-plan,
  // et reçoit parfois un faux signal en s'y mettant : on ignore tout quand elle est cachée, on relit à son retour.
  const refresh = () => { if (!document.hidden) { apply(); setTimeout(() => { if (!document.hidden) apply(); }, 400); } };
  system.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);
  for (const e of ['pageshow', 'focus']) addEventListener(e, refresh);
  document.addEventListener('geoexif-theme', e => { choice = e.detail; apply(); });
  apply();
})();
