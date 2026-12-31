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
| Sans caméra | Au doigt | Manette (Xbox) ou clavier |

Il faut que ta tête, tes épaules et tes poings restent dans l'image, dans une pièce éclairée. Pour l'avoir comme une appli : « Installer l'appli » dans les réglages. Il marche alors sans connexion après un premier lancement.

## Ta caméra reste chez toi

Les images sont lues dans ton navigateur et ne quittent jamais ton appareil. Le jeu peut envoyer des mesures (des points du corps, jamais d'image), et seulement si tu cliques pour le faire.

## Dernières versions

**105.2** : dans l'atelier, « Entraînement » réunit le mode guidé (entraîner l'IA) et un mode libre, sans riposte ni chrono, avec ou sans caméra. Sans caméra, on choisit le rythme des coups entre quatre, et on peut en changer sur place. Les parties sans caméra peuvent aussi être envoyées à étudier (boutons et coups).

**105.1** : plus d'image figée au début du combat devant la caméra. Corrections des menus à la manette et à la Joy-Con après un combat. Le bruit de fond de la salle est retiré, et quelques essais de l'atelier aussi.

**105** : sur PC, le jeu se joue aussi assis, à la manette (Xbox), sans caméra ; après une esquive, l'écran montre le coup à placer et son bouton. Sur téléphone, en jouant au doigt, on touche le cercle de l'attaque quand son anneau devient rouge pour esquiver ou bloquer.

## Pour les développeurs

Modules JavaScript servis tels quels, sans compilation. Affichage : three.js. Détection : MediaPipe, dans le navigateur. Le rôle de chaque fichier est dans [`CLAUDE.md`](CLAUDE.md), l'origine et la licence de chaque élément dans [`LICENCES.md`](LICENCES.md).

Pour l'essayer sur son ordinateur :

```bash
python3 -m http.server 8000
```

Puis ouvrir `http://localhost:8000`. La caméra demande `localhost` ou une adresse en `https`.
