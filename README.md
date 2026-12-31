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

**105.9** : les Joy-Con commandent le menu dès leur connexion. Si l'une refuse de s'ouvrir, le jeu réessaie quelques secondes ; ensuite, A lance le jeu. À la caméra, un direct à la tête parti d'une main basse n'est plus pris pour un uppercut.

**105.8** : à la caméra, la main qui remonte après un coup au corps n'est plus prise pour un uppercut. Essai dans l'atelier, éteint au départ : « Autre main ». Juste après un coup, l'autre main ne compte alors que si son geste est franc.

**105.7** : la reconnaissance des coups est réentraînée. À la caméra, le tri des coups et un retour un peu plus lent sont allumés au départ ; le tri compare aussi les deux mains et ne perd plus un coup qui suit de près, et un poing monté vers la tête n'est plus pris pour un coup au corps. Les deux se règlent dans l'atelier. Une Joy-Con qui perd le signal laisse la caméra décider pour cette main. Essai dans l'atelier : « Enchaînements », pour rattraper un direct discret juste avant un autre coup et garder ton rythme.

## Pour les développeurs

Modules JavaScript servis tels quels, sans compilation. Affichage : three.js. Détection : MediaPipe, dans le navigateur. Le rôle de chaque fichier est dans [`CLAUDE.md`](CLAUDE.md), l'origine et la licence de chaque élément dans [`LICENCES.md`](LICENCES.md).

Pour l'essayer sur son ordinateur :

```bash
python3 -m http.server 8000
```

Puis ouvrir `http://localhost:8000`. La caméra demande `localhost` ou une adresse en `https`.
