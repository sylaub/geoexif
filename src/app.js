import { coordinates, captureTime, readGPX, locate } from './lib.js';
import { searchAddress, createLookup } from './services.js';
import { inspect, write, readAll } from './metadata.js';
import { render as renderMeta } from './viewer.js';
import { setDictionary } from './french.js';
import { keepAwake } from './awake.js';
import { thumbnail } from './thumb.js';
import { $, h, icon, store } from './dom.js';
import * as M from './mapview.js';
import { version } from './package.json';

const mo = n => n < 1e5 ? Math.max(1, Math.round(n / 1e3)) + ' Ko' : (n / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' Mo';
const TEXTS = ['artist', 'copyright', 'caption'];
const LABELS = { gps: 'position', altitude: 'altitude', place: 'lieu', artist: 'auteur', copyright: 'copyright', caption: 'description' };
const NAMES = { own: 'Déjà dans la photo', gpx: 'Sur la trace', man: 'Placée à la main', none: 'Sans position', todo: 'À placer' };
const CHIPS = { all: 'Toutes', own: 'Localisées', gpx: 'Trace', man: 'Placées', none: 'Sans position', todo: 'À placer' };
const BATCH = 20; // nombre de photos par feuille de partage
const s = n => n > 1 ? 's' : '';

// Une photo : { file, info, thumb, time, gpx, man, pref, copy, sig, note, state }
let photos = [], track = null, trackName = '', busy = false, shared = 0, filter = 'all', open = null, placing = false, past = [], message = ['', false];
const sel = new Set();

// --- Position retenue pour une photo
const usable = () => photos.filter(p => p.info);
const options = p => ({ own: p.info.point, gpx: p.gpx, man: p.man });
function source(p) {
  const o = options(p);
  if (p.pref === 'none' || (p.pref && o[p.pref])) return p.pref;
  const order = $('replace').checked ? ['gpx', 'own'] : ['own', 'gpx'];
  return order.find(k => o[k]) ?? 'todo';
}
const position = p => options(p)[source(p)] ?? null;
const todo = () => usable().filter(p => source(p) === 'todo');
const clockMs = () => (Number($('clock').value) || 0) * 1000;
function recalc() {
  const gap = (Number($('gap').value) || 10) * 60000, zone = $('zone').value;
  for (const p of usable()) {
    const t = captureTime(p.info.date, p.info.offset, zone);
    p.time = t == null ? null : t + clockMs();
    p.gpx = track && p.time != null ? locate(track, p.time, gap) : null;
  }
  photos.sort((a, b) => (a.time ?? Infinity) - (b.time ?? Infinity) || a.order - b.order);
}
const showSelected = () => document.querySelector('#list .ck input:checked')?.closest('li').scrollIntoView({ block: 'nearest' });
function selectTodo() { sel.clear(); for (const p of todo()) sel.add(p); }
const settings = () => ({ place: $('place').value, altitude: $('altitude').value, ...Object.fromEntries(TEXTS.map(id => [id, $(id + 'Remove').checked ? false : $(id).value.trim()])) });
// Empreinte des choix : si elle change, la copie n'est plus à jour et la photo est à retraiter.
function signature(p, set) { const k = source(p), q = position(p); return JSON.stringify([k, k === 'own' ? null : q, set]); }
const fresh = (p, set) => p.sig != null && p.sig === signature(p, set);
const ready = (set = settings()) => usable().filter(p => p.copy && fresh(p, set));

// --- Affichage
const say = (text, error = false) => { message = [text, error]; $('say').textContent = text; $('say').classList.toggle('error', error); };
const hhmm = p => /\d\d:\d\d/.exec((p.info.date ?? '').slice(11))?.[0] ?? 'sans heure';
const stamp = (t, day) => new Date(t).toLocaleString('fr-FR', { timeZone: $('zone').value, hour: '2-digit', minute: '2-digit', ...(day ? { day: '2-digit', month: '2-digit' } : {}) });
const button = (text, onclick, props = {}) => h('button', { type: 'button', onclick, disabled: busy, ...props }, text);
const highlighted = p => sel.has(p) || open === p;

function draw() {
  const list = usable(), count = k => k === 'all' ? photos.length : list.filter(p => source(p) === k).length, set = settings(), t = todo();
  keepAwake(busy);
  document.body.classList.toggle('placing', placing); document.body.classList.toggle('empty', !photos.length);
  for (const id of ['pick', 'gpxOpen', 'extraOpen']) $(id).disabled = busy || placing;
  $('pickLabel').classList.toggle('off', busy || placing);
  $('gpxOpen').classList.toggle('on', Boolean(track)); $('gpxOpen').setAttribute('aria-label', track ? 'Trace GPX, chargée' : 'Trace GPX');
  $('pickLabel').classList.toggle('main', !photos.length);
  // Compteurs
  const kinds = Object.keys(CHIPS).filter(k => k === 'all' || count(k));
  if (!kinds.includes(filter)) filter = 'all';
  $('chips').replaceChildren(...kinds.map(k => h('button', { type: 'button', 'data-filter': k, 'aria-pressed': String(filter === k), onclick: () => { filter = k; draw(); } }, h('b', {}, String(count(k))), ' ' + CHIPS[k])));
  drawList(set); drawAct(); drawTime();
  const acting = !$('act').hidden;
  // Pied : traiter et enregistrer
  const pending = list.filter(p => source(p) !== 'todo' && !fresh(p, set)), able = list.length - t.length, done = ready(set);
  $('run').textContent = pending.length ? (pending.length === photos.length ? `Traiter ${pending.length > 1 ? 'les ' + pending.length + ' photos' : 'la photo'}` : `Traiter ${pending.length} photo${s(pending.length)}`) : able ? 'Traiter à nouveau' : 'Traiter';
  $('run').disabled = busy || !able; $('run').classList.toggle('main', pending.length > 0 && !acting); // un seul bouton principal à la fois
  $('undo').disabled = busy || !past.length;
  const from = shared < done.length ? shared : 0, to = Math.min(from + BATCH, done.length);
  $('out').hidden = !done.length || busy;
  $('share').replaceChildren(icon('share'), done.length > BATCH ? `Enregistrer ${from + 1} à ${to} sur ${done.length}` : `Enregistrer ${done.length} copie${s(done.length)}`);
  $('share').classList.toggle('main', !pending.length && !acting);
  // Carte
  const lost = track && list.some(p => p.time != null) && !list.some(p => p.gpx);
  $('note').textContent = placing || !photos.length ? '' : lost ? 'Aucune photo ne correspond à la trace : vérifiez sa date, le fuseau et l’horloge.' : '';
  M.setPins(list.map((p, i) => ({ p, i })).filter(({ p }) => position(p)).map(({ p, i }) => ({ ...position(p), n: i + 1, kind: source(p), on: highlighted(p), dim: filter !== 'all' && filter !== source(p), photo: p })), tapPin);
}
function tapPin(group) {
  if (busy) return;
  filter = 'all';
  if (group.length === 1) open = group[0]; else { sel.clear(); for (const p of group) sel.add(p); }
  draw(); document.querySelector('#list li.on')?.scrollIntoView({ block: 'nearest' });
}

function drawList(set) {
  const box = $('list'), top = box.scrollTop, focus = document.activeElement?.id, shown = photos.filter(p => filter === 'all' || (p.info && source(p) === filter)), good = shown.filter(p => p.info), all = good.length > 0 && good.every(p => sel.has(p));
  const head = !photos.length ? [] : [h('li', { class: 'listHead' }, h('label', { class: 'check' }, h('input', { type: 'checkbox', id: 'selectAll', checked: all, disabled: busy, onchange: () => { for (const p of good) all ? sel.delete(p) : sel.add(p); draw(); } }), 'Tout sélectionner'), button('Vider', clearAll, { class: 'link', 'aria-label': 'Vider la liste' }))];
  box.replaceChildren(...head, ...shown.map(p => row(p, set)));
  box.scrollTop = top; if (focus && box.querySelector('#' + CSS.escape(focus))) $(focus).focus({ preventScroll: true });
}
function row(p, set) {
  const n = usable().indexOf(p) + 1, id = 'p' + p.order;
  const picture = p.thumb ? h('img', { src: p.thumb, alt: '', width: '52', height: '40' }) : h('span', { class: 'nothumb' }, p.info?.type ?? '?');
  if (!p.info) return h('li', {}, h('span', { class: 'ck' }), h('div', { class: 'rowBtn' }, picture, h('span', {}, h('b', {}, p.file.name), h('span', { class: 'note error' }, p.note))), h('div', { class: 'more' }, button('Retirer', () => removePhoto(p))));
  const k = source(p), stale = p.sig != null && !fresh(p, set), isOpen = open === p;
  const status = k === 'none' && p.info.has.gps ? 'Position à supprimer' : NAMES[k];
  const li = h('li', { class: highlighted(p) ? 'on' : '' },
    h('label', { class: 'ck' }, h('input', { type: 'checkbox', id: id + 'c', checked: sel.has(p), disabled: busy, 'aria-label': `Sélectionner la photo ${n}`, onchange: e => { e.target.checked ? sel.add(p) : sel.delete(p); draw(); } })),
    h('button', { type: 'button', class: 'rowBtn', id: id + 'b', 'aria-expanded': String(isOpen), onclick: () => { open = isOpen ? null : p; draw(); if (open) $(id + 'b').closest('li').scrollIntoView({ block: 'nearest' }); const q = open && !placing && position(p); if (q) M.show(q); } }, picture,
      h('span', {}, h('b', {}, `${n}. ${p.file.name}`), h('span', {}, hhmm(p) + ' · ', h('span', { class: 'st ' + k }, status)), stale ? h('span', { class: 'note' }, 'Modifiée depuis le traitement : à traiter à nouveau') : p.note ? h('span', { class: 'note ' + p.state }, p.note) : null), h('span', { class: 'info' }, icon('info'))));
  if (isOpen) {
    const o = options(p), many = ['own', 'gpx', 'man'].filter(x => o[x]);
    const pick = (x, text) => button(text, () => { keep(); p.pref = x; draw(); }, { class: 'tab', 'aria-pressed': String(k === x) });
    li.append(h('div', { class: 'more' },
      h('p', {}, [p.info.type, `${p.info.w} × ${p.info.h}`, mo(p.file.size), p.info.date ? p.info.date.slice(0, 19).replace(/^(\d+):(\d+):(\d+)/, '$3/$2/$1') : 'sans date', contents(p.info)].join(' · ')),
      k === 'todo' ? h('p', {}, why(p)) : null,
      many.length > 1 ? h('p', {}, 'Plusieurs positions possibles. Laquelle garder\u00a0?') : null,
      many.length > 1 || k === 'none' ? many.map(x => pick(x, { own: 'Photo', gpx: 'Trace', man: 'Carte' }[x])) : null,
      button(k === 'todo' || k === 'none' ? 'Placer sur la carte' : 'Déplacer sur la carte', () => { sel.clear(); sel.add(p); startPlace(); }),
      button(p.copy && !stale ? 'Comparer avant et après' : 'Voir les métadonnées', () => openMeta(p, p.copy && !stale)),
      button('Retirer de la liste', () => removePhoto(p))));
  }
  return li;
}
const contents = info => { const l = Object.keys(LABELS).filter(k => info.has[k]).map(k => LABELS[k]); return l.length ? 'contient : ' + l.join(', ') : 'sans position ni autre info'; };
function why(p) {
  if (!track) return 'Aucune position dans la photo. Chargez une trace GPX ou placez-la sur la carte.';
  if (p.time == null) return 'La photo n’a pas de date : la trace ne peut pas la localiser.';
  return p.time < track[0].t ? 'Prise avant le début de la trace, sans position dans la photo.' : p.time > track[track.length - 1].t ? 'Prise après la fin de la trace, sans position dans la photo.' : 'Prise pendant une interruption de la trace, sans position dans la photo.';
}

function drawAct() {
  const box = $('act'), list = [...sel], n = list.length;
  box.hidden = !n || busy; if (box.hidden) return;
  if (placing) {
    box.replaceChildren(h('p', {}, h('b', {}, `Placer ${n > 1 ? 'les ' + n + ' photos' : 'la photo'}`), h('br'), 'Déplacez la carte sous la croix, ou cherchez une adresse.'),
      h('div', { class: 'pair' }, button('Retour', () => stopPlace(true), { class: '' }), button('Placer ici', () => put(M.centre()), { id: 'ok', class: 'main' })));
    return;
  }
  const times = list.filter(p => p.time != null), blank = list.every(p => source(p) === 'todo');
  let text = 'Choisissez leur nouvelle position.';
  if (n === 1) text = 'Choisissez sa nouvelle position.';
  if (blank) { const a = times.length ? hhmm(times.reduce((x, y) => x.time < y.time ? x : y)) : '', b = times.length ? hhmm(times.reduce((x, y) => x.time > y.time ? x : y)) : '';
    text = `Sans position${times.length === n ? (a === b ? `, prise${s(n)} à ${a}` : `, prises de ${a} à ${b}`) : ''}. `; }
  const early = track && times.length === n && times.every(p => p.time < track[0].t);
  box.replaceChildren(h('p', {}, h('b', {}, blank ? (n > 1 ? `Où placer ces ${n} photos\u00a0?` : 'Où placer cette photo\u00a0?') : n > 1 ? `${n} photos sélectionnées` : '1 photo sélectionnée'), h('br'), text),
    h('div', {}, button('Placer sur la carte', startPlace, { id: 'pl', class: 'main' }), button('Comme la précédente', likePrevious, { class: '', id: 'near' }),
      track ? button(early ? 'Début de la trace' : 'Fin de la trace', () => { const p = early ? track[0] : track[track.length - 1]; put({ lat: p.lat, lon: p.lon, ele: Number.isFinite(p.ele) ? p.ele : null }); }, { class: '', id: 'last' }) : null,
      button('Sans position', without, { class: '', id: 'without' })),
    button(icon('close'), () => { sel.clear(); draw(); }, { class: 'link close', 'aria-label': 'Désélectionner' }));
}

function drawTime() {
  const list = usable().filter(p => p.time != null), box = $('time');
  const all = [...list.map(p => p.time), ...(track ? [track[0].t, track[track.length - 1].t] : [])], a = Math.min(...all), b = Math.max(...all);
  box.hidden = !list.length || b - a < 1000; if (box.hidden) return;
  const x = t => (t - a) / (b - a) * 100 + '%', at = (n, l, w) => { n.style.left = l; if (w) n.style.width = w; return n; };
  $('bar').replaceChildren(h('i'), ...(track ? [at(h('i', { class: 'span' }), x(track[0].t), (track[track.length - 1].t - track[0].t) / (b - a) * 100 + '%')] : []),
    ...list.map(p => at(h('b', { class: `dot ${source(p)}${highlighted(p) ? ' on' : ''}` }), x(p.time))));
  const day = stamp(a, true).slice(0, 5) !== stamp(b, true).slice(0, 5), n = day ? 3 : 5;
  $('ticks').replaceChildren(...Array.from({ length: n }, (_, i) => h('span', {}, stamp(a + (b - a) * i / (n - 1), day))));
}

// --- Actions sur les positions
const keep = () => { past.push({ all: photos.map(p => [p, p.man, p.pref]), sel: [...sel] }); if (past.length > 50) past.shift(); };
function put(q) {
  keep(); const n = sel.size;
  for (const p of sel) { p.man = { ...q }; p.pref = 'man'; }
  after(`${n} photo${s(n)} placée${s(n)}.`);
}
function without() {
  keep(); const n = sel.size, del = [...sel].filter(p => p.info.has.gps).length;
  for (const p of sel) p.pref = 'none';
  after(del ? `La position de ${del} photo${s(del)} sera supprimée.` : `${n} photo${s(n)} laissée${s(n)} sans position.`);
}
function likePrevious() {
  const list = usable(), first = Math.min(...[...sel].map(p => list.indexOf(p))), q = list.slice(0, first).reverse().map(position).find(Boolean);
  if (q) put(q); else say('Aucune photo localisée avant celle-ci.', true);
}
function after(text) { stopPlace(false); open = null; filter = 'all'; selectTodo(); draw(); M.fit(); showSelected(); say(text); }
function startPlace() {
  const list = usable(), first = Math.min(...[...sel].map(p => list.indexOf(p))), end = track?.[track.length - 1];
  const from = position(list[first]) ?? list.slice(0, first).reverse().map(position).find(Boolean) ?? (end && { lat: end.lat, lon: end.lon }) ?? list.map(position).find(Boolean) ?? null;
  placing = true; $('query').value = ''; info(''); $('results').replaceChildren(); say(''); draw();
  M.startPlacing(from, c => { if (document.activeElement !== $('coords')) $('coords').value = c.lat.toFixed(6) + ', ' + c.lon.toFixed(6); });
}
function stopPlace(redraw) { if (!placing) return; placing = false; document.body.classList.remove('placing'); M.stopPlacing(); if (redraw) { draw(); M.fit(); } }
$('undo').addEventListener('click', () => {
  const last = past.pop(); if (!last) return;
  for (const [p, man, pref] of last.all) { p.man = man; p.pref = pref; }
  sel.clear(); for (const p of last.sel) if (photos.includes(p)) sel.add(p);
  stopPlace(false); draw(); M.fit(); say('Dernière action annulée.');
});
$('fit').addEventListener('click', () => M.fit());

// --- Recherche, coordonnées et position de l'appareil
const info = text => { $('searchInfo').textContent = text; };
$('search').addEventListener('submit', async e => {
  e.preventDefault();
  const q = $('query').value.trim(); if (!q) return;
  $('query').blur(); $('results').replaceChildren(); $('find').disabled = true; info('Recherche…');
  try {
    const list = await searchAddress(q), go = r => { $('results').replaceChildren(); info(''); M.aim({ lat: r.lat, lon: r.lon, ele: null }, 17); };
    info(list.length ? '' : 'Aucun résultat.');
    if (list.length === 1) go(list[0]); else $('results').replaceChildren(...list.map(r => h('button', { type: 'button', class: 'result', onclick: () => go(r) }, r.label)));
  } catch { info('Recherche impossible : vérifiez la connexion.'); }
  finally { $('find').disabled = false; }
});
$('coords').addEventListener('input', () => { const p = coordinates($('coords').value); info(p ? '' : 'Coordonnées non reconnues.'); if (p) M.aim(p, Math.max(M.map.getZoom(), 15)); });
$('coords').addEventListener('blur', () => { info(''); const c = M.centre(); $('coords').value = c.lat.toFixed(6) + ', ' + c.lon.toFixed(6); });
$('locate').addEventListener('click', () => {
  if (!navigator.geolocation) { info('Position indisponible sur cet appareil.'); return; }
  const b = $('locate'), before = JSON.stringify(M.centre()); b.disabled = true; info('Recherche de votre position…'); $('results').replaceChildren();
  navigator.geolocation.getCurrentPosition(({ coords: c }) => {
    b.disabled = false;
    if (!placing || JSON.stringify(M.centre()) !== before) { info(''); return; } // la croix a été déplacée entre-temps
    M.aim({ lat: c.latitude, lon: c.longitude, ele: null }, c.accuracy > 500 ? 14 : 17);
    info(`Votre position, à ${Math.max(1, Math.round(c.accuracy)).toLocaleString('fr-FR')} m près.`);
  }, e => {
    b.disabled = false;
    info(e.code === 1 ? 'Accès refusé : autorisez-le dans Réglages > Confidentialité et sécurité > Service de localisation.' : 'Position introuvable pour le moment. Réessayez, ou déplacez la carte.');
  }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
});

// --- Photos
let order = 0;
$('pick').addEventListener('change', async e => {
  const files = [...e.target.files]; e.target.value = '';
  if (!files.length || busy) return;
  busy = true; const bad = []; draw();
  for (const [i, file] of files.entries()) {
    say(`Lecture ${i + 1} sur ${files.length}…`);
    const p = { file, order: order++, info: null, thumb: null, time: null, gpx: null, man: null, pref: null, copy: null, sig: null, note: '', state: '' };
    try { const i = await inspect(file); if (!i.w || !i.h || !/^image\//.test(i.mime ?? '')) throw new Error('ce n’est pas une photo.'); p.info = i; p.thumb = await thumbnail(file); } catch (err) { p.state = 'error'; p.note = 'Illisible : ' + (err?.message ?? err); bad.push(p); }
    photos.push(p); recalc(); draw();
  }
  busy = false; past = []; selectTodo(); draw(); M.fit(); showSelected();
  say(bad.length ? `${bad.length} fichier${s(bad.length)} illisible${s(bad.length)}.` : '', bad.length > 0);
});
function removePhoto(p) { photos = photos.filter(x => x !== p); sel.delete(p); if (open === p) open = null; past = []; shared = 0; draw(); }
function clearAll() { photos = []; sel.clear(); open = null; past = []; shared = 0; filter = 'all'; say(''); draw(); }

// --- Trace GPX
const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
$('zone').replaceChildren(...[...new Set([here, ...Intl.supportedValuesOf('timeZone')])].map(z => new Option(z.replaceAll('_', ' '), z)));
function trackChanged(refit) {
  recalc(); selectTodo();
  $('gpxInfo').textContent = track ? `${trackName} : ${track.length} points, du ${stamp(track[0].t, true)} au ${stamp(track[track.length - 1].t, true)}. ${usable().length ? `${usable().filter(p => p.gpx).length} photo(s) sur ${usable().length} correspondent.` : ''}` : '';
  $('gpxDrop').hidden = !track;
  M.setTrack(track, track ? 'Fin de la trace, ' + stamp(track[track.length - 1].t) : '');
  draw(); if (refit) M.fit(); showSelected();
}
$('gpx').addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  try { track = readGPX(await file.text()); trackName = file.name; trackChanged(true); }
  catch (err) { $('gpxInfo').textContent = `${file.name} : ${err.message}${track ? ' La trace précédente est conservée.' : ''}`; }
});
$('gpxDrop').addEventListener('click', () => { track = null; trackChanged(true); });
for (const id of ['zone', 'clock', 'gap', 'replace']) $(id).addEventListener('change', () => trackChanged(false));

// --- Compléments. Les choix « Supprimer » ne sont jamais mémorisés d'une ouverture à l'autre.
for (const id of ['place', 'altitude']) {
  $(id).value = store.get(id) === false ? 'keep' : 'fill';
  $(id).addEventListener('change', () => { if ($(id).value !== 'remove') store.set(id, $(id).value === 'fill'); });
}
for (const id of ['artist', 'copyright']) { $(id).value = store.get(id) ?? ''; $(id).addEventListener('input', () => store.set(id, $(id).value.trim())); }
for (const id of TEXTS) $(id + 'Remove').addEventListener('change', () => { $(id).disabled = $(id + 'Remove').checked; });
$('extraBox').addEventListener('close', () => draw());

// --- Traitement
$('run').addEventListener('click', async () => {
  if (busy) return;
  const set = settings(), able = usable().filter(p => source(p) !== 'todo'), pending = able.filter(p => !fresh(p, set)), work = pending.length ? pending : able;
  if (!work.length) return;
  stopPlace(false); busy = true; shared = 0;
  const lookup = createLookup(), counts = { ok: 0, kept: 0 };
  for (const p of work) { p.copy = null; p.sig = null; p.note = ''; p.state = ''; }
  draw();
  for (const [i, p] of work.entries()) {
    say(`Photo ${i + 1} sur ${work.length}…`);
    try {
      const kind = source(p), sig = signature(p, set), has = p.info.has;
      const asked = { gps: kind === 'none', altitude: kind === 'none' || set.altitude === 'remove', place: set.place === 'remove' }, text = {};
      for (const id of TEXTS) { asked[id] = set[id] === false; text[id] = set[id] || ''; }
      let target = kind === 'gpx' || kind === 'man' ? position(p) : null;
      if (target && asked.altitude) target = { ...target, ele: null };
      const where = target ?? (kind === 'own' ? p.info.point : null);
      const altitude = set.altitude === 'fill' && where && where.ele == null ? await lookup.altitude(where) : null;
      const place = set.place === 'fill' && where && (target || !has.place) ? await lookup.place(where) : null;
      // On ne supprime que ce qui existe, pour ne pas créer de copie inutile.
      const remove = Object.fromEntries(Object.keys(asked).map(k => [k, asked[k] && has[k]])), removed = Object.keys(remove).filter(k => remove[k]);
      if (!target && altitude == null && !place && !removed.length && !Object.values(text).some(Boolean)) {
        p.note = kind === 'own' ? 'Position déjà présente, rien à ajouter' : 'Rien à ajouter ni à supprimer'; p.state = 'kept'; p.sig = sig; counts.kept++;
      } else {
        const out = await write(p.file, p.info, { point: target, text, place, altitude, remove, suffix: target ? '-gps' : remove.gps ? '-sans-gps' : '-modif' });
        p.copy = out.copy; p.state = 'ok'; p.sig = sig; counts.ok++;
        const parts = [target ? 'Localisée' : kind === 'own' ? 'Position existante conservée' : 'Modifiée'];
        if (removed.length) parts.push('supprimé : ' + removed.map(k => LABELS[k]).join(', '));
        if (out.extras && place) parts.push([place.city, place.region, place.country].filter(Boolean).join(', '));
        const z = target?.ele ?? (out.extras ? altitude : null);
        if (z != null) parts.push(Math.round(z) + ' m');
        parts.push(mo(out.copy.size));
        if (!out.extras && (place || altitude != null)) parts.push('infos complémentaires non écrites');
        p.note = parts.join(' · ');
      }
    } catch (err) { p.state = 'error'; p.note = err?.message ?? String(err); }
    draw();
  }
  busy = false; draw();
  const failed = work.length - counts.ok - counts.kept, left = todo().length;
  let end = `${counts.ok} copie${s(counts.ok)} prête${s(counts.ok)}.`;
  if (counts.kept) end += ` ${counts.kept} photo${s(counts.kept)} sans rien à changer.`;
  if (failed) end += ` ${failed} en erreur.`;
  if (left) end += ` ${left} encore à placer.`;
  if (lookup.down('place')) end += ' Ville et pays indisponibles.';
  if (lookup.down('altitude')) end += ' Altitude indisponible.';
  say(end, failed > 0);
});

$('share').addEventListener('click', async () => {
  const done = ready(), from = shared < done.length ? shared : 0, files = done.slice(from, from + BATCH).map(p => p.copy);
  if (!navigator.canShare?.({ files })) { say('Partage impossible ici : utilisez Fichiers.', true); return; }
  try { await navigator.share({ files }); shared = from + files.length; draw(); }
  catch (e) { if (e.name !== 'AbortError') say('Erreur de partage : ' + e.message, true); }
});
$('download').addEventListener('click', async () => {
  for (const p of ready()) {
    const a = h('a', { href: URL.createObjectURL(p.copy), download: p.copy.name }); a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    await new Promise(r => setTimeout(r, 400));
  }
});

// --- Fenêtres
const openBox = box => { box.showModal(); box.scrollTop = 0; };
for (const box of document.querySelectorAll('dialog')) {
  box.querySelector('.bar button').addEventListener('click', () => box.close());
  box.addEventListener('click', e => { if (e.target === box) box.close(); }); // toucher en dehors ferme la fenêtre
}
$('help').addEventListener('click', () => openBox($('helpBox')));
// Apparence : theme.js applique le choix, '' suit l'appareil.
const looks = [...document.querySelectorAll('[data-look]')];
const showLook = () => { const v = store.get('theme') ?? ''; for (const b of looks) b.setAttribute('aria-pressed', String(b.dataset.look === v)); };
for (const b of looks) b.addEventListener('click', () => { const v = b.dataset.look || null; store.set('theme', v); document.dispatchEvent(new CustomEvent('geoexif-theme', { detail: v })); showLook(); });
showLook();
$('look').addEventListener('click', () => openBox($('lookBox')));
$('gpxOpen').addEventListener('click', () => openBox($('gpxBox')));
$('extraOpen').addEventListener('click', () => openBox($('extraBox')));
let viewing = 0, french = null;
// Dictionnaire chargé à la première ouverture ; sans lui, seuls les noms courants sont traduits.
const loadFrench = () => french ??= fetch('fr.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(setDictionary).catch(() => { french = null; });
async function openMeta(p, compare) {
  const id = ++viewing, body = $('metaBody');
  $('metaTitle').replaceChildren(...(p.thumb ? [h('img', { src: p.thumb, alt: '' })] : []), h('span', {}, p.file.name)); body.textContent = 'Lecture…'; openBox($('metaBox'));
  try {
    await loadFrench();
    const before = await readAll(p.file), later = compare ? await readAll(p.copy) : null;
    if (id === viewing) renderMeta(body, before, later);
  } catch (e) { if (id === viewing) body.textContent = 'Lecture impossible : ' + (e?.message ?? e); }
}

document.querySelectorAll('.version').forEach(e => { e.textContent = 'Version ' + version; });
draw();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
