import L from 'leaflet';
import { coordinates, captureTime, readGPX, locate } from './lib.js';
import { searchAddress, createLookup } from './services.js';
import { inspect, write, readAll } from './metadata.js';
import { render } from './viewer.js';
import { keepAwake } from './awake.js';
import { version } from './package.json';

const $ = id => document.getElementById(id);
const store = { get(k) { try { return JSON.parse(localStorage.getItem('geoexif.' + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('geoexif.' + k, JSON.stringify(v)); } catch { /* sans mémoire */ } } };
const mo = n => (n / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' Mo';
const TEXTS = ['artist', 'copyright', 'caption'];
const LABELS = { gps: 'position', altitude: 'altitude', place: 'lieu', artist: 'auteur', copyright: 'copyright', caption: 'description' };
const BATCH = 20; // nombre de photos par feuille de partage
let photos = [], track = null, point = null, busy = false, shared = 0;

// --- Carte
const tiles = (layer, format, attribution) => L.tileLayer(`https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer}&STYLE=normal&FORMAT=${format}&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}`, { maxZoom: 19, attribution });
const view = store.get('view') ?? { lat: 43.2965, lon: 5.3698, zoom: 11 };
const map = L.map('map', { keyboard: false, touchZoom: 'center', scrollWheelZoom: 'center', doubleClickZoom: 'center' })
  .setView([view.lat, view.lon], view.zoom);
const layers = { 'Carte (monde)': L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }),
  'Plan IGN': tiles('GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2', 'image/png', '© IGN'),
  'Photo aérienne IGN': tiles('ORTHOIMAGERY.ORTHOPHOTOS', 'image/jpeg', '© IGN') };
const chosen = layers[store.get('layer')] ? store.get('layer') : 'Carte (monde)';
layers[chosen].addTo(map);
L.control.layers(layers).addTo(map);
map.on('baselayerchange', e => store.set('layer', e.name));
let dragged = false;
map.on('dragstart', () => { dragged = true; });
map.on('moveend', () => {
  const c = map.getCenter();
  store.set('view', { lat: c.lat, lon: c.lng, zoom: map.getZoom() });
  if (dragged) { dragged = false; const w = c.wrap(); setPoint({ lat: w.lat, lon: w.lng, ele: null }); }
});
map.on('click', e => { const w = e.latlng.wrap(); setPoint({ lat: w.lat, lon: w.lng, ele: null }); map.panTo(e.latlng); });
function setPoint(p, typed = false) {
  point = p;
  if (!typed) $('coords').value = p.lat.toFixed(6) + ', ' + p.lon.toFixed(6);
  $('map').classList.toggle('set', Boolean(p));
  refresh();
}
$('coords').addEventListener('input', () => {
  const p = coordinates($('coords').value);
  setPoint(p, true);
  if (p) map.setView([p.lat, p.lon], Math.max(map.getZoom(), 15), { animate: false });
});
$('search').addEventListener('submit', async e => {
  e.preventDefault();
  const q = $('query').value.trim();
  if (!q) return;
  $('query').blur(); $('results').replaceChildren(); $('find').disabled = true; $('searchInfo').textContent = 'Recherche…';
  try {
    const list = await searchAddress(q);
    $('searchInfo').textContent = list.length ? '' : 'Aucun résultat.';
    const go = r => { $('results').replaceChildren(); map.setView([r.lat, r.lon], 17, { animate: false }); setPoint({ lat: r.lat, lon: r.lon, ele: null }); };
    if (list.length === 1) go(list[0]);
    else $('results').replaceChildren(...list.map(r => { const b = document.createElement('button'); b.type = 'button'; b.className = 'result'; b.textContent = r.label; b.onclick = () => go(r); return b; }));
  } catch { $('searchInfo').textContent = 'Recherche impossible : vérifiez la connexion.'; }
  finally { $('find').disabled = false; }
});

// Position de l'appareil, demandée seulement quand on touche le bouton.
$('locate').addEventListener('click', () => {
  const info = $('searchInfo'), before = point, button = $('locate');
  if (!navigator.geolocation) { info.textContent = 'Position indisponible sur cet appareil.'; return; }
  button.disabled = true; info.textContent = 'Recherche de votre position…'; $('results').replaceChildren();
  navigator.geolocation.getCurrentPosition(({ coords: c }) => {
    button.disabled = false;
    if (point !== before) { info.textContent = ''; return; } // la croix a été déplacée entre-temps
    map.setView([c.latitude, c.longitude], c.accuracy > 500 ? 14 : 17, { animate: false });
    setPoint({ lat: c.latitude, lon: c.longitude, ele: null });
    info.textContent = `Croix placée sur votre position, à ${Math.max(1, Math.round(c.accuracy)).toLocaleString('fr-FR')} m près.`;
  }, e => {
    button.disabled = false;
    info.textContent = e.code === 1 ? 'Accès à la position refusé : autorisez-le dans Réglages > Confidentialité et sécurité > Service de localisation.'
      : 'Position introuvable pour le moment. Réessayez, ou placez la croix à la main.';
  }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
});

// --- Réglages
const mode = () => document.querySelector('input[name=mode]:checked').value;
// Les choix « Supprimer » ne sont jamais mémorisés d'une ouverture à l'autre.
document.querySelectorAll('input[name=mode]').forEach(r => r.addEventListener('change', () => { if (mode() === 'map' || mode() === 'gpx') store.set('mode', mode()); refresh(); map.invalidateSize(); }));
const savedMode = document.querySelector(`input[name=mode][value="${store.get('mode') === 'gpx' ? 'gpx' : 'map'}"]`);
savedMode.checked = true;
const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
const zones = Intl.supportedValuesOf('timeZone');
$('zone').replaceChildren(...[...new Set([here, ...zones])].map(z => new Option(z.replaceAll('_', ' '), z)));
for (const id of ['place', 'altitude']) {
  $(id).value = (store.get(id) ?? store.get(id === 'place' ? 'addPlace' : 'addAltitude')) === false ? 'keep' : 'fill';
  $(id).addEventListener('change', () => { if ($(id).value !== 'remove') store.set(id, $(id).value === 'fill'); refresh(); });
}
for (const id of ['artist', 'copyright']) { $(id).value = store.get(id) ?? ''; $(id).addEventListener('input', () => { store.set(id, $(id).value.trim()); refresh(); }); }
for (const id of TEXTS) $(id + 'Remove').addEventListener('change', () => { $(id).disabled = $(id + 'Remove').checked; refresh(); });
$('caption').addEventListener('input', refresh);
$('gpx').addEventListener('change', async e => {
  const file = e.target.files[0]; if (!file) return;
  try {
    track = readGPX(await file.text());
    const f = t => new Date(t).toLocaleString('fr-FR', { timeZone: $('zone').value, dateStyle: 'short', timeStyle: 'short' });
    $('gpxInfo').textContent = `${track.length} points, du ${f(track[0].t)} au ${f(track[track.length - 1].t)}`;
  } catch (err) { track = null; $('gpxInfo').textContent = err.message; }
  refresh();
});

// --- Photos
$('pick').addEventListener('change', async e => {
  const files = [...e.target.files]; e.target.value = '';
  if (!files.length) return;
  busy = true; refresh();
  for (const [i, file] of files.entries()) {
    say(`Lecture ${i + 1} sur ${files.length}…`);
    const item = { file, info: null, note: '', state: '', copy: null };
    try { item.info = await inspect(file); } catch (err) { item.state = 'error'; item.note = 'Illisible : ' + err.message; }
    photos.push(item); list();
  }
  busy = false; say(''); refresh();
});
$('clear').addEventListener('click', () => { photos = []; shared = 0; list(); say(''); refresh(); });

const contents = info => { const l = Object.keys(LABELS).filter(k => info.has[k]).map(k => LABELS[k]); return l.length ? 'contient : ' + l.join(', ') : 'sans position ni autre info'; };
function list() {
  $('list').replaceChildren(...photos.map(p => {
    const li = document.createElement('li'), name = document.createElement('strong'), detail = document.createElement('span'), note = document.createElement('span');
    name.textContent = p.file.name;
    if (p.info) detail.textContent = [p.info.type, `${p.info.w} × ${p.info.h}`, mo(p.file.size), p.info.date ? p.info.date.replace(/^(\d+):(\d+):(\d+)/, '$3/$2/$1') : 'sans date', contents(p.info)].join(' · ');
    note.textContent = p.note; note.className = 'note ' + p.state;
    li.append(name, detail, note);
    if (p.info) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'alt small'; b.disabled = busy;
      b.textContent = p.copy ? 'Comparer avant et après' : 'Voir les métadonnées';
      b.setAttribute('aria-label', b.textContent + ' : ' + p.file.name);
      b.onclick = () => openMeta(p); li.append(b);
    }
    return li;
  }));
}
function say(text, error = false) { $('status').textContent = text; $('status').classList.toggle('error', error); }
const ready = () => photos.filter(p => p.copy);
function refresh() {
  keepAwake(busy);
  document.querySelectorAll('#list button').forEach(b => { b.disabled = busy; });
  $('mapPane').hidden = mode() !== 'map'; $('gpxPane').hidden = mode() !== 'gpx';
  $('replaceRow').hidden = mode() === 'keep' || mode() === 'remove';
  $('modeInfo').textContent = mode() === 'keep' ? 'La position des photos ne change pas.'
    : mode() === 'remove' ? 'La position et l’altitude seront supprimées des copies.' + ($('place').value !== 'remove' ? ' La ville et le pays resteront s’ils sont déjà dans la photo : pour les effacer aussi, choisissez Supprimer dans Compléments.' : '') : '';
  $('altitude').disabled = mode() === 'remove';
  const usable = photos.some(p => p.info), needs = mode() === 'map' ? !point : mode() === 'gpx' ? !track : false;
  const other = $('place').value !== 'keep' || $('altitude').value !== 'keep' || TEXTS.some(id => $(id + 'Remove').checked || $(id).value.trim());
  const idle = mode() === 'keep' && !other;
  $('run').disabled = busy || !usable || needs || idle;
  $('hint').textContent = !usable ? 'Ajoutez d’abord des photos.' : needs ? (mode() === 'map' ? 'Placez la croix sur la carte ou cherchez une adresse.' : 'Choisissez un fichier GPX.') : idle ? 'Choisissez au moins une information à ajouter ou à supprimer.' : '';
  $('pick').disabled = busy; $('clear').disabled = busy || !photos.length;
  const done = ready(), from = shared < done.length ? shared : 0, to = Math.min(from + BATCH, done.length);
  $('share').disabled = $('download').disabled = busy || !done.length;
  $('share').textContent = done.length > BATCH ? `Enregistrer ${from + 1} à ${to} sur ${done.length}` : 'Partager et enregistrer';
}

$('run').addEventListener('click', async () => {
  busy = true; shared = 0; refresh();
  const lookup = createLookup(), todo = photos.filter(p => p.info), current = mode();
  const text = {}, asked = { gps: current === 'remove', altitude: current === 'remove' || $('altitude').value === 'remove', place: $('place').value === 'remove' };
  for (const id of TEXTS) { asked[id] = $(id + 'Remove').checked; text[id] = asked[id] ? '' : $(id).value.trim(); }
  const fill = { place: $('place').value === 'fill' && !asked.gps, altitude: $('altitude').value === 'fill' && !asked.gps };
  const suffix = asked.gps ? '-sans-gps' : current === 'keep' ? '-modif' : '-gps';
  const clock = (Number($('clock').value) || 0) * 1000, gap = (Number($('gap').value) || 10) * 60000, fixed = point;
  const counts = { ok: 0, kept: 0 };
  for (const p of todo) { p.copy = null; p.note = ''; p.state = ''; }
  for (const [i, p] of todo.entries()) {
    say(`Photo ${i + 1} sur ${todo.length}…`);
    try {
      let target = null;
      const moving = current === 'map' || current === 'gpx', keep = moving && p.info.point && !$('replace').checked;
      if (moving && !keep) {
        if (current === 'map') target = fixed;
        else {
          const t = captureTime(p.info.date, p.info.offset, $('zone').value);
          if (t == null) throw new Error('Pas de date de prise de vue.');
          target = locate(track, t + clock, gap);
          if (!target) throw new Error('Hors de la trace GPX.');
        }
      }
      if (target && asked.altitude) target = { ...target, ele: null };
      const where = asked.gps ? null : target ?? p.info.point;
      const altitude = fill.altitude && where && where.ele == null ? await lookup.altitude(where) : null;
      const place = fill.place && where && (target || !p.info.has.place) ? await lookup.place(where) : null;
      // On ne supprime que ce qui existe, pour ne pas créer de copie inutile.
      const remove = Object.fromEntries(Object.keys(asked).map(k => [k, asked[k] && p.info.has[k]]));
      const removed = Object.keys(remove).filter(k => remove[k]);
      if (!target && altitude == null && !place && !removed.length && !Object.values(text).some(Boolean)) {
        p.note = Object.values(asked).some(Boolean) ? 'Rien à supprimer ni à ajouter' : keep ? 'Position déjà présente, rien à ajouter' : 'Rien à ajouter';
        p.state = 'kept'; counts.kept++; list(); continue;
      }
      const out = await write(p.file, p.info, { point: target, text, place, altitude, remove, suffix });
      p.copy = out.copy; p.state = 'ok'; counts.ok++;
      const parts = [target ? 'Localisée' : keep ? 'Position existante conservée' : 'Modifiée'];
      if (removed.length) parts.push('supprimé : ' + removed.map(k => LABELS[k]).join(', '));
      if (out.extras && place) parts.push([place.city, place.region, place.country].filter(Boolean).join(', '));
      const z = target?.ele ?? (out.extras ? altitude : null);
      if (z != null) parts.push(Math.round(z) + ' m');
      parts.push(mo(out.copy.size));
      if (!out.extras && (place || altitude != null)) parts.push('infos complémentaires non écrites');
      p.note = parts.join(' · ');
    } catch (err) { p.state = 'error'; p.note = err?.message ?? String(err); }
    list();
  }
  busy = false; refresh();
  let end = `${counts.ok} photo(s) prête(s) sur ${todo.length}.`;
  if (counts.kept) end += ` ${counts.kept} inchangée(s).`;
  if (lookup.down('place')) end += ' Ville et pays indisponibles.';
  if (lookup.down('altitude')) end += ' Altitude indisponible.';
  say(end, counts.ok + counts.kept < todo.length);
});

$('share').addEventListener('click', async () => {
  const done = ready(), from = shared < done.length ? shared : 0, files = done.slice(from, from + BATCH).map(p => p.copy);
  if (!navigator.canShare?.({ files })) { say('Partage impossible ici : utilisez Télécharger.', true); return; }
  try { await navigator.share({ files }); shared = from + files.length; refresh(); }
  catch (e) { if (e.name !== 'AbortError') say('Erreur de partage : ' + e.message, true); }
});
$('download').addEventListener('click', async () => {
  for (const p of ready()) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(p.copy); a.download = p.copy.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    await new Promise(r => setTimeout(r, 400));
  }
});
// --- Aide
const openBox = box => { box.showModal(); box.scrollTop = 0; document.documentElement.classList.add('locked'); };
for (const box of document.querySelectorAll('dialog')) {
  box.querySelector('.bar button').addEventListener('click', () => box.close());
  box.addEventListener('click', e => { if (e.target === box) box.close(); }); // toucher en dehors ferme la fenêtre
  box.addEventListener('close', () => document.documentElement.classList.remove('locked'));
}
$('help').addEventListener('click', () => openBox($('helpBox')));

// --- Métadonnées d'une photo
let viewing = 0;
async function openMeta(p) {
  const id = ++viewing, body = $('metaBody');
  $('metaTitle').textContent = p.file.name; body.textContent = 'Lecture…'; openBox($('metaBox'));
  try {
    const before = await readAll(p.file), after = p.copy ? await readAll(p.copy) : null;
    if (id === viewing) render(body, before, after);
  } catch (e) { if (id === viewing) body.textContent = 'Lecture impossible : ' + (e?.message ?? e); }
}

document.querySelectorAll('.version').forEach(e => { e.textContent = 'Version ' + version; });
refresh(); map.invalidateSize();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
