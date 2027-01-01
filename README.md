# GeoExif

Application web qui écrit la localisation et d'autres métadonnées dans des photos JPEG et HEIC, directement sur l'appareil.

- Site : https://sylaub.github.io/geoexif/
- Code source : dossier `src/`. Pour reconstruire `app.js` et `style.css` : `cd src && npm install && npm run build`.
- `exiftool.bin` : ExifTool en WebAssembly (`@6over3/zeroperl-ts` 1.0.10, fichier `zeroperl.wasm` compressé en gzip).
- `exiftool-13.69.bin` : ExifTool (npm `exiftool-vendored.pl`), regroupé par `npm run pack`. Pour le mettre à jour : changer la version dans `package.json`, lancer `npm install && npm run pack`, puis reporter le nouveau nom dans `src/engine.js` et `sw.js`.
- Sécurité : suivre les notes de version d'ExifTool (mentions « Security update ») et les failles de Leaflet. L'app n'utilise ni `bindPopup` ni de texte externe dans `innerHTML`.
- Si `exiftool.bin` change, augmenter le numéro de `CACHE` dans `sw.js` (les autres fichiers se mettent à jour seuls).
- Services utilisés : OpenStreetMap (carte, adresses, villes) et IGN Géoplateforme (carte, altitude).
- Version : champ `version` de `src/package.json`, affiché dans l'app. L'augmenter à chaque publication (1.6.1 pour une correction, 1.7.0 pour une nouveauté) et annoncer le nouveau numéro.
- `fr.json` : traductions françaises tirées d'ExifTool (`Image::ExifTool::Lang::fr`, Phil Harvey et contributeurs, même licence que Perl). Corrections et ajouts dans `src/french.js`.
