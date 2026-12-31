# Gamera

**De la boxe à jouer avec ses vrais poings, devant une simple caméra.** Rien à installer, rien à acheter.

**[Jouer](https://ippokun69.github.io/Gamera/)** (Chrome, sur téléphone Android ou sur PC avec une webcam)

![Le menu de Gamera](decor/titre.jpg)

## Le jeu

- **Arcade** : le combat pour s'amuser. Tes coups, blocages et esquives remplissent une jauge de rage ; pleine, tu lèves les deux poings et tes gants prennent feu. Un dernier coup à placer l'envoie voler. Cinq adversaires à la suite, chacun avec son super coup à éviter ; au tapis, on se relève en frappant vite. Et une note à la fin.
- **Entraînement** : libre, l'adversaire ne riposte pas et l'écran dit quel coup a été compris, ou pourquoi un geste n'a pas compté ; ou guidé, pour apprendre tes coups à l'IA.

Sur l'accueil, on choisit aussi avec quoi jouer : la caméra, la caméra et les Joy-Con, une manette, ou le doigt sur téléphone.

## Pour jouer

| | Téléphone | PC |
|---|---|---|
| Où le poser | Debout, à hauteur de ventre | Webcam en haut de l'écran |
| Recul | Environ 2 m | 2 à 3 m |
| Joy-Con | Non | Facultative |
| Sans caméra | Au doigt | Manette (Xbox, ou les deux Joy-Con) |

Il faut que ta tête, tes épaules et tes poings restent dans l'image, dans une pièce éclairée. Pour l'avoir comme une appli : « Installer l'appli » dans les réglages. Il marche alors sans connexion après un premier lancement.

## Ta caméra reste chez toi

Les images sont lues dans ton navigateur et ne quittent jamais ton appareil. Le jeu peut envoyer des mesures (des points du corps, jamais d'image), et seulement si tu cliques pour le faire.

## Dernières versions

**106** : on frappe depuis sa position. Baissé, les coups vont au corps ; penché, la tête reste possible, et le boxeur ne se relève plus avant de frapper. Nouvel uppercut au corps, dans les flancs (LB et RB à la manette). Tête ou corps se décide par une probabilité. Deux coups très rapprochés gardent un petit écart à l'écran.

**105.92** : à la caméra, un poignet que la caméra perd un instant et une main levée à la tempe pendant une attaque ne comptent plus comme des coups, et une garde montée juste à temps protège, même après une frappe. Échauffement de 40 s avant la première partie d'arcade devant la caméra. Un seul moteur de reconnaissance (`reconnaissance.js`) pour le combat, l'entraînement et l'analyse de vidéo. Le jeu garde 20 parties au lieu de 5.

**105.91** : avec les Joy-Con, la caméra corrige le nom du coup comme à la caméra seule, et un coup « au corps » attend un instant avant de partir.

## Pour les développeurs

Modules JavaScript servis tels quels, sans compilation. Affichage : three.js. Détection : MediaPipe, dans le navigateur. Le rôle de chaque fichier est dans [`CLAUDE.md`](CLAUDE.md), l'origine et la licence de chaque élément dans [`LICENCES.md`](LICENCES.md).

Pour l'essayer sur son ordinateur :

```bash
python3 -m http.server 8000
```

Puis ouvrir `http://localhost:8000`. La caméra demande `localhost` ou une adresse en `https`.
