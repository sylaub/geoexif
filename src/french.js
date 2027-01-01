// Noms et valeurs en français. Base : traductions d'ExifTool (fr.json), corrigées et complétées ici.
let dict = {};
export const setDictionary = d => { dict = d; };
const NAMES = { Make: 'Marque', Model: 'Appareil', UniqueCameraModel: 'Modèle exact', LensMake: 'Marque de l’objectif', LensModel: 'Objectif', LensID: 'Objectif', Lens: 'Objectif', LensInfo: 'Caractéristiques de l’objectif', LensType: 'Type d’objectif', LensSerialNumber: 'Numéro de série de l’objectif',
  DateTimeOriginal: 'Date de prise de vue', CreateDate: 'Date de numérisation', ModifyDate: 'Date de modification', DateCreated: 'Date de création', MetadataDate: 'Date des métadonnées', OffsetTimeOriginal: 'Fuseau de prise de vue', OffsetTime: 'Fuseau de modification', OffsetTimeDigitized: 'Fuseau de numérisation',
  SubSecTimeOriginal: 'Fraction de seconde', SubSecTimeDigitized: 'Fraction de seconde (numérisation)', SubSecTime: 'Fraction de seconde (modification)', SubSecDateTimeOriginal: 'Date de prise de vue précise', SubSecCreateDate: 'Date de numérisation précise', SubSecModifyDate: 'Date de modification précise',
  ExposureTime: 'Temps de pose', ShutterSpeed: 'Vitesse', ShutterSpeedValue: 'Vitesse d’obturation', FNumber: 'Ouverture', Aperture: 'Ouverture', ApertureValue: 'Valeur d’ouverture', MaxApertureValue: 'Ouverture maximale', ISO: 'Sensibilité ISO', SensitivityType: 'Type de sensibilité', FocalLength: 'Focale',
  FocalLengthIn35mmFormat: 'Focale équivalente 35 mm', FocalLength35efl: 'Focale équivalente 35 mm', ScaleFactor35efl: 'Coefficient de focale', ExposureCompensation: 'Correction d’exposition', ExposureProgram: 'Programme d’exposition', ExposureMode: 'Mode d’exposition', BrightnessValue: 'Luminance', LightValue: 'Indice de lumination',
  Flash: 'Flash', WhiteBalance: 'Balance des blancs', MeteringMode: 'Mesure de la lumière', LightSource: 'Source de lumière', SceneCaptureType: 'Type de scène', SceneType: 'Origine de l’image', SensingMethod: 'Type de capteur', CustomRendered: 'Traitement de l’image', Contrast: 'Contraste', Saturation: 'Saturation', Sharpness: 'Netteté',
  SubjectDistanceRange: 'Distance du sujet', DigitalZoomRatio: 'Zoom numérique', FileSource: 'Source du fichier', ColorSpace: 'Espace de couleur', ExifVersion: 'Version EXIF', FlashpixVersion: 'Version Flashpix', FOV: 'Angle de champ', CircleOfConfusion: 'Cercle de confusion', HyperfocalDistance: 'Distance hyperfocale', DOF: 'Profondeur de champ',
  FilmMode: 'Simulation de film', DynamicRange: 'Plage dynamique', Orientation: 'Orientation', Software: 'Logiciel', CreatorTool: 'Logiciel de création', SerialNumber: 'Numéro de série', InternalSerialNumber: 'Numéro de série interne', OwnerName: 'Propriétaire', ShutterCount: 'Nombre de déclenchements',
  GPSLatitude: 'Latitude', GPSLongitude: 'Longitude', GPSLatitudeRef: 'Hémisphère', GPSLongitudeRef: 'Côté du méridien', GPSAltitude: 'Altitude', GPSAltitudeRef: 'Référence d’altitude', GPSPosition: 'Position', GPSDateStamp: 'Date GPS', GPSTimeStamp: 'Heure GPS', GPSDateTime: 'Date et heure GPS',
  GPSImgDirection: 'Direction de prise de vue', GPSImgDirectionRef: 'Référence de direction', GPSSpeed: 'Vitesse de déplacement', GPSSpeedRef: 'Unité de vitesse', GPSVersionID: 'Version GPS', GPSHPositioningError: 'Précision horizontale', GPSDestBearing: 'Cap vers le sujet', GPSDestBearingRef: 'Référence du cap',
  City: 'Ville', State: 'Région', 'Province-State': 'Région', Country: 'Pays', 'Country-PrimaryLocationName': 'Pays', CountryCode: 'Code du pays', 'Country-PrimaryLocationCode': 'Code du pays', Location: 'Lieu-dit', 'Sub-location': 'Lieu-dit', LocationCreated: 'Lieu de prise de vue', LocationShown: 'Lieu montré',
  Artist: 'Auteur', Creator: 'Auteur', 'By-line': 'Auteur', XPAuthor: 'Auteur', Copyright: 'Copyright', Rights: 'Copyright', CopyrightNotice: 'Copyright', ImageDescription: 'Description', Description: 'Description', 'Caption-Abstract': 'Description', Title: 'Titre', Headline: 'Titre', Rating: 'Note', Subject: 'Mots-clés', Keywords: 'Mots-clés', UserComment: 'Commentaire',
  ImageWidth: 'Largeur', ImageHeight: 'Hauteur', ExifImageWidth: 'Largeur', ExifImageHeight: 'Hauteur', ImageSize: 'Dimensions', Megapixels: 'Mégapixels', FileType: 'Format', FileTypeExtension: 'Extension', MIMEType: 'Type MIME', ExifByteOrder: 'Ordre des octets', BitsPerSample: 'Bits par couleur', ColorComponents: 'Composantes de couleur',
  EncodingProcess: 'Encodage', YCbCrSubSampling: 'Sous-échantillonnage couleur', YCbCrPositioning: 'Position des couleurs', XResolution: 'Résolution horizontale', YResolution: 'Résolution verticale', ResolutionUnit: 'Unité de résolution', ComponentsConfiguration: 'Ordre des composantes', CompressedBitsPerPixel: 'Bits par pixel',
  InteropIndex: 'Interopérabilité', InteropVersion: 'Version d’interopérabilité', ThumbnailImage: 'Vignette', ThumbnailLength: 'Taille de la vignette', ThumbnailOffset: 'Emplacement de la vignette', XMPToolkit: 'Outil XMP', Compression: 'Compression', JFIFVersion: 'Version JFIF',
  ShutterType: 'Type d’obturateur', GrainEffectRoughness: 'Effet de grain', GrainEffectSize: 'Taille du grain', ColorChromeEffect: 'Effet Color Chrome', ColorChromeFXBlue: 'Effet Color Chrome bleu', PictureMode: 'Mode de prise de vue', AFMode: 'Zone de mise au point', SequenceNumber: 'Numéro dans la série', WhiteBalanceFineTune: 'Réglage fin de la balance des blancs',
  FocusWarning: 'Contrôle de la mise au point', BlurWarning: 'Alerte de flou', ExposureWarning: 'Contrôle de l’exposition', HighlightTone: 'Hautes lumières', ShadowTone: 'Ombres', AutoISO: 'ISO automatique', 'ActiveD-Lighting': 'D-Lighting actif', VibrationReduction: 'Réduction de vibration', AFPointsUsed: 'Collimateurs utilisés', PrimaryAFPoint: 'Collimateur principal',
  ColorPrimaries: 'Couleurs primaires', ColorProfiles: 'Profils de couleur', MatrixCoefficients: 'Matrice de couleur', TransferCharacteristics: 'Courbe de transfert', VideoFullRangeFlag: 'Plage de valeurs complète' };
const VALUES = { On: 'Activé', Off: 'Désactivé', Yes: 'Oui', No: 'Non', None: 'Aucun', none: 'aucun', Auto: 'Automatique', Manual: 'Manuel', Normal: 'Normal', Standard: 'Standard', Unknown: 'Inconnu', High: 'Élevé', Low: 'Faible', Hard: 'Fort', Soft: 'Doux', Strong: 'Fort', Weak: 'Faible', Medium: 'Moyen', Uncalibrated: 'Non calibré', inches: 'pouces', cm: 'cm',
  North: 'Nord', South: 'Sud', East: 'Est', West: 'Ouest', 'True North': 'Nord géographique', 'Magnetic North': 'Nord magnétique', 'km/h': 'km/h', 'Above Sea Level': 'Au-dessus du niveau de la mer', 'Below Sea Level': 'Sous le niveau de la mer', 'Digital Camera': 'Appareil photo numérique', 'Directly photographed': 'Photographiée directement',
  'Aperture-priority AE': 'Priorité à l’ouverture', 'Shutter speed priority AE': 'Priorité à la vitesse', 'Program AE': 'Automatique programmé', 'Multi-segment': 'Multizone', 'Center-weighted average': 'Moyenne à prépondérance centrale', Spot: 'Spot', 'Off, Did not fire': 'Désactivé, non déclenché', 'No Flash': 'Pas de flash', Fired: 'Déclenché',
  'One-chip color area': 'Capteur couleur', 'Horizontal (normal)': 'Horizontale (normale)', 'Rotate 90 CW': 'Pivotée de 90° vers la droite', 'Rotate 270 CW': 'Pivotée de 90° vers la gauche', 'Rotate 180': 'Retournée (180°)', Landscape: 'Paysage', Portrait: 'Portrait', Night: 'Nuit', Macro: 'Macro', Close: 'Proche', Distant: 'Éloigné', Fine: 'Fin',
  'Little-endian (Intel, II)': 'Petit-boutiste (Intel)', 'Big-endian (Motorola, MM)': 'Gros-boutiste (Motorola)', Centered: 'Centré', 'Co-sited': 'Cosité', Custom: 'Personnalisé', 'JPEG (old-style)': 'JPEG', 'Baseline DCT, Huffman coding': 'JPEG standard', 'Good': 'Bon', 'OK': 'Correct', Enabled: 'Activé', Disabled: 'Désactivé', Single: 'Vue par vue', Continuous: 'Rafale',
  Mechanical: 'Mécanique', Electronic: 'Électronique', 'Electronic Front Curtain': 'Premier rideau électronique', 'Single Point': 'Point unique', Zone: 'Zone', FINE: 'Fine', NORMAL: 'Normale', BASIC: 'Basique', sRGB: 'sRGB', 'Blur Warning': 'Risque de flou', 'Out of focus': 'Floue', 'Bad exposure': 'Mauvaise exposition' };
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined;
// Nom inconnu : on sépare au moins les mots de « AFFineTuneAdj ».
const words = t => t.replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').replace(/_/g, ' ');
export function name(tag) {
  const d = own(dict, tag), t = own(NAMES, tag) ?? ((Array.isArray(d) ? d[0] : d) || null);
  return t ? { text: t[0].toUpperCase() + t.slice(1), known: true } : { text: words(tag), known: false };
}
const DATES = /^(\d{4}):(\d\d):(\d\d)(?: (\d\d:\d\d(?::\d\d)?)(\.\d+)?(Z|[+-]\d\d:\d\d)?)?$/;
const number = s => s.replace(/(\d)\.(\d)/g, '$1,$2');
export function value(tag, v) {
  if (v == null || v === '') return '(vide)';
  if (Array.isArray(v)) return v.map(x => value(tag, x)).join(', ');
  if (typeof v === 'object') return Object.entries(v).map(([k, x]) => `${name(k).text} : ${value(k, x)}`).join(' ; ');
  const s = String(v), bin = /^\(Binary data (\d+) bytes/.exec(s), date = DATES.exec(s);
  if (bin) return `données binaires (${Number(bin[1]).toLocaleString('fr-FR')} octets)`;
  if (date) return `${date[3]}/${date[2]}/${date[1]}${date[4] ? ' à ' + date[4] + (date[5] ?? '').replace('.', ',') + (date[6] ? ` (UTC${date[6] === 'Z' ? '' : date[6]})` : '') : ''}`;
  const d = own(dict, tag), t = own(VALUES, s) ?? (Array.isArray(d) ? own(d[1], s) : undefined);
  if (t) return t;
  if (/^GPS(Latitude|Longitude)$/.test(tag) && /^-?\d/.test(s)) return String(Number(parseFloat(s).toFixed(6)));
  if (tag === 'ImageSize') return s.replace('x', ' × ');
  if (/^(LightValue|ScaleFactor35efl|Megapixels)$/.test(tag)) return number(s);
  if (tag === 'FocalLength35efl') return number(/equivalent: ([\d.]+ mm)/.exec(s)?.[1] ?? s);
  if (tag === 'WhiteBalanceFineTune') return s.replace('Red', 'Rouge').replace('Blue', 'Bleu');
  if (/^(ExposureTime|ShutterSpeed|ShutterSpeedValue)$/.test(tag)) return number(s) + ' s';
  if (/^(FNumber|Aperture|ApertureValue|MaxApertureValue)$/.test(tag)) return 'f/' + number(s);
  if (/^(ExposureCompensation|BrightnessValue)$/.test(tag)) return number(s) + ' IL';
  if (/^-?[\d.]+ (mm|m|deg|MB|kB)\b/.test(s)) return number(s).replace(' deg', '°').replace('35 mm equivalent', 'équivalent 35 mm').replace(/ ?Above Sea Level/, '').replace(/(.*) Below Sea Level/, '-$1');
  return s;
}
