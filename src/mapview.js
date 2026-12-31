// Carte : fonds, trace, photos numérotées et croix de placement.
import L from 'leaflet';
import { $, h, store } from './dom.js';

const ign = (layer, format) => L.tileLayer(`https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer}&STYLE=normal&FORMAT=${format}&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}`, { maxZoom: 19, attribution: '© IGN' });
const layers = { 'Carte (monde)': L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }),
  'Plan IGN': ign('GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2', 'image/png'), 'Photo aérienne IGN': ign('ORTHOIMAGERY.ORTHOPHOTOS', 'image/jpeg') };
const saved = store.get('view') ?? { lat: 43.2965, lon: 5.3698, zoom: 11 };
export const map = L.map('map', { keyboard: false, zoomControl: false }).setView([saved.lat, saved.lon], saved.zoom);
layers[layers[store.get('layer')] ? store.get('layer') : 'Carte (monde)'].addTo(map);
L.control.zoom({ position: 'topright', zoomInTitle: 'Zoomer', zoomOutTitle: 'Dézoomer' }).addTo(map);
L.control.layers(layers, null, { position: 'topright' }).addTo(map);
map.on('baselayerchange', e => store.set('layer', e.name));

const halo = L.polyline([], { color: '#fff', weight: 9, interactive: false }).addTo(map);
const line = L.polyline([], { color: '#1d7a4c', weight: 5, interactive: false }).addTo(map);
map.createPane('label').style.zIndex = 590; // sous les repères
const end = L.tooltip({ pane: 'label', permanent: true, direction: 'bottom', offset: [0, 14], className: 'end', interactive: false });
const pins = L.layerGroup().addTo(map);
let items = [], onPin = () => {}, placing = false, exact = null, onMove = () => {};

export function setTrack(points, label) {
  const ll = points ? points.map(p => [p.lat, p.lon]) : [];
  halo.setLatLngs(ll); line.setLatLngs(ll);
  if (ll.length) end.setLatLng(ll[ll.length - 1]).setContent(document.createTextNode(label).textContent).addTo(map); else end.remove();
}
// items : { n, lat, lon, kind, on, dim, photo }
export function setPins(list, handler) { items = list; onPin = handler; drawPins(); }
function drawPins() {
  pins.clearLayers();
  const groups = [];
  for (const it of items) {
    const p = map.latLngToLayerPoint([it.lat, it.lon]), g = groups.find(o => o.kind === it.kind && o.p.distanceTo(p) < 34);
    if (g) g.all.push(it); else groups.push({ p, kind: it.kind, lat: it.lat, lon: it.lon, all: [it] });
  }
  for (const g of groups) {
    const ns = g.all.map(i => i.n), run = ns.every((n, i) => !i || n === ns[i - 1] + 1);
    const text = ns.length === 1 ? ns[0] : run ? `${ns[0]}–${ns[ns.length - 1]}` : `${ns.length} photos`;
    const on = g.all.some(i => i.on), icon = L.divIcon({ className: `pin ${g.kind}${on ? ' on' : ''}${placing || g.all.every(i => i.dim) ? ' dim' : ''}`, html: h('span', {}, String(text)), iconSize: [44, 44] });
    const m = L.marker([g.lat, g.lon], { icon, keyboard: true, alt: 'Photo ' + ns.join(', '), zIndexOffset: on ? 1000 : 0 }).addTo(pins);
    m.getElement().setAttribute('aria-label', 'Photo ' + ns.join(', '));
    m.on('click', () => {
      if (placing) return;
      const spread = g.all.some(i => Math.abs(i.lat - g.lat) > 1e-6 || Math.abs(i.lon - g.lon) > 1e-6);
      if (spread && map.getZoom() < 19) map.fitBounds(g.all.map(i => [i.lat, i.lon]), { padding: [80, 80], maxZoom: 19 });
      else onPin(g.all.map(i => i.photo));
    });
  }
}
map.on('zoomend', drawPins);

export function fit() {
  const all = [...items.map(i => [i.lat, i.lon]), ...line.getLatLngs()];
  if (all.length) map.fitBounds(all, { paddingTopLeft: [34, 34], paddingBottomRight: [90, 50], maxZoom: 16, animate: false });
}
export const show = (p, zoom) => map.setView([p.lat, p.lon], zoom ?? Math.max(map.getZoom(), 14), { animate: false });

// --- Placement : le point retenu est sous la croix.
export function startPlacing(p, moved) {
  placing = true; exact = null; onMove = moved;
  for (const k of ['touchZoom', 'scrollWheelZoom', 'doubleClickZoom']) map.options[k] = 'center';
  $('cross').hidden = false; map.invalidateSize(false);
  if (p) show(p); drawPins(); onMove(centre());
}
export function stopPlacing() {
  placing = false; onMove = () => {};
  for (const k of ['touchZoom', 'scrollWheelZoom', 'doubleClickZoom']) map.options[k] = true;
  $('cross').hidden = true; map.invalidateSize(false); drawPins();
}
export function aim(p, zoom) { exact = p; show(p, zoom); onMove(centre()); }
export function centre() { if (exact) return exact; const c = map.getCenter().wrap(); return { lat: c.lat, lon: c.lng, ele: null }; }
map.on('dragstart', () => { exact = null; });
map.on('click', e => { if (!placing) return; const w = e.latlng.wrap(); exact = { lat: w.lat, lon: w.lng, ele: null }; map.panTo(e.latlng); onMove(exact); });
map.on('move', () => { if (placing) onMove(centre()); });
map.on('moveend', () => { const c = map.getCenter(); store.set('view', { lat: c.lat, lon: c.lng, zoom: map.getZoom() }); });
let size = '';
new ResizeObserver(() => { const s = $('map').clientWidth + 'x' + $('map').clientHeight; if (s !== size) { size = s; map.invalidateSize(false); } }).observe($('map'));
