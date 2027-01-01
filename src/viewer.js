// Toutes les métadonnées d'une photo, en français, dépliées et classées par thème. Après traitement, les changements sont signalés sur place.
import { h } from './dom.js';
import { name, value } from './french.js';

const split = key => { const p = key.split(':'); return { group: p[0], tag: p[1], copy: p.length > 2 }; };
// Détails internes du fichier qui bougent à chaque écriture : affichés, mais pas comptés comme des changements.
const technical = (g, t) => g === 'Composite' || g === 'File' || t === 'XMPToolkit' || t === 'GPSVersionID' || t === 'ApplicationRecordVersion' || t === 'CurrentIPTCDigest' || /(Offset|Start|DataSize)$/.test(t);
const THEMES = ['Position', 'Lieu', 'Prise de vue', 'Appareil et logiciels', 'Auteur et description', 'Retouche et divers', 'Réglages du fabricant', 'Fichier et image', 'Profil de couleur'];
const FIRST = ['GPSPosition', 'GPSLatitude', 'GPSLongitude', 'GPSAltitude', 'City', 'State', 'Country', 'DateTimeOriginal', 'OffsetTimeOriginal', 'ExposureTime', 'FNumber', 'ISO', 'FocalLength', 'FocalLengthIn35mmFormat', 'ExposureCompensation', 'ExposureProgram', 'MeteringMode', 'Flash', 'WhiteBalance', 'Make', 'Model', 'LensMake', 'LensModel', 'Software', 'FileType', 'ImageSize', 'Megapixels'];
const STANDARD = /^(IFD\d|ExifIFD|GPS|InteropIFD|SubIFD\d*|XMP.*|IPTC|ICC.*|File|JFIF|Composite|MPF\d*|MPImage\d*|QuickTime|Meta|ItemProp\w*|Photoshop|Ducky|Adobe|Track\d*|APP\d+|PrintIM)$/;
function theme(g, t) {
  if (/^GPS/.test(t) || g === 'GPS') return 0;
  if (/^(City|State|Province-State|Country.*|Location.*|Sub-location)$/.test(t)) return 1;
  if (!STANDARD.test(g)) return 6;
  if (/^(ICC)/.test(g)) return 8;
  if (/^(Make|Model|UniqueCameraModel|Lens.*|.*SerialNumber|Software|CreatorTool|HostComputer|CameraFirmware|.*Firmware.*)$/.test(t)) return 3;
  if (/^(Artist|Creator|By-line|XPAuthor|Copyright.*|Rights|ImageDescription|Description|Caption.*|Title|Headline|Rating|Subject|Keywords|Label|UserComment|OwnerName)$/.test(t)) return 4;
  if (/^(File|JFIF|MPF|MPImage|IFD1|InteropIFD|QuickTime|Meta|ItemProp|Photoshop|Ducky|Adobe|Track|APP|PrintIM|XMP-x$)/.test(g) || /(Width|Height|Resolution|ResolutionUnit|ImageSize|Megapixels|YCbCr|Version|ComponentsConfiguration|Compress|Thumbnail|Preview|ColorSpace|Orientation|Padding|OffsetSchema)/.test(t)) return 7;
  return /^XMP|^IPTC/.test(g) ? 5 : 2;
}
export function changes(before, after) {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(k => { const { group, tag } = split(k); return !technical(group, tag) && JSON.stringify(before[k] ?? null) !== JSON.stringify(after[k] ?? null); })
    .map(k => ({ key: k, from: before[k], to: after[k], kind: !(k in before) ? 'Ajouté' : !(k in after) ? 'Supprimé' : 'Modifié' }));
}
// Une même info présente en EXIF, XMP… avec la même valeur ne fait qu'une ligne.
function rowsOf(before, after) {
  const data = after ? { ...before, ...after } : before, diff = new Map((after ? changes(before, after) : []).map(c => [c.key, c])), rows = new Map();
  for (const k of Object.keys(data)) {
    const { group, tag } = split(k), c = diff.get(k); if (after && !(k in after) && !c) continue;
    const n = name(tag), now = c?.kind === 'Supprimé' ? null : value(tag, data[k]), old = c && c.kind !== 'Ajouté' ? value(tag, c.from) : null, th = theme(group, tag), id = [th, n.text, now, old, c?.kind].join('|');
    if (!rows.has(id)) rows.set(id, { th, name: n, now, old, kind: c?.kind ?? null, group, rank: FIRST.includes(tag) ? FIRST.indexOf(tag) : 999, tags: [] });
    const r = rows.get(id); r.tags.push(group + ':' + tag); r.rank = Math.min(r.rank, FIRST.includes(tag) ? FIRST.indexOf(tag) : 999);
  }
  // Une valeur calculée par ExifTool qui porte le nom d'une vraie donnée n'est qu'une répétition.
  const real = new Map(); for (const r of rows.values()) if (r.group !== 'Composite' && !real.has(r.name.text)) real.set(r.name.text, r);
  return [...rows.values()].filter(r => { const o = r.group === 'Composite' && real.get(r.name.text); if (o) o.tags.push(...r.tags); return !o; });
}
const CLASS = { Ajouté: 'add', Supprimé: 'del', Modifié: 'mod' };
function line(r) {
  return [h('dt', { class: r.name.known ? '' : 'raw' }, r.name.text, h('small', { class: 'tech' }, r.tags.join(' · '))),
    h('dd', { class: r.kind ? CLASS[r.kind] : '' }, r.old != null ? h('del', {}, r.old) : null, r.now != null ? h('span', {}, r.now) : null, r.kind ? h('em', {}, r.kind) : null)];
}
const plain = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function render(target, before, after) {
  const rows = rowsOf(before, after), changed = rows.filter(r => r.kind), cards = h('div', { class: 'cards' });
  let only = false;
  const find = h('input', { type: 'search', id: 'metaFind', placeholder: 'Filtrer : ouverture, GPS…', 'aria-label': 'Filtrer les métadonnées', autocomplete: 'off', oninput: () => draw() });
  const tech = h('input', { type: 'checkbox', id: 'metaTech', onchange: e => { cards.classList.toggle('techOn', e.target.checked); place(); } });
  const tabs = after ? h('div', { class: 'seg' }, ...[[false, `Tout (${rows.length})`], [true, `Changements (${changed.length})`]].map(([v, text]) => h('button', { type: 'button', onclick: () => { only = v; draw(); } }, text))) : null;
  // Chaque encart reste entier : il va dans la colonne la moins remplie.
  let boxes = [], columns = 0;
  const wanted = () => Math.max(1, Math.floor((cards.clientWidth + 16) / 356));
  function place() {
    columns = wanted();
    const cols = Array.from({ length: columns }, () => h('div', { class: 'col' }));
    cards.replaceChildren(...cols);
    for (const b of boxes) cols.reduce((m, c) => c.offsetHeight < m.offsetHeight ? c : m).append(b);
  }
  function draw() {
    const q = plain(find.value.trim()), list = rows.filter(r => (!only || r.kind) && (!q || plain([r.name.text, r.now, r.old, ...r.tags].join(' ')).includes(q)));
    if (tabs) [...tabs.children].forEach((b, i) => b.setAttribute('aria-pressed', String(Boolean(i) === only)));
    const groups = new Map();
    for (const r of list) { const t = r.th === 2 && r.rank === 999 ? 'Détails de prise de vue' : THEMES[r.th] + (r.th === 6 ? ' · ' + r.group : ''); if (!groups.has(t)) groups.set(t, []); groups.get(t).push(r); }
    boxes = [...groups].sort((a, b) => a[1][0].th - b[1][0].th || (a[0] > b[0]) * -2 + 1).flatMap(([t, l]) => {
      l.sort((a, b) => a.rank - b.rank || b.name.known - a.name.known || a.name.text.localeCompare(b.name.text, 'fr'));
      const parts = Math.ceil(l.length / 24), size = Math.ceil(l.length / parts);
      return Array.from({ length: parts }, (_, i) => h('section', { class: 'card' }, h('h3', {}, t + (parts > 1 ? ` (${i + 1}/${parts})` : ''), h('span', {}, String(Math.min(size, l.length - i * size)))), h('dl', {}, ...l.slice(i * size, (i + 1) * size).flatMap(line))));
    });
    place();
    if (!list.length) cards.replaceChildren(h('p', {}, only && !changed.length ? 'Aucun changement.' : 'Aucune métadonnée ne correspond.'));
  }
  target.replaceChildren(h('div', { class: 'metaTools' }, tabs, find, h('label', { class: 'check' }, tech, 'Noms techniques')), cards);
  draw();
  new ResizeObserver(() => { if (boxes.length && wanted() !== columns) place(); }).observe(cards);
}
