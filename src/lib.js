// Fonctions pures : coordonnées, dates, GPX.
export function coordinates(text) {
  const t = text.trim();
  const m = (t.includes('.') ? t : t.replace(/(\d),(\d)/g, '$1.$2')).match(/-?\d+(?:\.\d+)?/g);
  if (!m || m.length !== 2) return null;
  let [lat, lon] = m.map(Number);
  if (/\d[^A-Z]*S/i.test(t)) lat = -Math.abs(lat);
  if (/\d[^A-Z]*[WO]/i.test(t)) lon = -Math.abs(lon);
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon, ele: null } : null;
}

function zoneOffset(utc, zone) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric',
    month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
    .formatToParts(utc).map(x => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - utc;
}
// Date EXIF « 2026:12:25 22:18:10 » -> millisecondes UTC. L'offset du fichier prime sur le fuseau choisi.
export function captureTime(date, offset, zone) {
  const m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(date ?? '');
  if (!m) return null;
  const local = Date.UTC(m[1], m[2] - 1, m[3], m[4], m[5], m[6]);
  const o = /^([+-])(\d\d):?(\d\d)$/.exec((offset ?? '').trim());
  if (o) return local - (o[1] === '-' ? -1 : 1) * (Number(o[2]) * 60 + Number(o[3])) * 60000;
  const first = local - zoneOffset(local, zone);
  return local - zoneOffset(first, zone);
}

export function readGPX(text) {
  const xml = new DOMParser().parseFromString(text, 'application/xml');
  if (xml.getElementsByTagName('parsererror').length) throw new Error('GPX illisible.');
  const child = (n, name) => [...n.children].find(c => c.localName === name)?.textContent.trim();
  const points = [...xml.getElementsByTagNameNS('*', 'trkpt')].map(n => {
    const ele = child(n, 'ele');
    return { t: Date.parse(child(n, 'time') ?? ''), lat: Number(n.getAttribute('lat') ?? NaN), lon: Number(n.getAttribute('lon') ?? NaN),
      ele: ele ? Number(ele) : null };
  }).filter(p => [p.t, p.lat, p.lon].every(Number.isFinite)).sort((a, b) => a.t - b.t);
  if (!points.length) throw new Error('Ce GPX ne contient aucun point horodaté.');
  return points;
}
// Position interpolée ; null si la photo est à plus de maxGap ms du point le plus proche.
export function locate(points, t, maxGap) {
  const pick = p => ({ lat: p.lat, lon: p.lon, ele: Number.isFinite(p.ele) ? p.ele : null });
  const first = points[0], last = points[points.length - 1];
  if (t <= first.t) return first.t - t <= maxGap ? pick(first) : null;
  if (t >= last.t) return t - last.t <= maxGap ? pick(last) : null;
  let lo = 0, hi = points.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (points[mid].t <= t) lo = mid; else hi = mid; }
  const a = pick(points[lo]), b = pick(points[hi]), before = t - points[lo].t, after = points[hi].t - t;
  if (Math.min(before, after) > maxGap) return null;
  const k = before + after ? before / (before + after) : 0, mix = (x, y) => x + (y - x) * k;
  return { lat: mix(a.lat, b.lat), lon: mix(a.lon, b.lon), ele: a.ele != null && b.ele != null ? mix(a.ele, b.ele) : a.ele ?? b.ele };
}
