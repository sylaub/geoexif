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
