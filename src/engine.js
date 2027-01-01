// ExifTool exécuté par Perl en WebAssembly : mémoire isolée, sans réseau ni accès aux fichiers de l'appareil.
import { MemoryFileSystem, ZeroPerl } from '@6over3/zeroperl-ts';
const PERL = 'exiftool.bin', EXIFTOOL = 'exiftool-13.69.bin';

async function download(name) {
  const r = await fetch(name);
  if (!r.ok) throw new Error('Moteur introuvable (' + r.status + ').');
  return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
let parts = null;
function files() {
  parts ??= Promise.all([download(PERL), download(EXIFTOOL)]);
  parts.catch(() => { parts = null; });
  return parts;
}
// Références faibles : la mémoire peut être rendue entre deux lots.
let perlRef = null, diskRef = null, out = '', err = '';
const decoder = new TextDecoder(), text = s => (typeof s === 'string' ? s : decoder.decode(s));
async function start() {
  const perl = perlRef?.deref(), disk = diskRef?.deref();
  if (perl && disk) return { perl, disk };
  const [wasm, pack] = await files(), fresh = new MemoryFileSystem({ '/': '' });
  const size = new DataView(pack).getUint32(0, true), index = JSON.parse(decoder.decode(new Uint8Array(pack, 4, size)));
  let at = 4 + size;
  for (const [path, length] of Object.entries(index)) { fresh.addFile(path, new Uint8Array(pack, at, length)); at += length; }
  const engine = await ZeroPerl.create({ fileSystem: fresh, stdout: s => { out += text(s); }, stderr: s => { err += text(s); },
    fetch: async () => new Response(wasm, { headers: { 'Content-Type': 'application/wasm' } }) });
  perlRef = new WeakRef(engine); diskRef = new WeakRef(fresh);
  return { perl: engine, disk: fresh };
}
async function run(file, args, output) {
  const { perl, disk } = await start();
  // Nom neutre : celui de la photo n'est jamais transmis à ExifTool.
  const input = '/photo.' + (/\.([a-z0-9]{1,5})$/i.exec(file.name)?.[1] ?? 'jpg');
  out = ''; err = '';
  await perl.reset();
  try {
    disk.addFile(input, file);
    const r = await perl.runFile('/exiftool', [...args, ...(output ? ['-o', output] : []), input]);
    perl.flush();
    if (!r.success || r.exitCode !== 0 || err.trim()) throw new Error(err.trim() || perl.getLastError() || 'Erreur inconnue.');
    if (!output) return out;
    const made = disk.lookup(output);
    if (made?.type !== 'file') throw new Error('Copie introuvable.');
    return made.content;
  } finally { for (const p of [input, output]) if (p) try { disk.removeFile(p); } catch { /* déjà absent */ } }
}
// Une seule instance : les appels passent l'un après l'autre.
let turn = Promise.resolve();
const alone = job => { const p = turn.then(job); turn = p.catch(() => {}); return p; };
export const read = (file, args) => alone(async () => JSON.parse(await run(file, args))[0]);
export const change = (file, args, tags) => alone(() => run(file, [...args, ...Object.entries(tags).map(([t, v]) => `-${t}=${v}`)], '/copie.tmp'));
