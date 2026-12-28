# Gamera : consignes pour Claude

Jeu dans le navigateur (boxe et rythme) joué avec le corps devant une caméra, Joy-Con en option.
En ligne : https://ippokun69.github.io/Gamera/ (GitHub Pages, branche `main`). Pas d'étape de compilation : modules JS servis tels quels, three.js 0.160.0.

## Au début et à la fin d'une séance
- Le dépôt privé `gamera-donnees` contient `SUIVI.md` (où on en est, à faire, décisions), `GDD.md` (tout le jeu décrit) et `HISTORIQUE.md` (ce qui a changé à chaque version). Lire le suivi avant de commencer. S'il n'est pas dans la séance, demander à l'ajouter.
- À la fin : mettre à jour `SUIVI.md`, et `GDD.md` si une règle, un menu ou un mode a changé.

## Travailler avec l'auteur
- Réponses en français, courtes, avec des mots simples. Il ne code pas : expliquer les choix sans jargon.
- Il teste sur PC Windows (Chrome, écran 2560x1440, carte AMD, webcam, Joy-Con) et sur un téléphone Android en portrait, sans Joy-Con.
- Une seule étape du plan ouverte à la fois. Une nouvelle idée va dans la boîte à idées du plan, sauf s'il demande de la faire tout de suite.
- Dire honnêtement ce qui n'a pas pu être essayé en vrai.

## Règles à ne pas casser
- **Dépôt public** : aucun enregistrement de mouvements, aucune vidéo, aucune donnée personnelle. Seulement des animations dérivées et les nombres du modèle.
- Les images de la caméra ne quittent jamais l'appareil.
- Jouable avec une seule caméra ; la Joy-Con et la deuxième caméra restent facultatives.
- Licences compatibles avec une vente : tout ajout est noté dans `LICENCES.md`. Pas de vidéos d'autrui sans droits, pas de téléchargement YouTube.

## Publier une version
1. `bash outils/version.sh 89 90` : change le numéro partout (imports `?v=`, menu, cache de `sw.js`) puis vérifie. Un oubli fait servir un ancien fichier.
2. Nouveau fichier : l'ajouter à la liste de `sw.js`.
3. `README.md` : une à trois lignes dans « Dernières versions », et n'y garder que les trois dernières. Le détail (mesures, choix, pièges) va en haut de `HISTORIQUE.md`, dans le dépôt privé.
4. Essayer dans un navigateur, puis `bash outils/verifier.sh`, commit. Push sur `main` seulement quand l'auteur a dit oui pour cette version. Le jeu ouvert se met à jour au menu.

## Où est quoi
- `jeu.js` : boucle, écrans, modes. `duel.js` : règles du combat. `arcade.js` : mode Arcade, par-dessus ces règles (tout passe par `B.arcade`, la boxe ne doit pas changer). `defense.js`, `postures.js` : gardes et esquives. `zones.js` : contacts. `adversaires.js` : styles et lecture de l'adversaire. `rythme.js`, `coach.js` : mode Rythme.
- `detection.js` + `ia.js` (worker) : MediaPipe. `seconde.js`, `fusion3d.js`, `profondeur.js` : deuxième caméra et profondeur.
- `arbitre.js` : avec une Joy-Con, une poussée sentie est un coup et l'image donne le nom ; petite file d'attente. Le départ commun joué pendant l'hésitation est `hesiter` dans `acteur.js`. Sans Joy-Con, rien de tout ça ne joue : c'est `depart.js` (petit réseau) qui devine le départ à l'image, et `sentir` dans `acteur.js` qui avance le poing puis le ramène en douceur. Animation seulement, jamais un coup compté. `ecole.js` : « Entraîner l'IA » (`B.ecole` dans `duel.js` : l'adversaire ne riposte pas).
- `coups.js` : trouve les gestes et les juge avec `reseau.js` (deux réseaux : « est-ce un coup ? », « lequel ? »). `adapte.js` : s'ajuste au joueur, avec garde-fou. Il apprend en combat ; ce qu'il retient reste dans le navigateur du joueur.
- `calme.js` : filtre du personnage libre (« Moi en 3D », fin de combat) : il ne va vite que si l'image a vraiment bougé. Affichage seulement, jamais en combat.
- `avatar.js`, `modele.js`, `acteur.js`, `animations*.js`, `poses-boxe.js`, `film.js`, `bras.js`, `aimant.js`, `dosage.js`, `ring.js` : personnages 3D, animations, bras du joueur, caméra du ring.
- `poing.js` + `mains.js` (worker) : essais de « Moi en 3D », poing regardé et coup reconnu.
- `joycon.js` (WebHID), `navigation.js` (menus à la Joy-Con), `sons.js`, `partie.js` (enregistre les points d'un combat ; le joueur choisit de l'envoyer).
- `envoi.js` : « Envoi direct », range les mesures dans le dépôt privé du joueur avec sa clé GitHub. La clé reste dans le navigateur : ne jamais l'écrire dans un fichier, ni la demander dans le chat. Refuse un dépôt public.
- `analyse.html` / `analyse.js` : analyser une vidéo, la couper, nommer les coups. `analyses.js` : les analyses gardées dans le navigateur. `filmer.js` : filmer depuis cette page. `deux-cameras.*`, `joycon.html` : pages d'outils.

## Pièges connus
- **Miroir** : dans le jeu, x est déjà inversé (`x = 1 - brut`). La main gauche est le point 15 et apparaît à gauche. Les fichiers séance, combat et parties contiennent le x **déjà inversé** : ne pas refaire `1 - x`. Dans `gamera-analyse-1`, c'est le x d'origine. Cette erreur a faussé les mesures des versions 83 à 85.
- Cadence variable : environ 17 analyses par seconde sur le téléphone, 30 et plus sur PC. Tout seuil de temps doit la suivre.
- La profondeur de MediaPipe vue de face n'est pas fiable.
- WebHID n'existe pas sur le téléphone ; les rapports des Joy-Con arrivent parfois par paquets (voir `creerHorloge`).
- Mesurer la reconnaissance seulement sur des personnes, séances ou combats **cachés** au modèle.

## Tester sans caméra
`self.__iaTest = {bibli, wasm, modele}` défini avant le chargement remplace MediaPipe par un faux module (voir `detection.js`). Au clavier, le jeu se joue aussi sans caméra.

## Entraîner la reconnaissance
Les enregistrements et les scripts sont dans le dépôt privé `gamera-donnees`, jamais ici. Son `LISEZMOI.md` explique les commandes. Les envois du jeu arrivent dans son dossier `recus/`.
