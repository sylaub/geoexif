export const $ = id => document.getElementById(id);
// h('button', { class: 'x', onclick }, 'texte', enfant) : les textes ne sont jamais interprétés comme du HTML.
export function h(tag, props = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n[k] = v;
    else if (k in n && typeof v !== 'string') n[k] = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...children.flat().filter(c => c != null && c !== false));
  return n;
}
export const store = { get(k) { try { return JSON.parse(localStorage.getItem('geoexif.' + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('geoexif.' + k, JSON.stringify(v)); } catch { /* sans mémoire */ } } };
// Icônes au trait, grille de 24, épaisseur 1,5.
const ICONS = { photo: 'M4 7.5A1.5 1.5 0 0 1 5.5 6H14M20 11v7.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-11M4 16.5l4.5-4.5 4 4 2-2L20 19M18.5 3.5v5M16 6h5',
  route: 'M6 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 19h7.5a3.5 3.5 0 0 0 0-7h-7a3.5 3.5 0 0 1 0-7H16', sliders: 'M4 8h8M18 8h2M4 16h2M12 16h8M15 10.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM9 18.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  contrast: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 3v18M12 7.5h7.7M12 12h9M12 16.5h7.7',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.5M12 7.6v.1',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1.9-1.1 1.8M12 16.8v.1', undo: 'M8.5 5 4.5 9l4 4M4.5 9H14a5 5 0 0 1 0 10h-3', close: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  share: 'M12 15V3.5M8 7l4-3.5L16 7M7 11H5.5v9h13v-9H17', folder: 'M3.5 18V6.5A1.5 1.5 0 0 1 5 5h4l2 2.5h8A1.5 1.5 0 0 1 20.500 9v9a1.500 1.500 0 0 1-1.500 1.500H5A1.500 1.500 0 0 1 3.500 18z', pin: 'M12 21s6.500-5.800 6.500-11a6.500 6.500 0 0 0-13 0c0 5.200 6.500 11 6.500 11zM12 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
  locate: 'M20 4 4 10.500l7 2.500 2.500 7z', search: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500 20 20', expand: 'M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5' };
export function icon(name) {
  const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'icon'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICONS[name]); s.append(p); return s;
}
for (const n of document.querySelectorAll('[data-icon]')) n.prepend(icon(n.dataset.icon));
