// Apparence : « light », « dark » ou rien (suivre l'appareil). Chargé avant l'affichage pour éviter un éclair de la mauvaise couleur.
(() => {
  const system = matchMedia('(prefers-color-scheme: dark)');
  let choice = null;
  try { choice = JSON.parse(localStorage.getItem('geoexif.theme')); } catch { /* sans mémoire */ }
  const apply = () => {
    const dark = choice === 'dark' || (choice !== 'light' && system.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name=theme-color]').content = dark ? '#0D1524' : '#F3F6FB';
  };
  system.addEventListener('change', apply);
  document.addEventListener('geoexif-theme', e => { choice = e.detail; apply(); });
  apply();
})();
