// Lecture et écriture avec ExifTool (WebAssembly), entièrement sur l'appareil.
import { parseMetadata, writeMetadata } from '@uswriting/exiftool';
let wasm = null;
function engine() {
  wasm ??= (async () => {
    const r = await fetch('exiftool.bin');
    if (!r.ok) throw new Error('Moteur introuvable (' + r.status + ').');
    return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  })();
  wasm.catch(() => { wasm = null; });
  return wasm;
}
const load = async () => new Response(await engine(), { headers: { 'Content-Type': 'application/wasm' } });
// -q -q masque les simples avertissements (la bibliothèque les prend pour des échecs) ; les erreurs restent signalées.
const QUIET = ['-q', '-q'];
const TAGS = [...QUIET, '-json', '-n', '-G1', '-FileType', '-MIMEType', '-ImageWidth', '-ImageHeight', '-ExifIFD:DateTimeOriginal',
  '-ExifIFD:OffsetTimeOriginal', '-GPS:GPSLatitude', '-GPS:GPSLongitude', '-GPS:GPSLatitudeRef', '-GPS:GPSLongitudeRef',
  '-GPS:GPSAltitude', '-XMP-exif:GPSLatitude', '-XMP-exif:GPSLongitude', '-XMP-photoshop:City', '-XMP-photoshop:Country', '-IPTC:City'];

export async function inspect(file) {
  const out = await parseMetadata(file, { args: TAGS, transform: JSON.parse, fetch: load });
  if (!out.success) throw new Error(out.error);
  const r = out.data[0], short = {};
  for (const [k, v] of Object.entries(r)) short[k.split(':').pop()] ??= v;
  const sign = (v, ref, neg) => v == null ? null : String(ref ?? '').toUpperCase().startsWith(neg) ? -Math.abs(v) : v;
  const lat = sign(r['GPS:GPSLatitude'], r['GPS:GPSLatitudeRef'], 'S') ?? r['XMP-exif:GPSLatitude'] ?? null;
  const lon = sign(r['GPS:GPSLongitude'], r['GPS:GPSLongitudeRef'], 'W') ?? r['XMP-exif:GPSLongitude'] ?? null;
  return { type: short.FileType, mime: short.MIMEType, w: short.ImageWidth, h: short.ImageHeight,
    date: r['ExifIFD:DateTimeOriginal'] ?? null, offset: r['ExifIFD:OffsetTimeOriginal'] ?? null,
    point: lat == null || lon == null ? null : { lat, lon, ele: r['GPS:GPSAltitude'] ?? null },
    named: Boolean(r['XMP-photoshop:City'] ?? r['XMP-photoshop:Country'] ?? r['IPTC:City']) };
}

function positionTags(p) {
  const tags = { 'EXIF:GPSLatitude': Math.abs(p.lat), 'EXIF:GPSLatitudeRef': p.lat >= 0 ? 'N' : 'S',
    'EXIF:GPSLongitude': Math.abs(p.lon), 'EXIF:GPSLongitudeRef': p.lon >= 0 ? 'E' : 'W',
    // Le XMP doit donner la même position : Photos peut le lire en priorité.
    'XMP-exif:GPSLatitude': p.lat, 'XMP-exif:GPSLongitude': p.lon,
    // L'altitude de l'ancien lieu ne vaut plus rien : elle est effacée, puis réécrite si on la connaît.
    'EXIF:GPSAltitude': '', 'EXIF:GPSAltitudeRef': '', 'XMP-exif:GPSAltitude': '', 'XMP-exif:GPSAltitudeRef': '' };
  if (p.ele == null) return tags;
  for (const k of Object.keys(tags)) if (k.includes('Altitude')) delete tags[k];
  return { ...tags, ...altitudeTags(p.ele) };
}
const altitudeTags = z => ({ 'EXIF:GPSAltitude#': Math.abs(z), 'EXIF:GPSAltitudeRef#': z >= 0 ? 0 : 1,
  'XMP-exif:GPSAltitude#': Math.abs(z), 'XMP-exif:GPSAltitudeRef#': z >= 0 ? 0 : 1 });
const placeTags = p => ({ 'XMP-photoshop:City': p.city ?? '', 'XMP-photoshop:State': p.region ?? '',
  'XMP-photoshop:Country': p.country ?? '', 'XMP-iptcCore:CountryCode': p.code ?? '' });
function textTags(t) {
  const tags = {};
  if (t.artist) tags['EXIF:Artist'] = tags['XMP-dc:Creator'] = t.artist;
  if (t.copyright) tags['EXIF:Copyright'] = tags['XMP-dc:Rights'] = t.copyright;
  if (t.caption) tags['EXIF:ImageDescription'] = tags['XMP-dc:Description'] = t.caption;
  return tags;
}

async function attempt(file, before, tags, point) {
  const out = await writeMetadata(file, tags, { args: QUIET, fetch: load });
  if (!out.success) throw new Error(out.error);
  const name = file.name.replace(/(\.[^.]+)?$/, (_, ext) => '-gps' + (ext ?? ''));
  const copy = new File([out.data], name, { type: before.mime || file.type, lastModified: file.lastModified });
  // Relecture : on ne garde la copie que si la position y est et si le reste n'a pas bougé.
  const after = await inspect(copy);
  if (after.w !== before.w || after.h !== before.h || after.date !== before.date) throw new Error('La copie ne correspond pas à l’original.');
  if (point && !(after.point && Math.abs(after.point.lat - point.lat) < 1e-4 && Math.abs(after.point.lon - point.lon) < 1e-4)) throw new Error('La position n’a pas été écrite.');
  return copy;
}
// Écrit tout ; si les infos complémentaires posent problème, réécrit sans elles.
export async function write(file, before, { point, text, place, altitude }) {
  const base = { ...(point ? positionTags(point) : {}), ...textTags(text) };
  const extra = { ...(altitude != null ? altitudeTags(altitude) : {}), ...(place ? placeTags(place) : {}) };
  const merged = { ...base };
  for (const k of Object.keys(extra)) delete merged[k.replace('#', '')];
  Object.assign(merged, extra);
  if (Object.keys(extra).length) {
    try { return { copy: await attempt(file, before, merged, point), extras: true }; }
    catch (e) { if (!Object.keys(base).length) throw e; }
  }
  return { copy: await attempt(file, before, base, point), extras: false };
}
