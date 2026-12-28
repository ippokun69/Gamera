# Gamera

**De la boxe à jouer avec ses vrais poings, devant une simple caméra.** Rien à installer, rien à acheter.

**[Jouer](https://ippokun69.github.io/Gamera/)** (Chrome, sur téléphone Android ou sur PC avec une webcam)

![Le menu de Gamera](decor/titre.jpg)

## Le jeu

- **Arcade** : le combat pour s'amuser. Tes coups, blocages et esquives remplissent une jauge de rage ; pleine, tu lèves les deux poings et tes gants prennent feu. Un dernier coup à placer l'envoie voler. Cinq adversaires à la suite, chacun avec son super coup à éviter ; au tapis, on se relève en frappant vite. Et une note à la fin.
- **Boxe** : le même ring, plus réaliste. Trois rounds contre un adversaire en 3D qui attaque, se protège et finit par lire tes habitudes. Directs, crochets, uppercuts, à la tête ou au corps ; gardes, esquives et contres. Trois adversaires : le cogneur, le contreur, le technicien.
- **Rythme** : le bon coup au bon moment, en musique, avec un coach qui montre les gestes.

## Pour jouer

| | Téléphone | PC |
|---|---|---|
| Où le poser | Debout, à hauteur de ventre | Webcam en haut de l'écran |
| Recul | Environ 2 m | 2 à 3 m |
| Joy-Con | Non | Facultative |

Il faut que ta tête, tes épaules et tes poings restent dans l'image, dans une pièce éclairée. Pour l'avoir comme une appli : « Installer l'appli » dans les réglages. Il marche alors sans connexion après un premier lancement.

## Ta caméra reste chez toi

Les images sont lues dans ton navigateur et ne quittent jamais ton appareil. Le jeu peut envoyer des mesures (des points du corps, jamais d'image), et seulement si tu cliques pour le faire.

## Dernières versions

**102** : sans Joy-Con aussi, sur PC et sur téléphone, le personnage commence son geste dès que la main part, puis passe au bon coup. Si aucun coup ne vient, il revient doucement en garde.

**101** : avec les Joy-Con, chaque frappe sentie compte, même en enchaînant vite ; le personnage part tout de suite et choisit le bon coup en route. Nouveau dans l'Atelier : « Entraîner l'IA », le jeu demande des coups et on lui signale ses ratés.

**100** : le mode Arcade (rage, « Finis-le ! », cinq adversaires et leurs super coups, se relever, note). Et deux essais pour les bras dans « Moi en 3D », sur PC, coupés au départ. « Essai poings » regarde la grosseur et l'orientation des poings ; « Essai coup reconnu » tend le bras quand un direct est reconnu.

## Pour les développeurs

Modules JavaScript servis tels quels, sans compilation. Affichage : three.js. Détection : MediaPipe, dans le navigateur. Le rôle de chaque fichier est dans [`CLAUDE.md`](CLAUDE.md), l'origine et la licence de chaque élément dans [`LICENCES.md`](LICENCES.md).

Pour l'essayer sur son ordinateur :

```bash
python3 -m http.server 8000
```

Puis ouvrir `http://localhost:8000`. La caméra demande `localhost` ou une adresse en `https`.
