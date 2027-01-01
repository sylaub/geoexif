// Regroupe ExifTool (npm exiftool-vendored.pl) en un seul fichier compressé : taille de l'index, index JSON, contenus.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
const root = 'node_modules/exiftool-vendored.pl/bin', files = [];
const walk = dir => { for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
  const p = `${dir}/${e.name}`;
  if (e.isDirectory()) { if (e.name !== 'Lang') walk(p); } else if (!/\.pod$|Geolocation\.dat$/.test(p)) files.push([p, fs.readFileSync(path.join(root, p))]);
} };
walk('/lib');
// Signaux inconnus de l'interpréteur WebAssembly : sans cela, chaque appel affiche un avertissement.
const script = fs.readFileSync(root + '/exiftool', 'utf8'), quiet = script.replace(/^\$SIG\{(INT|CONT)\}.*$/gm, '');
if (script.match(/^\$SIG\{(INT|CONT)\}.*$/gm)?.length !== 2) throw new Error('Signaux : le script ExifTool a changé, à vérifier.');
files.push(['/exiftool', Buffer.from(quiet)]);
files.sort((a, b) => (a[0] < b[0] ? -1 : 1));
const index = Buffer.from(JSON.stringify(Object.fromEntries(files.map(([p, b]) => [p, b.length])))), size = Buffer.alloc(4);
size.writeUInt32LE(index.length);
const { version } = JSON.parse(fs.readFileSync(path.dirname(root) + '/package.json')), name = `../exiftool-${version.replace(/\.0$/, '')}.bin`;
fs.writeFileSync(name, zlib.gzipSync(Buffer.concat([size, index, ...files.map(f => f[1])]), { level: 9 }));
console.log(name, files.length, 'fichiers', fs.statSync(name).size, 'octets');
