// Services en ligne facultatifs : une panne renvoie null et ne bloque jamais l'écriture du GPS.
const wait = ms => new Promise(r => setTimeout(r, ms));
async function json(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(7000), credentials: 'omit' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
// OpenStreetMap (Nominatim) : 1 requête par seconde au maximum.
let last = 0, queue = Promise.resolve();
function nominatim(path) {
  const job = queue.then(async () => {
    await wait(Math.max(0, last + 1100 - Date.now()));
    last = Date.now();
    return json('https://nominatim.openstreetmap.org/' + path);
  });
  queue = job.catch(() => {});
  return job;
}
export async function searchAddress(query) {
  const list = await nominatim('search?format=jsonv2&limit=5&accept-language=fr&q=' + encodeURIComponent(query));
  return list.map(x => ({ label: x.display_name, lat: Number(x.lat), lon: Number(x.lon) }));
}
export function createLookup() {
  const cache = new Map(), failures = { place: 0, altitude: 0 };
  async function once(kind, key, job) {
    if (cache.has(kind + key)) return cache.get(kind + key);
    if (failures[kind] >= 2) return null; // service en panne : on n'insiste pas pendant ce lot
    try {
      const value = await job();
      failures[kind] = 0; cache.set(kind + key, value);
      return value;
    } catch { failures[kind]++; return null; }
  }
  return {
    down: kind => failures[kind] >= 2,
    // Environ 100 m suffisent pour trouver la ville : la position exacte n'est pas envoyée.
    place: p => once('place', p.lat.toFixed(3) + '/' + p.lon.toFixed(3), async () => {
      const a = (await nominatim(`reverse?format=jsonv2&zoom=14&accept-language=fr&lat=${p.lat.toFixed(3)}&lon=${p.lon.toFixed(3)}`)).address;
      if (!a) return null;
      const city = a.city ?? a.town ?? a.village ?? a.municipality ?? a.hamlet ?? null;
      const place = { city, region: a.state ?? a.region ?? null, country: a.country ?? null, code: a.country_code?.toUpperCase() ?? null };
      return place.city || place.country ? place : null;
    }),
    altitude: p => once('altitude', p.lat.toFixed(4) + '/' + p.lon.toFixed(4), async () => {
      const d = await json(`https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json?lon=${p.lon.toFixed(6)}&lat=${p.lat.toFixed(6)}&resource=ign_rge_alti_wld`);
      await wait(220); // IGN : 5 requêtes par seconde au maximum
      const z = d.elevations?.[0]?.z;
      return Number.isFinite(z) && z > -500 && z < 9000 ? z : null; // -99999 = pas de donnée
    })
  };
}
