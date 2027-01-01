# Licences

`reseau.js` a été entraîné, entre autres, avec des mesures calculées à partir des enregistrements du projet [shadow-box](https://github.com/teddycitrus/shadow-box).

MIT License

Copyright (c) 2026 teddycitrus

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.


## Poses de boxe 3D (`poses-boxe.js`)

Poses tirées des captures de boxe de la CMU Graphics Lab Motion Capture Database (http://mocap.cs.cmu.edu), sujets 13, 14, 15 et 17, d'après la conversion BVH de Bruce Hahne. Données libres d'usage pour la recherche et les projets commerciaux ; elles ne peuvent pas être revendues telles quelles.

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

## Modèle du boxeur (`modele/boxeur.glb`, `animations-boxe.js`)

Fourni par l'auteur du jeu. D'après les noms de ses matières (« MI_Superhero_Male »), le corps semble venir des « Universal Base Characters » de Quaternius, publiés sous licence CC0. Short, chaussures et animations de base : fournis avec le modèle. Coups au corps, esquives et enchaînements : dérivés de ces animations pour le jeu.

## Boxeur réaliste (`modele/boxeur-realiste.glb`)

Personnage créé par l'auteur du jeu dans Blender avec MPFB, l'outil de la communauté MakeHuman. Les éléments de base de MPFB (corps, cibles, matières fournies avec) sont en CC0 : https://static.makehumancommunity.org/about/license.html
À vérifier par l'auteur : peau, barbe ou cheveux pris dans un paquet ajouté à part peuvent être en CC-BY, et demandent alors de citer leur auteur.

## Gants des trois boxeurs (dans `modele/boxeur.glb`, `boxeur-pbr.glb` et `boxeur-realiste.glb`)

« boxing gloves » par ayumi ikeda (https://sketchfab.com/rxf10240), https://sketchfab.com/3d-models/boxing-gloves-9d244a5bfaf84ea398cff99154e99eab, licence CC-BY 4.0 (https://creativecommons.org/licenses/by/4.0/) : vente permise, à condition de citer l'auteur. Modifiés pour le jeu : logo de marque effacé, texture en gris teintée par le jeu, taille, miroir pour la main droite, accroche au squelette. Ils remplacent les gants fournis avec les modèles. Provisoires.

## Police (`polices/`)

Barlow Condensed, © 2017 The Barlow Project Authors, licence SIL Open Font License 1.1 : usage commercial permis, la police ne peut pas être vendue seule. https://github.com/jpt/barlow

## Décors (`decor/`)

- `salle-boxe.jpg` : « Basement Boxing Ring » de Sergej Majboroda, Poly Haven, licence CC0.
- `arene.jpg` : « Circus Arena » de Oliksiy Yakovlyev, Poly Haven, licence CC0, recomposée pour le jeu.
- `stade.jpg` : image fournie par l'auteur du jeu.

## Image du menu (`decor/titre.jpg`)

Capture du jeu lui-même.

## Bibliothèques, chargées depuis Internet et non copiées ici

- three.js 0.160.0, licence MIT.
- MediaPipe Tasks Vision 0.10.14 et Pose Landmarker (Google), licence Apache 2.0.

## Musique et sons

Fabriqués par le jeu lui-même (`sons.js`), sans fichier extérieur.
