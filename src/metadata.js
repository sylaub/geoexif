// Lecture et écriture avec ExifTool (WebAssembly), entièrement sur l'appareil.
import { parseMetadata as parseRaw, writeMetadata as writeRaw } from '@uswriting/exiftool';
// La bibliothèque partage une seule instance : les appels passent l'un après l'autre.
let turn = Promise.resolve();
const alone = fn => (...args) => { const job = turn.then(() => fn(...args)); turn = job.catch(() => {}); return job; };
const parseMetadata = alone(parseRaw), writeMetadata = alone(writeRaw);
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
// Toutes les balises où chaque info peut se trouver : elles servent à la détecter et à la supprimer.
const FIELDS = {
  altitude: ['GPS:GPSAltitude', 'GPS:GPSAltitudeRef', 'XMP-exif:GPSAltitude', 'XMP-exif:GPSAltitudeRef'],
  place: ['XMP-photoshop:City', 'XMP-photoshop:State', 'XMP-photoshop:Country', 'XMP-iptcCore:CountryCode', 'XMP-iptcCore:Location',
    'IPTC:City', 'IPTC:Sub-location', 'IPTC:Province-State', 'IPTC:Country-PrimaryLocationName', 'IPTC:Country-PrimaryLocationCode',
    'XMP-iptcExt:LocationCreated', 'XMP-iptcExt:LocationShown'],
  artist: ['IFD0:Artist', 'IFD0:XPAuthor', 'XMP-dc:Creator', 'XMP-tiff:Artist', 'IPTC:By-line'],
  copyright: ['IFD0:Copyright', 'XMP-dc:Rights', 'XMP-tiff:Copyright', 'IPTC:CopyrightNotice'],
  caption: ['IFD0:ImageDescription', 'XMP-dc:Description', 'XMP-tiff:ImageDescription', 'IPTC:Caption-Abstract']
};
const XMP_GPS = ['GPSLatitude', 'GPSLongitude', 'GPSAltitude', 'GPSAltitudeRef', 'GPSDateTime', 'GPSImgDirection', 'GPSImgDirectionRef',
  'GPSSpeed', 'GPSSpeedRef', 'GPSTrack', 'GPSTrackRef', 'GPSDestLatitude', 'GPSDestLongitude', 'GPSDestBearing', 'GPSDestBearingRef',
  'GPSHPositioningError', 'GPSAreaInformation', 'GPSProcessingMethod', 'GPSMapDatum', 'GPSMeasureMode'].map(t => 'XMP-exif:' + t);
const TAGS = [...QUIET, '-a', '-struct', '-json', '-n', '-G1', '-FileType', '-MIMEType', '-ImageWidth', '-ImageHeight', '-ExifIFD:DateTimeOriginal',
  '-ExifIFD:OffsetTimeOriginal', '-GPS:GPSLatitude', '-GPS:GPSLongitude', '-GPS:GPSLatitudeRef', '-GPS:GPSLongitudeRef',
  '-XMP-exif:GPSLatitude', '-XMP-exif:GPSLongitude', '-XMP-exif:GPSDestLatitude', '-GPS:GPSDestLatitude',
  ...Object.values(FIELDS).flat().map(t => '-' + t)];

const filled = v => v != null && String(v).trim() !== '';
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
    has: { gps: lat != null || lon != null || r['GPS:GPSDestLatitude'] != null || r['XMP-exif:GPSDestLatitude'] != null,
      ...Object.fromEntries(Object.entries(FIELDS).map(([k, tags]) => [k, tags.some(t => !t.endsWith('Ref') && filled(r[t]))])) } };
}

// Toutes les métadonnées, valeurs lisibles, sauf les infos du fichier temporaire.
export async function readAll(file) {
  const out = await parseMetadata(file, { args: [...QUIET, '-json', '-a', '-struct', '-G1:4', '-c', '%.6f', '--System:all', '--ExifTool:all'], transform: JSON.parse, fetch: load });
  if (!out.success) throw new Error(out.error);
  const { SourceFile, ...raw } = out.data[0], data = {};
  // Clé « groupe:balise », numérotée seulement si la balise se répète dans le même groupe.
  for (const [k, v] of Object.entries(raw)) {
    const parts = k.split(':'), key = parts[0] + ':' + parts[parts.length - 1];
    let name = key, n = 2;
    while (name in data) name = key + ':' + n++;
    data[name] = v;
  }
  return data;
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
// Remplacer une info efface d'abord ses anciennes valeurs, où qu'elles soient.
const cleared = field => Object.fromEntries(FIELDS[field].map(t => [t, '']));
const placeTags = p => ({ ...cleared('place'), 'XMP-photoshop:City': p.city ?? '', 'XMP-photoshop:State': p.region ?? '',
  'XMP-photoshop:Country': p.country ?? '', 'XMP-iptcCore:CountryCode': p.code ?? '' });
function textTags(t) {
  const tags = {};
  if (t.artist) Object.assign(tags, cleared('artist'));
  if (t.copyright) Object.assign(tags, cleared('copyright'));
  if (t.caption) Object.assign(tags, cleared('caption'));
  if (t.artist) tags['IFD0:Artist'] = tags['XMP-dc:Creator'] = t.artist;
  if (t.copyright) tags['IFD0:Copyright'] = tags['XMP-dc:Rights'] = t.copyright;
  if (t.caption) tags['IFD0:ImageDescription'] = tags['XMP-dc:Description'] = t.caption;
  return tags;
}

function removalTags(remove) {
  const tags = {};
  if (remove.gps) for (const t of ['GPS:All', ...XMP_GPS]) tags[t] = '';
  for (const [k, list] of Object.entries(FIELDS)) if (remove[k]) for (const t of list) tags[t] = '';
  return tags;
}

async function attempt(file, before, tags, { point, remove, suffix }) {
  const out = await writeMetadata(file, tags, { args: QUIET, fetch: load });
  if (!out.success) throw new Error(out.error);
  const name = file.name.replace(/(\.[^.]+)?$/, (_, ext) => suffix + (ext ?? ''));
  const copy = new File([out.data], name, { type: before.mime || file.type, lastModified: file.lastModified });
  // Relecture : on ne garde la copie que si la position y est et si le reste n'a pas bougé.
  const after = await inspect(copy);
  if (after.w !== before.w || after.h !== before.h || after.date !== before.date) throw new Error('La copie ne correspond pas à l’original.');
  if (point && !(after.point && Math.abs(after.point.lat - point.lat) < 1e-4 && Math.abs(after.point.lon - point.lon) < 1e-4)) throw new Error('La position n’a pas été écrite.');
  for (const k of Object.keys(remove)) if (remove[k] && after.has[k]) throw new Error('Une information à supprimer est encore présente.');
  return copy;
}
// Écrit tout ; si les infos complémentaires posent problème, réécrit sans elles.
export async function write(file, before, { point, text, place, altitude, remove, suffix }) {
  const check = { point, remove, suffix };
  // Les suppressions font partie de la base : elles ne sont jamais abandonnées en silence.
  const base = { ...removalTags(remove), ...(point ? positionTags(point) : {}), ...textTags(text) };
  const extra = { ...(altitude != null ? altitudeTags(altitude) : {}), ...(place ? placeTags(place) : {}) };
  const merged = { ...base };
  for (const k of Object.keys(extra)) delete merged[k.replace('#', '')];
  Object.assign(merged, extra);
  if (Object.keys(extra).length) {
    try { return { copy: await attempt(file, before, merged, check), extras: true }; }
    catch (e) { if (!Object.keys(base).length) throw e; }
  }
  return { copy: await attempt(file, before, base, check), extras: false };
}
