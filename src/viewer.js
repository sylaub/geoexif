// Affichage de toutes les métadonnées d'une photo, avec comparaison avant / après.
const NAMES = { Make: 'Marque', Model: 'Appareil', LensModel: 'Objectif', LensID: 'Objectif', DateTimeOriginal: 'Date de prise de vue', CreateDate: 'Date de création',
  ModifyDate: 'Date de modification', OffsetTimeOriginal: 'Fuseau de prise de vue', OffsetTime: 'Fuseau', ExposureTime: 'Temps de pose', FNumber: 'Ouverture', ISO: 'Sensibilité ISO',
  FocalLength: 'Focale', FocalLengthIn35mmFormat: 'Focale équivalente 35 mm', ExposureCompensation: 'Correction d’exposition', Flash: 'Flash', WhiteBalance: 'Balance des blancs',
  MeteringMode: 'Mesure de la lumière', ExposureProgram: 'Programme d’exposition', Orientation: 'Orientation', Software: 'Logiciel', CreatorTool: 'Logiciel de création',
  GPSLatitude: 'Latitude', GPSLongitude: 'Longitude', GPSLatitudeRef: 'Latitude nord ou sud', GPSLongitudeRef: 'Longitude est ou ouest', GPSAltitude: 'Altitude',
  GPSAltitudeRef: 'Référence d’altitude', GPSPosition: 'Position', GPSDateStamp: 'Date GPS', GPSTimeStamp: 'Heure GPS', GPSDateTime: 'Date et heure GPS', GPSImgDirection: 'Direction de prise de vue',
  GPSSpeed: 'Vitesse', GPSVersionID: 'Version GPS', City: 'Ville', State: 'Région', 'Province-State': 'Région', Country: 'Pays', 'Country-PrimaryLocationName': 'Pays', CountryCode: 'Code du pays',
  Artist: 'Auteur', Creator: 'Auteur', 'By-line': 'Auteur', Copyright: 'Copyright', Rights: 'Copyright', CopyrightNotice: 'Copyright', ImageDescription: 'Description', Description: 'Description',
  'Caption-Abstract': 'Description', ImageWidth: 'Largeur', ImageHeight: 'Hauteur', ImageSize: 'Dimensions', Megapixels: 'Mégapixels', FileType: 'Format', MIMEType: 'Type MIME', ColorSpace: 'Espace de couleur',
  Rating: 'Note', Subject: 'Mots-clés', Keywords: 'Mots-clés', SerialNumber: 'Numéro de série', ThumbnailImage: 'Vignette' };
const GROUPS = { GPS: 'EXIF · Position', ExifIFD: 'EXIF · Prise de vue', IFD0: 'EXIF · Image', IFD1: 'EXIF · Vignette', IPTC: 'IPTC', File: 'Fichier', Composite: 'Valeurs calculées' };
const ORDER = ['GPS', 'XMP-exif', 'XMP-photoshop', 'XMP-iptcCore', 'IPTC', 'ExifIFD', 'IFD0', 'XMP-dc'];
const title = g => GROUPS[g] ?? (g.startsWith('XMP-') ? 'XMP · ' + g.slice(4) : g.startsWith('ICC') ? 'Profil de couleur · ' + g : g);
// Détails internes du fichier qui bougent à chaque écriture : visibles dans la liste, pas dans les changements.
const technical = (g, t) => g === 'Composite' || g === 'File' || t === 'XMPToolkit' || t === 'GPSVersionID' || t === 'ApplicationRecordVersion' || t === 'CurrentIPTCDigest' || /(Offset|Start|DataSize)$/.test(t);

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
function show(v) {
  if (v == null || v === '') return '(vide)';
  if (Array.isArray(v)) return v.map(x => show(x)).join(', ');
  if (typeof v === 'object') return Object.entries(v).map(([k, x]) => `${NAMES[k] ?? k} : ${show(x)}`).join(' ; ');
  const s = String(v), b = /^\(Binary data (\d+) bytes/.exec(s);
  return b ? `données binaires (${Number(b[1]).toLocaleString('fr-FR')} octets)` : s;
}
const split = key => { const p = key.split(':'); return { group: p[0], tag: p[1], copy: p.length > 2 }; };
function label(key) {
  const { tag, copy } = split(key), box = el('span', 'tag', (NAMES[tag] ?? tag) + (copy ? ' (doublon)' : ''));
  if (NAMES[tag] && NAMES[tag] !== tag) box.append(el('small', '', tag));
  return box;
}
export function changes(before, after) {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(k => { const { group, tag } = split(k); return !technical(group, tag) && show(before[k] ?? '') !== show(after[k] ?? ''); })
    .map(k => ({ key: k, from: before[k], to: after[k], kind: !(k in before) ? 'Ajouté' : !(k in after) ? 'Supprimé' : 'Modifié' }));
}
const rank = g => { const i = ORDER.indexOf(g); return i < 0 ? ORDER.length + (g === 'File' || g === 'Composite' || g.startsWith('ICC') ? 1 : 0) : i; };
function full(data) {
  const groups = new Map();
  for (const k of Object.keys(data)) { const { group } = split(k); if (!groups.has(group)) groups.set(group, []); groups.get(group).push(k); }
  return [...groups].sort((a, b) => rank(a[0]) - rank(b[0])).map(([g, keys]) => {
    const d = el('details'); d.open = g === 'GPS';
    d.append(el('summary', '', `${title(g)} (${keys.length})`));
    const list = el('dl');
    for (const k of keys) { const dt = el('dt'); dt.append(label(k)); list.append(dt, el('dd', '', show(data[k]))); }
    d.append(list); return d;
  });
}
function diff(list) {
  const box = el('div', 'changes');
  box.append(el('h3', '', list.length ? `Changements (${list.length})` : 'Aucun changement'));
  for (const c of [...list].sort((a, b) => rank(split(a.key).group) - rank(split(b.key).group))) {
    const row = el('div', 'change'), head = el('div', 'head');
    head.append(label(c.key), el('span', 'badge ' + { Ajouté: 'add', Supprimé: 'del', Modifié: 'mod' }[c.kind], c.kind));
    row.append(head, el('small', '', title(split(c.key).group)));
    if (c.kind !== 'Ajouté') row.append(el('div', 'old', 'Avant : ' + show(c.from)));
    if (c.kind !== 'Supprimé') row.append(el('div', 'new', 'Après : ' + show(c.to)));
    box.append(row);
  }
  return box;
}
export function render(target, before, after) {
  if (!after) { target.replaceChildren(el('p', '', 'Contenu actuel de la photo. Après le traitement, vous pourrez comparer ici avec la copie.'), ...full(before)); return; }
  const list = el('div'), tabs = el('div', 'modes'), pick = which => {
    list.replaceChildren(...full(which === 'before' ? before : after));
    for (const b of tabs.children) b.setAttribute('aria-pressed', String(b.dataset.which === which));
  };
  for (const [which, text] of [['before', 'Avant'], ['after', 'Après']]) { const b = el('button', 'tab', text); b.type = 'button'; b.dataset.which = which; b.onclick = () => pick(which); tabs.append(b); }
  target.replaceChildren(diff(changes(before, after)), el('h3', '', 'Toutes les métadonnées'), tabs, list);
  pick('after');
}
