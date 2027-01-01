# Gamera : consignes pour Claude

Jeu de boxe dans le navigateur, joué avec le corps devant une caméra, Joy-Con en option.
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

## Méthode : ne dépendre ni du moteur, ni du modèle (« engine-agnostic »)
Le jeu reste une page web pour l'instant, mais pourra être porté (PC, smartphone, autre moteur). Priorité au PC avec caméra ; le téléphone et les Joy-Con sont vérifiés à chaque version. Les modèles et animations actuels sont provisoires.
1. **Animations** : garder un fichier source complet de chaque nouvelle animation (squelette et rotations, `.fbx` ou `.glb`) dans le dépôt privé ; le jeu en tire sa version légère.
2. **Personnages** : un seul squelette de référence, noms d'os Unreal. Tout nouveau corps s'y adapte.
3. **Réglages** : durées, impacts, passages, tailles et zones de contact dans des fichiers de données, pas dans le code.
4. **Séparer** la reconnaissance, les règles du combat, le moteur d'animation et l'affichage. `moteur.js` ne connaît ni three.js, ni la caméra, ni la boxe.
5. **Sources** (`.blend`, textures d'origine) dans le dépôt privé, jamais seulement l'export.

## Un seul moteur de reconnaissance (demande de l'auteur, 31/12/2026)
`reconnaissance.js` décide de ce qui est un coup, pour tout le monde : combat, entraînement, échauffement, analyse de vidéo (`relire`), et les mesures du dépôt privé (`tests/retour/seances-cachees.mjs`, `robot/gamera/temoin.mjs`). Une correction se fait là, ou dans `coups.js`, `reseau.js`, `arbitre.js`. Jamais de règle de reconnaissance dans `jeu.js`, `analyse.js` ou un outil, et jamais de copie. `jeu.js` dit seulement ce qu'il fait d'un coup (`sur`). Un nouvel outil appelle `creerReconnaissance` (en direct) ou `relire` (images déjà enregistrées).

## Publier une version
1. `bash outils/version.sh 89 90` : change le numéro partout (imports `?v=`, menu, cache de `sw.js`) puis vérifie. Un oubli fait servir un ancien fichier.
2. Nouveau fichier : l'ajouter à la liste de `sw.js`.
3. `README.md` : une à trois lignes dans « Dernières versions », et n'y garder que les trois dernières. Le détail (mesures, choix, pièges) va en haut de `HISTORIQUE.md`, dans le dépôt privé.
4. Essayer dans un navigateur, puis `bash outils/verifier.sh`, commit. Push sur `main` seulement quand l'auteur a dit oui pour cette version. Le jeu ouvert se met à jour au menu.

## Où est quoi
- `jeu.js` : boucle, écrans, modes. `duel.js` : règles du combat. `arcade.js` : mode Arcade, par-dessus ces règles (tout passe par `B.arcade`, la boxe ne doit pas changer). Son envie d'attaquer est en données dans `arcade.js` : `attente`, `combos`, `suite`, `tempo`, `lit`, `punit` par adversaire, `COMBOS_ADV` pour tous ; `enchainer`, `relire` et `punir` dans `duel.js`. Ces données servent aussi en boxe ; rage, super coup et relève, non. `defense.js`, `postures.js` : gardes et esquives. `zones.js` : contacts. `adversaires.js` : styles et lecture de l'adversaire. L'accueil propose l'Arcade, la Boxe (`enArcade` faux, revenue en 106.7) et l'Entraînement ; `choisirRegles` règle le tout. En boxe, le joueur choisit un des cinq adversaires de l'arcade (`advVoulu`, `boxe` dans `ADVERSAIRES` : la part de sa force gardée) ; les styles d'`adversaires.js` ne servent plus qu'à l'entraînement.
- `detection.js` + `ia.js` (worker) : MediaPipe. `seconde.js`, `fusion3d.js`, `profondeur.js` : deuxième caméra et profondeur. La 2e caméra et « poses de départ » sont mises de côté (`DE_COTE` dans `jeu.js`).
- **Animation**, trois étages : `mouvements.js` (données : coups, impacts, phases, passages, couches), `moteur.js` (machine à états, ponts, mélange ; aucun nom de coup dedans), `acteur.js` (ajoute le corps du joueur, l'IK, les limites). Tout entre par `acteur.recevoir({quoi, cote, …})`, le même message pour caméra, Joy-Con et clavier. Ajouter un coup ou un passage : `mouvements.js` seulement. L'adversaire et le coach n'utilisent pas encore ce moteur.
- `arbitre.js` : avec une Joy-Con, une poussée sentie est un coup et l'image donne le nom ; petite file d'attente. Le départ commun joué pendant l'hésitation est l'intention `depart`, `ferme: true`. Sans Joy-Con, rien de tout ça ne joue : c'est `depart.js` (petit réseau) qui devine le départ à l'image, et la même intention avec `ferme: false` qui avance le poing puis le ramène en douceur. Animation seulement, jamais un coup compté. `ecole.js` : « Entraînement » (`B.ecole` dans `duel.js` : l'adversaire ne riposte pas), guidé (entraîner l'IA), échauffement (`PROGRAMMES.echauffement`, joué seul avant la première partie d'arcade à la caméra, puis `finEchauffement` lance le combat ; `c3c-echauffe`) ou libre (`enLibre()` dans `jeu.js`, rien n'est demandé ; à la caméra, `noterIgnore` dit pourquoi un geste n'a pas compté).
- Réglages des coups (atelier, tableau `ESSAIS` dans `jeu.js`, `REGLES` et `CHOIX` dans `reconnaissance.js`) : ★ est le choix du jeu, à changer avec `CHOIX` pour que tout le monde l'ait : « Tri des coups » (`TRI`, `creerAttente`, `memePoussee` dans `coups.js` ; `triVoulu` dans `jeu.js`) et « Retour des coups » (`RETOURS`, `vitesseRetour` dans `mouvements.js`). « Autre main » (`TRI.autre`, `sur`, éteint) : après un coup, l'autre main doit être franche. La main qui remonte d'un coup au corps est ignorée (`remonte`, `mou`). « Enchaînements » (`AVANT`, `faible`, `SUITE`, `quand` dans `coups.js`), `suite: 'rythme'` (★) : un direct discret juste avant un coup sûr de l'autre main est repêché, si son bras s'est vraiment avancé (`avancee`, `AVANT.tendu` ; `milieu` : le direct doux au milieu d'un enchaînement lent), et le coup part à l'écran un temps régulier après le geste. Une main qui change de place (bras le long du corps, puis à la tête, ou l'inverse) n'est pas un coup : `LEVE`, `passage`, `arrivee`. Tête ou corps : une probabilité, `CIBLE` et `cible` (`x.corps`), d'après l'avis de l'IA, la posture (`defense.D.bas`, `cote`) et la hauteur du poing ; logigramme dans `RECONNAISSANCE.md` du dépôt privé, à tenir à jour avec le code. `uppercut-corps` n'est pas dans les réseaux (`TYPES` reste à cinq) : c'est `cible` qui le nomme. Direct parti d'en bas : `DEDANS`, `dedans`, un poing resté en dedans de son épaule n'est ni un uppercut ni un crochet. Avec Joy-Con, `arbitre.js` corrige aussi le nom (`dedans`, `cible`) et un nom « corps » attend (`REGLES.corps`). Joy-Con qui coupe : `SIGNAL` et `joy.fiable` (`joycon.js`), l'image prend le relais pour cette main. Mesurer avec `tests/retour` du dépôt privé avant d'y toucher.
- Position : `defense.D.tient` (caméra) ou `touches_` donne `acteur.tient` ; le personnage reste baissé ou penché et frappe de là. Délai minimum entre deux coups à l'écran : `COMBOS` dans `mouvements.js` (« Posé »), file `B.retenus` dans `duel.js` (`B.vu` = coup reconnu, `B.der` = coup parti).
- Rythme des coups : `RYTHMES`, `REPERES`, `LIEN` et `dureesDe` dans `mouvements.js` ; `RYTHME_DEPART` est celui de départ (« Comme UFC 3 »). Seulement sans caméra ; « Aujourd'hui » ne passe pas par ce code. Un coup reçoit alors ses durées (`phases`), et un appui trop tôt attend dans `B.file`.
- `coups.js` : trouve les gestes et les juge avec `reseau.js` (deux réseaux : « est-ce un coup ? », « lequel ? »). `adapte.js` : s'ajuste au joueur, avec garde-fou. Il apprend en combat ; ce qu'il retient reste dans le navigateur du joueur. Le profil du joueur s'apprend en arrière-plan (`preparer`) : jamais d'un bloc pendant un combat.
- Entrées des réseaux : 45 nombres ; 28 de plus sont prêts pour l'extension du bras (`extension` dans `coups.js`, portée par `v.z`), lus seulement par un réseau entraîné avec eux. `SAUT` : un poignet qui saute une image est remis à sa place, et une main que la caméra ne voit pas n'est pas un coup. `TEMPE` : pendant une attaque à la tête, une main levée à la tempe est une garde. `defense.D.vraie` : la garde vue à l'image, même pendant un coup ; c'est elle qui compte à l'impact, `posture` n'est que l'affichage.
- `calme.js` : filtre du personnage libre (« Moi en 3D », fin de combat) : il ne va vite que si l'image a vraiment bougé. Affichage seulement, jamais en combat.
- `avatar.js`, `modele.js`, `acteur.js`, `animations*.js`, `poses-boxe.js`, `film.js`, `bras.js`, `aimant.js`, `dosage.js`, `ring.js` : personnages 3D, animations, bras du joueur, caméra du ring.
- `manette.js` : manette classique (Gamepad API), boutons des coups en données ; écarte les Joy-Con. `G.input` vaut `cam`, `key` (clavier ou doigt) ou `manette`. Le choix de l'accueil est `commande` (`cam`, `joy`, `manette`, `key`) ; hors `joy`, les capteurs des Joy-Con sont coupés pendant le jeu : passer par `sent(c)` et `poussee(c,t)`, pas par `joy.actif`. `creerPaire` : les deux Joy-Con vues comme une manette. Sans caméra, gardes et esquives passent par `touches_` et `esquiver` dans `jeu.js` ; au doigt, `duel.toucher` dit si le cercle de l'attaque est touché. `pads.js` : les deux joysticks dessinés sur le téléphone (esquive, garde) ; `suivreManette` les lit comme ceux de la manette, mêmes règles.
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
