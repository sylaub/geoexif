# GeoExif

Application web qui écrit la localisation et d'autres métadonnées dans des photos JPEG et HEIC, directement sur l'appareil.

- Site : https://sylaub.github.io/geoexif/
- Code source : dossier `src/`. Pour reconstruire `app.js` et `style.css` : `cd src && npm install && npm run build`.
- `exiftool.bin` : ExifTool en WebAssembly (`@6over3/zeroperl-ts` 1.0.10, fichier `zeroperl.wasm` compressé en gzip).
- Si `exiftool.bin` change, augmenter le numéro de `CACHE` dans `sw.js` (les autres fichiers se mettent à jour seuls).
- Services utilisés : OpenStreetMap (carte, adresses, villes) et IGN Géoplateforme (carte, altitude).
