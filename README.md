# Gamera

Boxe et rythme : deux jeux qui se jouent avec le corps, devant une simple webcam.
La caméra du téléphone (ou une webcam) repère le squelette du joueur grâce à
[MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) :
tout est calculé dans le navigateur, aucune image n'est envoyée.

## Comment jouer

- **Boxe** : frappe pour de vrai (directs, crochets, uppercuts), protège-toi et esquive.
- **Rythme** : donne le bon coup quand le rond arrive sur la cible.

Au clavier (pour tester) : A Z E R T et Q S D F G pour les coups, W X B pour esquiver, Espace pour la garde basse.

## Installation devant la télé

1. Ouvrir le site dans Chrome sur le téléphone et autoriser la caméra.
2. Poser le téléphone à l'horizontale sous la télé, caméra avant vers les joueurs.
3. Reculer de 2 à 3 m, corps entier visible (hanches comprises), pièce éclairée.
4. Diffuser l'écran du téléphone sur la télé.

## Installer comme une appli

Dans Chrome sur Android : bouton « Installer l’appli » dans le menu du jeu, ou menu ⋮ → « Ajouter à l’écran d’accueil ».
L’appli s’ouvre alors en plein écran, à l’horizontale, et marche hors ligne après un premier lancement.

## Fichiers

- `index.html` : la page et les écrans (menu, messages, fin de partie)
- `style.css` : l'apparence
- `jeu.js` : le jeu (écrans, modes, dessin) et la traduction des mouvements en commandes
- `detection.js` : la caméra et MediaPipe
- `manifest.webmanifest`, `sw.js`, `icons/` : l’appli installable (PWA) et le fonctionnement hors ligne

## Recalibration continue

Le repère du joueur suit lentement sa position (environ 1,5 s) : un enfant qui dérive sans s'en rendre compte
reste dans son couloir. On change de couloir en faisant un **pas** rapide à gauche ou à droite.
La taille du torse est réajustée en continu selon la distance au téléphone (largeur des épaules).

## Réglages de la détection (dans `jeu.js`)

Tout est mesuré sur les épaules, par rapport à la hauteur du torse mesurée à la calibration :

- changement de couloir (mode position, par défaut) : épaules décalées de plus de 0,28 torse par rapport au centre ; le centre se recale très lentement quand on reste au milieu
- changement de couloir (mode pas) : pas rapide de plus de 0,3 torse
- saut : épaules qui montent de plus de 0,12 torse, ou qui montent vite (plus de 1,6 torse par seconde)
- accroupi : épaules qui descendent de plus de 0,35 torse

## Version 16 : monstres à taper et labo de détection
- **Monstres violets** sur la route : un coup de poing (bras tendu vite vers l'avant) les met K.-O. quand ils arrivent près de toi, dans ton couloir. Au clavier : touche X. Sur téléphone : toucher l'écran.
- **Labo de détection** (bouton du menu) : squelette en grand et liste des gestes reconnus en direct, avec un compteur pour chacun : couloir gauche/milieu/droite, saut, accroupi, coup de poing gauche/droit, main gauche/droite levée, deux bras en l'air, buste penché à gauche/droite.

## Version 17 : mode enfant
Bouton « Joueur : adulte / enfant » dans le menu. En mode enfant :
- il faut se décaler plus franchement et rester 0,1 s dans le couloir pour que ça compte ; sauts et accroupis demandent aussi un geste plus net ;
- le centre reste fixe pendant toute la partie (3 repères au sol, à environ 35 cm, restent donc justes) ;
- une réglette en bas montre où se trouve l'enfant ;
- s'il va trop loin sur le côté, le jeu ralentit et une flèche lui dit de revenir.

## Version 18 : hystérésis partout
Chaque geste a deux seuils : un haut pour entrer, un bas pour sortir (tableau `SEUILS` dans `jeu.js`, adulte et enfant). Entre les deux, l'état ne change pas. Valable pour les couloirs, le saut, l'accroupi et l'alerte « trop loin ». Un état tenu plus de 2,5 s recale la hauteur, pour ne jamais rester bloqué.
- **Mode boxe** (`boxe.js`) : 60 secondes, cibles bleue (main gauche) ou rouge (main droite), à la tête ou au corps. Un coup est reconnu si le bras se tend vite (vu à plat ou en 3D grâce à `worldLandmarks`) ; il faut ramener le bras avant le coup suivant. Clavier : A/Z tête, Q/S corps.

## Version 19 : direct, crochet, uppercut
- `coups.js` suit la trajectoire du poignet et du coude (image + profondeur estimée en 3D), la découpe en gestes et la classe : direct à la tête, direct au corps, crochet, uppercut, pour chaque main.
- **Apprendre mes coups** : 3 répétitions de chaque coup par main, puis quelques secondes à bouger sans frapper. Le profil (adulte et enfant séparés) reste dans le navigateur, sous forme de nombres.
- Le labo affiche un journal des coups vus et ignorés, avec la raison.
- Clavier en boxe : A Z E R (gauche) et Q S D F (droite), dans l'ordre direct tête, direct corps, crochet, uppercut.

## Version 20 : coups moins sensibles, crochet au corps, apprentissage par vidéo
- Moteur de coups réécrit et mesuré sur 39 vrais coups filmés (projet shadow-box, voir `LICENCES.md`) : mesures à plat dans l'image, un seul coup par aller-retour, comparaison à des exemples réels. Bouton « Sensibilité des coups » : faible, normale, forte.
- Crochet à la tête ou au corps. Clavier : A Z E R T (gauche), Q S D F G (droite).
- **Apprendre avec une vidéo** : une vidéo par type de coup, filmée de face. Les gestes trouvés s'ajoutent aux exemples du joueur. Le fichier est lu dans le navigateur, sans envoi. Les types non appris utilisent les exemples de base.

## Version 21 : voir sa caméra
Bouton « Voir ma caméra » (touche V) : l'image de la caméra s'affiche derrière le squelette, dans la vignette du jeu, le labo et l'apprentissage. Elle n'est ni enregistrée ni envoyée.

## Version 23 : séance d'enregistrement
5 répétitions de chaque coup par main au bip, une série mélangée, puis 12 s à bouger sans frapper. Bilan par coup, profil amélioré sur demande, et fichier JSON (positions du squelette, sans image) pour régler le moteur.
- Couloirs : distance à parcourir réduite d'environ un tiers en adulte, un quart en enfant (hystérésis conservée).
- Profondeur estimée du poing affichée (cm devant l'épaule, rond plus grand et plus rouge), avec une vue de côté dans le labo. Affichage seulement : elle ne sert pas à juger les coups.
- Course : perspective plus douce, tapis de couleur et panneau d'action sur chaque obstacle, et grande consigne en haut pour le prochain obstacle du couloir.

## Version 24 : séance plus claire
Le modèle ne frappe qu'au signal, en même temps que le joueur : 2, 1, FRAPPE ! (vert + son aigu), puis En garde. Avant chaque série, le modèle montre le coup deux fois.
Une piste façon jeu de rythme montre les coups à venir : ils glissent vers le cercle, on frappe quand ils sont dedans.
Une couleur par type de coup, partout : direct tête jaune, direct corps orange, crochet tête bleu, crochet corps violet, uppercut rose. La lettre G ou D indique la main.

## Version 25 : garde de trois quarts
Les exemples de base sont aussi tournés de 30° de chaque côté. Sur 39 vrais coups rejoués dans 6 orientations (234 essais) : 175 du bon type, 11 en trop. En boxe, la calibration se fait en garde.

## Version 26 : moteur entraîné sur le joueur
- `coups.js` regarde tout le mouvement des deux mains autour de chaque pic de vitesse (0,4 s avant, 0,13 s après) et le compare aux exemples du joueur (régression à noyau, entraînée dans le navigateur).
- Mesuré sur une vraie séance (48 coups, chacun jugé sans avoir été appris) : 39 vus, 39 du bon type, 11 en trop ; ancien moteur : 26 justes, 77 en trop.
- « Charger une séance » apprend un fichier déjà enregistré. « Garde » : droitier (pied gauche devant) ou gaucher.
- Combat tolérant : la bonne main au bon moment touche toujours ; le geste est noté juste après (parfait, bien, presque, touché). Sur la séance de référence : 50 coups sur 50 touchent.

## Version 27 : avancée des poings (essai)
`poings.js` : calibration bras tendus puis en garde. La couleur du gant est lue automatiquement, sa taille à l'image donne une avancée de 0 à 100 %. Affichée et enregistrée dans la séance, pas encore utilisée pour juger les coups. Apprentissage par vidéo et profondeur de l'IA retirés.

## Version 28 : personnage 3D
`avatar.js` (three.js) : le personnage copie le joueur en miroir, de face et de côté, et ses gants s'allument quand un coup est reconnu. L'avancée des poings vient de la taille des gants ; sans gants elle est devinée. Les jambes ne suivent pas le joueur : elles s'adaptent seulement à la hauteur du buste.

## Version 29 : place aux tests
Mode enfant retiré. Menu rangé en « Tests » et « Réglages ». Test des gants dans l'écran du personnage 3D : positions demandées (garde, bras tendu, à moitié, main ouverte et fermée, directs rapides), tableau attendu / mesuré, et fichier à télécharger.

## Version 30 : meilleure capture
- « Régler la caméra » (automatique la première fois) : essaie 60 images par seconde et le modèle MediaPipe « heavy », garde ce que l'ordinateur suit, et signale les problèmes de lumière.
- Personnage 3D : longueurs des bras mesurées bras en croix, filtre adaptatif, regard, et jambes si genoux et chevilles sont visibles.
- Calibration : au moins 4 s pour se placer, attente de l'immobilité, puis 3, 2, 1.
- Joy-Con (Switch 1) par WebHID : main, moment et force des coups, vibration, mesures enregistrées dans les séances et le test des gants. Une frappe sentie par la Joy-Con mais pas jugée par la caméra compte comme « Touché ».

## Version 31 : fusion caméra + Joy-Con
`fusion.js` : orientation de chaque Joy-Con (gyroscope + pesanteur), direction de la caméra trouvée en comparant les deux mouvements, puis avancée de la main par intégration. En simulation : 4 cm d'erreur moyenne, 14 cm sans les manettes. Le personnage 3D l'utilise (avancée et rotation des gants), et le moteur de coups aussi si, mesuré sur la séance, cela améliore la reconnaissance.

## Version 32 : mocap image + Joy-Con
`bras.js` : l'image donne la position à plat, la Joy-Con donne la direction de l'avant-bras (gyroscope et pesanteur), donc la profondeur. Calibration : bras en croix (longueurs), bras tendus avec les Joy-Con à la verticale, puis garde. Sans bon signal, la profondeur vient de la longueur apparente des bras. En simulation, erreur sur la profondeur de l'avant-bras (90 % des images) : 0,05 longueur d'avant-bras avec une Joy-Con bien reçue et calibrée, 0,20 avec l'image seule. L'ancienne méthode, qui additionnait les accélérations, est retirée : elle ne supportait pas les mesures perdues en Bluetooth. Le personnage 3D affiche le nombre de mesures reçues par seconde pour chaque manette. Même principe que SlimeVR Wrangler (suivre la rotation), sans reprise de son code.

## Version 33 : fluidité
L'IA tourne dans un worker (`ia.js`) et sur la carte graphique par défaut. L'affichage ne l'attend plus : sur une machine de test sans carte graphique, 60 images par seconde à l'écran au lieu de 12. Si l'IA reste trop lente, le jeu prend un modèle plus léger. L'heure de prise de vue de chaque image sert à l'accorder avec les Joy-Con. Les longueurs des bras se mesurent seules, par rapport au torse : la calibration garde seulement « bras tendus » puis « garde ». La rotation des épaules du personnage, inversée, est corrigée. `poings.js` (taille des gants) est retiré.

## Version 34 : contrôle des Joy-Con à la connexion
Dès que les deux manettes sont connectées, le jeu mesure pendant 5 secondes les mesures reçues, la part perdue en route (grâce au compteur de chaque rapport), les trous et la batterie, puis dit quoi faire. Un clic sur « Joy-Con connectées » refait le contrôle.

## Version 35 : l'aimant boxeur
`aimant.js` compare chaque bras, 30 fois par seconde, à 2 094 poses de vrais boxeurs (`poses-boxe.js`) et l'attire vers les 16 plus proches. L'aimant se relâche bras tendu, et ne touche pas un geste qui ne ressemble à rien de connu. Vérifié sur des boxeurs absents de la bibliothèque, avec une image simulée : erreur sur la position 3D du poing 0,149 longueur de bras sans aimant, 0,123 à 50 %, 0,111 à 100 %. Dans « Personnage 3D », le bouton règle la force et les petites boules blanches montrent les poings mesurés avant correction.
Combat : un petit mouvement ne valide plus un coup. Il faut une main rapide qui va loin, ou un peu moins si la Joy-Con sent une vraie frappe. Sur deux séances réelles : environ 4 % des petits gestes acceptés au lieu de 10 à 12 %, et 43 à 44 coups demandés sur 50 validés (48 à 49 avant).

## Version 36 : interface de test, animations et modèle 3D
- Menu compact : l'essentiel en boutons, le reste dans « Réglages », les explications derrière « ? ».
- **Animations** (`animations.js`, `animations-boxe.js`) : séquences de boxe, avec ralenti, pause, curseur et miroir.
- **Modèle 3D** (`modele.js`, `modele/boxeur.glb`) : il suit le joueur ou une animation. Pour le remplacer, garder les mêmes noms d'os que dans `modele/boxeur.blend`, exporter en `.glb`, puis utiliser le bouton « Modèle .glb » ou remplacer le fichier.

## Version 37 : animations refaites
Les séquences d'acteurs sont remplacées par des animations dessinées pour le jeu, à 60 images par seconde : garde, directs, crochets, uppercuts, coups au corps, esquives et trois enchaînements. Elles partent toutes de la même garde et y reviennent. L'aimant garde les poses mesurées sur de vraies personnes, plus proches de gestes réels.

## Version 38 : le profil cumule les séances
Le jeu apprend des 4 dernières séances au lieu de la dernière seule. Mesuré sur une séance réelle, chaque coup étant jugé par un moteur qui ne l'a pas appris : 39 coups justes sur 49 avec cette séance seule, 44 avec les deux précédentes en plus. « Charger des séances » accepte plusieurs fichiers à la fois.

## Version 39 : nouveau boxeur
`modele/boxeur.glb` est remplacé par le modèle fourni par l'auteur, avec ses animations. `modele.js` reconnaît maintenant les squelettes Unreal/Quaternius et Mixamo : un modèle de ce type se charge directement avec le bouton « Modèle .glb ». Le personnage du joueur garde les angles de ses bras, avec les proportions du modèle.
- Aimant : poses nettes des animations, à la tête et au corps. Dès que le moteur reconnaît un coup, l'aimant préfère les poses de ce coup. Il part de la direction épaule → poing, car l'image place mal le coude quand le bras vient vers la caméra.
- Poings presque l'un sur l'autre à l'image : la Joy-Con prend le relais. Mesuré sur trois enregistrements : le désaccord entre l'image et la Joy-Con y est quatre fois plus grand.
- « Miroir » : vue en miroir, ou comme face à quelqu'un.
- « Série de tests » : 21 étapes guidées, environ 1 min 30, avec un fichier à télécharger.

## Version 40 : posture et profondeur
- **Posture de boxeur** : buste penché en avant, bassin un peu en arrière, genoux pliés. Le buste se penche encore plus pendant un coup, surtout au corps. Les bras suivent les épaules sans changer de direction. Même correction dans les animations.
- **Joy-Con et profondeur** : la manette compte tant qu'elle montre la même direction que l'image. Mesuré sur une série de tests : bras gauche tendu à la tête, 25 % d'avancée avant, 92 % après.
- **Sauts de l'image** : un poing pointé vers la caméra est mal vu, et l'IA le place parfois à la hanche pendant une ou deux images. `creerStable()` garde alors la dernière bonne position, au plus 0,13 s.

## Version 41 : Joy-Con muettes et page de test
- Une manette se taisait quand l'ordre « envoie tes mesures en continu » se perdait en Bluetooth : il n'était envoyé qu'une fois, sans vérifier la réponse. `joycon.js` attend maintenant la réponse, répète l'ordre, et relance toute seule une manette silencieuse.
- `joycon.html` : état de chaque manette en direct (mesures, pertes, trous, batterie, boutons, force), bouton « Réveiller », test de 20 s et rapport à télécharger.

## Version 42 : copier l'animation
`comparer.js` compare un coup du joueur à la même animation. Bouton « Copier l'animation » dans « Moi en 3D » : le modèle montre six coups, le joueur refait chacun trois fois.
- Les deux gestes sont calés dans le temps (DTW) : aller plus vite ou plus lentement ne change pas la note. La mesure est prise avant l'aimant.
- La note va de 0 à 100, avec le défaut principal : bras, coude, hauteur, épaules, autre main.
- Contrôle : une copie parfaite donne 100 à toutes les vitesses testées, rester immobile donne moins de 15.
- Mesuré sur 90 coups réels : les directs obtiennent environ 70 à 85, les crochets 40 à 45, car le coude reste bas.

## Version 43 : éclair des gants
Le gant qui s’allume est choisi d’après la main à laquelle il est attaché dans le squelette, plus d’après son nom : avant, un coup droit allumait les deux gants et un coup gauche aucun.

## Version 44 : la Joy-Con aide à reconnaître les coups
- Quand la manette sent un coup que l'image seule jugeait trop peu net, le jeu le compte et prend le type le plus probable à l'image. Mesuré hors ligne avec un profil de trois séances : 18 coups justes sur 23 au lieu de 16 sur une série de tests, avec quelques coups en trop de plus sur les séances. Règle appliquée dans « Moi en 3D », le labo et la séance ; le combat garde la sienne.
- « Moi en 3D » affiche le nombre de séances apprises. Sur la même série : 12 coups justes avec une séance, 14 avec deux, 18 avec trois.
- Série de tests : étapes plus longues, mesure après 3,3 s, le temps de lire et de se placer.

## Version 45 : crochet gauche refait
Le poing de l'ancien crochet gauche restait du côté gauche du visage, comme un direct large. Le nouveau est construit pour le jeu à partir de la garde du modèle : hanches et épaules tournent, le coude monte à hauteur d'épaule, l'avant-bras reste à plat, le poing traverse devant le visage et le pied avant pivote. Le crochet au corps, les enchaînements, les poses de l'aimant et « Copier l'animation » l'utilisent aussi.

## Version 46 : se pencher n'est pas s'accroupir
Quand les épaules descendent, le personnage pliait surtout les genoux. Il regarde maintenant les hanches : si le torse paraît plus court à l'image, le joueur se penche ; si les hanches descendent, il plie les genoux. Mesuré sur une série de tests : pendant les coups au ventre, les épaules du joueur descendent deux fois plus que ses hanches.

## Version 47 : en combat, la Joy-Con déclenche l'impact
Avant, le jeu attendait d'avoir jugé l'image. Maintenant, une vraie frappe de la bonne main compte dès que la manette la sent : son, vibration et impact partent tout de suite, puis l'image donne la note. Une frappe forte retire plus d'énergie (1,5 dès 5 g, 2 dès 7 g). Force minimale : 3,2 g en sensibilité normale, 3,8 en faible, 2,5 en forte. Au-dessous, ou sans Joy-Con, l'image juge comme avant.

## Version 48 : le jeu apprend pendant le combat
- En combat, le jeu sait quel coup il demande : chaque coup qui touche devient un exemple du joueur. Plus besoin de séance pour commencer. Simulé avec des enregistrements réels, jugé sur une autre séance : 17 coups justes sur 50 pour un inconnu, 32 après un combat, 40 après deux. Le profil garde 4 séances et 4 combats. Tout reste sur l'appareil.
- Buste : l'inclinaison donnée par MediaPipe est fausse (0° quand le joueur est penché de 35°). Elle vient maintenant de la hauteur de la tête au-dessus des épaules et de la longueur du torse à l'image. La rotation suit plus vite, et les hanches tournent avec les épaules.
- « Test du buste » : 11 étapes pour régler le recul, coupé pour l'instant (`RECUL` dans `avatar.js`).

## Version 49 : combat à la 3e personne
Le joueur est vu de dos dans le ring, en face d'un adversaire animé, avec le public derrière. Les cibles se posent sur l'adversaire, qui recule ou se plie selon la force et la hauteur du coup, et tombe au K.-O. La caméra tremble un peu sur les frappes fortes. Réglage « Combat : 3e personne / vue simple ». Si le modèle 3D ne se charge pas, le jeu garde la vue simple. Au clavier, le personnage joue les animations.

## Version 100 : deux essais pour les bras dans « Moi en 3D »

Coupés au départ, sur PC seulement. Le combat et la reconnaissance des coups ne s'en servent pas.

- « Essai poings » (`poing.js`, `mains.js`) : l'outil des mains de MediaPipe (Hand Landmarker) regarde les poings, à part. Deux poses donnent les repères : poings aux joues, puis bras tendus. Un poing plus gros avance vers la caméra, et le gant tourne comme la main. Main perdue : retour en douceur au calcul habituel. Les points des mains sont dessinés sur l'image de la caméra.
- La taille brute trompe : en garde, un poing tourné paraît déjà 12 à 39 % plus gros qu'aux joues. Elle est donc comparée à la main en 3D vue sous le même angle : 1,1 à 1,6 en garde, 2,2 à 2,9 bras tendu (deux vidéos d'une seule personne).
- « Essai coup reconnu » : quand un direct est reconnu, le bras va au bout puis revient, même si l'image ne l'a pas vu. Il part dès le pic de vitesse, comme en combat. Pour un crochet ou un uppercut, le bras est attiré plus fort vers la pose du coup.

## Version 99 : filmer depuis l'analyse, main avant et main arrière

- `filmer.js` : « Filmer » dans la page d'analyse, avec départ retardé, arrêt automatique et rythme réel de la caméra affiché. Si la caméra est lente, la page essaie d'autres tailles d'image : la webcam de l'auteur donne 17,6 images par seconde en 1280×720 dans l'application Caméra, et 30 en 2560×1440. La vidéo va droit dans l'analyse, sans lieu ni son, et on peut la copier sur l'ordinateur.
- L'analyse dit « main avant » et « main arrière » (touches A et R), avec un choix droitier ou gaucher pour chaque vidéo. Les fichiers gardent la vraie main (`G` ou `D`) et ajoutent `garde` ; les anciens comptent comme droitiers.
- La liste des animations dit aussi avant et arrière. Dans le jeu, le joueur garde sa gauche et sa droite.
- Explication pour corriger un point du squelette.

## Version 98 : la page d'analyse se met à jour

- `analyse.html` regarde si une version plus récente est en ligne, au départ, au retour sur l'onglet et toutes les dix minutes. Elle propose de recharger, le travail est gardé avant.
- `sw.js` : une page est toujours redemandée au site, pour ne plus servir l'ancienne pendant dix minutes.
- « Supprimer » est aussi dans l'analyse ouverte, à côté de « Fermer ».
- La détection se relance seule : autre serveur, nouvel essai, puis processeur. Avant, une seule erreur la bloquait jusqu'au rechargement, et le message accusait toujours la connexion. Un bouton « Réessayer » et la vraie raison s'affichent si ça échoue encore.
- « Tester la lecture » : la même vidéo est montrée cinq secondes avec trois méthodes, et on garde la plus fluide. La troisième dessine les images avec une petite réserve d’avance, pour les vidéos au rythme irrégulier. Les vidéos 1080p de l’application Caméra de Windows saccadaient dans la page, pas dans le lecteur de Windows. Ici rien ne saccade : la cause reste à confirmer sur le PC de l’auteur.

## Version 97 : des analyses à ouvrir et à fermer

- `analyse.html` : on crée une « analyse », on lui donne un nom, on y met une ou plusieurs vidéos, on la ferme et on en ouvre une autre. Tout est gardé dans le navigateur (`analyses.js`), vidéos comprises si la place suffit. Sinon le travail est gardé, et on rechoisit la vidéo.
- « Extraire » met toute l'analyse dans un fichier (`gamera-projet-1`) : squelettes, coups, coupes, combos et angles, sans les vidéos. « Ouvrir une analyse extraite » le reprend. Les anciens fichiers s'ouvrent toujours, et les anciens travaux deviennent chacun une analyse.
- « Envoyer » envoie toutes les vidéos de l'analyse qui ont changé depuis la dernière fois.
- Essai « poses de départ », décoché : en ouvrant « Moi en 3D », poings contre les joues puis bras tendus. Près de ces deux poses, la profondeur des bras du personnage est corrigée, dans « Moi en 3D » et à la fin d'un combat. Un bouton « Poses » compare avec et sans. Mesuré sur trois prises à deux caméras d'une seule personne : pas de gain (7,3 % d'erreur sans, 8,5 % avec), et pas de gain non plus pour la reconnaissance avec la profondeur en plus (96 % sans, 95 % avec). Le combat n'est donc pas touché.
- Retiré : l'essai du téléphone sur le côté à 20°. La vue d'avant est rendue au joueur.
- Lecture : plus aucune petite image de la frise n'est fabriquée pendant la lecture, et la page ne redessine que quand l'image change. Après 3 secondes de lecture, elle dit combien d'images ont été perdues. La saccade n'a pas pu être reproduite ici : à vérifier sur le PC de l'auteur.

## Version 96 : envoi direct

- Nouveau dans Réglages, Atelier : « Envoi direct ». Le joueur colle une clé GitHub limitée à son dépôt privé. Ensuite, un seul bouton y range ses combats et ses analyses vidéo, dans le dossier `recus/`.
- Ce qui part : les points du corps et les noms des coups, jamais l'image. Rien ne part sans clé ni sans clic.
- La clé reste dans le navigateur. Elle est essayée pour de vrai avant d'être gardée, et un dépôt public est toujours refusé.
- Seules les parties pas encore envoyées partent. Si l'envoi échoue, le fichier se télécharge comme avant.
- Essayé avec un faux GitHub seulement : le premier vrai envoi se fera avec la clé du joueur.

## Version 95 : ménage, et des menus rangés

- Le mode Course est retiré : il n'avait rien à voir avec la boxe. Restent Boxe et Rythme. Les sections plus bas qui parlent de couloirs, de sauts ou de vies racontent l'ancien jeu. Son code est à l'abri ailleurs.
- Réglages : trois groupes, « Combat », « Son et écran », « Caméra et mouvements ». La sensibilité, la caméra, « Filmer mes combats », le plein écran et la mise à jour y sont, au lieu d'être cachés dans l'atelier. Deux colonnes sur PC, une seule sur le téléphone debout.
- « Voir ma caméra » et « Voir la détection » ne font plus qu'un : « Vignette caméra » (image et squelette, squelette seul, cachée), touche V. La touche D ne sert plus.
- Atelier : seulement les outils qui servent à fabriquer le jeu, en trois groupes, avec une phrase sous chaque bouton.
- Avec les flèches ou la Joy-Con, haut et bas suivent la liste des réglages d'une colonne à l'autre.
- Analyse vidéo : la lecture saccadait. La page recopiait chaque image de la vidéo et redessinait toute la frise à chaque fois. La vraie vidéo s'affiche maintenant toute seule, avec le squelette posé dessus, et seule la tête de lecture bouge. Sur une machine ralentie cinq fois, vidéo 1080p : 47 images par seconde au lieu de 11.
- Analyse vidéo : avant l'analyse, un squelette restait figé au même endroit pendant la lecture. Il ne s'affiche plus que sur l'image où il a été trouvé.
- Outils retirés : Séance, Charger des séances, et dans « Moi en 3D » Série de tests, Test du buste, Copier l'animation. Le jeu apprend tes coups en combat, et l'analyse vidéo sert à les nommer. Un profil déjà appris en séance continue de servir.
- `jeu.js` perd un tiers de sa taille : la course, ces outils et du code qui ne servait plus.
- Essayé dans Chromium avec une caméra simulée : menus sur quatre tailles d'écran, combat au clavier et à la caméra, rythme, combat filmé, calibration, labo, « Moi en 3D ». Un vrai combat rejoué donne les mêmes gardes et le même nombre de coups qu'en 94. Pas essayé avec une vraie caméra ni de vraies Joy-Con.

## Version 94 : combos et uppercut au corps dans l'analyse vidéo

- **Combos** (`analyse.html`) : le bouton « Relier au coup d'avant » (touche L) enchaîne deux coups, puis trois, puis plus. La page écrit le combo en entier et peut le lire en boucle. Sur la frise, un trait violet relie ses coups. Une esquive ou un blocage peut en faire partie. Un coup refusé en sort tout seul.
- **Uppercut au corps** : nouveau nom de coup, à côté de « Uppercut tête ». Seulement dans l'analyse : le combat ne le reconnaît pas encore, il faut d'abord des exemples.
- Les chiffres du clavier vont de 1 à 9 : 6 pour l'uppercut au corps, 7 garde, 8 esquive, 9 blocage.
- Dans le fichier : `combo`, le même numéro pour tous les coups d'un combo, et le type `uppercut-corps`. Les anciens fichiers s'ouvrent toujours.

## Version 93 : l'angle de la caméra dans l'analyse vidéo

- **Chaque coup a son angle** (`analyse.html`) : un boxeur vu de dessus, et huit points autour de lui, un tous les 45°. On clique là où se trouvait la caméra. « Devant », c'est là où il frappe. Au clavier : le pavé numérique, dans la même disposition (8 devant, 6 à sa droite, 2 derrière, 4 à sa gauche).
- **Une seule fois si la caméra ne bouge pas** : le coup suivant propose l'angle du coup voisin (« C'est bon » l'accepte), et un bouton donne l'angle à tous les coups qui n'en ont pas. Un angle déjà choisi n'est jamais remplacé.
- **Rien n'est oublié** : un coup validé sans angle a un trou sur la frise, et un bouton y mène.
- Dans le fichier : `angle`, en degrés, sens horaire vu de dessus (0 devant lui, 90 à sa droite, 180 derrière, 270 à sa gauche). C'est la vraie droite du boxeur, même si la vidéo est en miroir. Les anciens fichiers s'ouvrent toujours.
- La deuxième caméra ne se règle plus sur téléphone ; elle reste sur PC.

## Version 92 : des contres logiques

Avant, le contre proposé dépendait seulement de l'attaque de l'adversaire : penché à droite, on pouvait se voir demander un crochet du gauche. Il suit maintenant l'esquive et la garde (`contreDe` dans `duel.js`) : c'est la main du côté où le poids est passé qui répond.

- **Penché d'un côté** : la main de ce côté. Crochet si c'est la main avant, direct si c'est la main arrière. Pour un droitier : à droite, direct du droit ; à gauche, crochet du gauche.
- **Baissé sous un crochet** : uppercut, de la main du côté d'où venait le crochet, ou du côté où l'on penche.
- **Baissé sous un direct** : direct au corps de la main arrière, ou crochet au corps de la main avant si l'on penche de son côté.
- **En arrière** : direct de la main arrière.
- Après une parade parfaite, rien ne change : la main qui n'a pas bloqué répond.

Vérifié dans le jeu avec un joueur simulé, droitier et gaucher, 32 cas. Les règles viennent des principes de la boxe, pas de mesures.

## Version 91 : essai du téléphone sur le côté

- **Case à cocher dans les réglages, décochée au départ** : le joueur garde sa position de trois quarts, droit devant lui, et pose le téléphone à 20° sur le côté (à droite pour un droitier, à gauche pour un gaucher), soit 70 cm quand il est à 2 m. But : mieux voir les deux bras.
- **La caméra du jeu suit** (`ring.js`, `cote`) : pour un droitier, elle passe derrière l'épaule gauche du boxeur, qui est alors tourné comme le joueur l'est devant son téléphone. L'essai se joue à la 3e personne ; décocher la case rend la vue d'avant.
- Les fichiers de parties et de combats notent l'angle (`angle: 20`), pour comparer avec les parties jouées de face.
- Mesuré sur trois prises à deux caméras déjà faites, à 17 analyses par seconde : 110 coups vus sur 120 de face, 113 sur 120 depuis l'autre caméra. L'angle ne gêne donc pas, mais aucun gain net n'est prouvé. Ces prises ont servi à l'entraînement et leurs angles étaient plus grands que 20°.

## Version 90 : le téléphone seul, sans Joy-Con

Réglée d'après deux vrais combats joués au téléphone (28 à 30 images et 17 suivis du corps par seconde), rejoués image par image dans le jeu.

- **Le boxeur se déplace tout seul** (`ring.js`) quand on joue à la caméra sans Joy-Con : il suit l'adversaire jusqu'à la distance où les coups portent, et les deux boxeurs reviennent doucement vers le milieu du ring. En combat simulé, les coups dans le vide passent de 3 à 11 % selon l'adversaire à moins de 1 %, et le joueur ne reste plus aux cordes (la moitié du temps avant). Avec un joystick ou les flèches, rien ne change. Le coach ne demande plus d'avancer à qui n'a pas de joystick.
- **Bloquer au corps** (`defense.js`) : les deux bras devant le ventre au moment du choc suffisent. Avant, le jeu attendait que la garde dure, et ne regardait plus les bras juste après un geste vif. Sur six vrais combats, quand les bras couvraient le ventre : 17 blocages sur 36 avant, 36 sur 36 après. L'adversaire voit les mains basses et vise alors plus souvent la tête.
- **Un geste, un coup** (`creerRetour` dans `coups.js`) : sans Joy-Con, l'élan d'un crochet ou le retour du bras comptait souvent comme un deuxième coup. La main doit maintenant être revenue avant de refrapper. Sur les cinq combats avec Joy-Con, 168 vrais coups : 85 doubles avant, 11 après ; faux coups isolés 31 puis 22 ; coups vus 95 % puis 92 %. Ces cinq combats ont servi à entraîner le modèle : seule la comparaison avant/après compte. Les « faux coups » de la version 89 ne comptaient pas les doubles.
- L'aide du téléphone tient sur un écran, et la vignette de la caméra ne cache plus le titre à la fin du combat.

## Version 89 : reconnaissance entraînée à nouveau

Deux petits réseaux (`reseau.js`, environ 3 300 nombres) remplacent le modèle de forme et l'ancienne base d'exemples : le premier dit si un geste est un coup, le second lequel.

**Erreur corrigée** : les mesures annoncées pour les versions 83 à 85 étaient fausses, car le banc d'essai lisait les enregistrements gauche-droite inversés. Le modèle de la version 84 avait aussi appris dans ce mauvais sens. Les chiffres des sections plus bas ont été refaits.

Appris sur : les séances et les prises à deux caméras du créateur du jeu, ses cinq combats (la Joy-Con y dit quand une frappe part), une deuxième personne, et des gestes virtuels de toutes tailles, vitesses et places de caméra. Parmi eux, des coups de débutant : le crochet large qui vient du côté. Aucun enregistrement n'est dans le jeu.

Mesuré sur des combats et des séances cachés au modèle, à 17 analyses par seconde :

| | Avant (v88) | Version 89 |
|---|---|---|
| Frappes franches vues en combat | 85 % | 92 % |
| Faux coups (sur 5 combats) | 91 | 44 |
| Retard médian après la Joy-Con | 191 ms | 141 ms |
| Bonne famille de coup, sans profil | 71 % | 94 % |

- À 10 analyses par seconde : 84 % vues, 40 faux, 188 ms.
- Avant, « sans profil » avait appris avec les séances jugées : l'écart réel est donc plus grand.
- **Joueur jamais vu** : environ 72 % de bonnes familles, puis autour de 80 % après 36 à 48 coups nommés (Rythme, séance). Sur l'autre personne enregistrée, 60 à 67 % seulement : il faut plus de joueurs différents.
- Le profil appris en séance compte toujours pour nommer le coup, en plus du réseau.
- `adapte.js` attend d'avoir vu les trois familles de coups avant de s'ajuster, et n'a pas fait reculer un nouveau joueur dans les essais, même avec un nom faux sur quatre.
- La profondeur estimée par MediaPipe a été essayée : elle n'aide pas de façon fiable.

## Version 86 : analyser une vidéo

`analyse.html` (Atelier > Analyser une vidéo) : on ouvre une vidéo de son ordinateur, le squelette est trouvé image par image, le moteur propose les coups, et on les valide, les renomme ou les refuse. On peut tirer un point mal placé (les images voisines suivent), lisser un coup, le revoir en boucle et au ralenti, en 2D et en 3D. Le travail est gardé dans le navigateur et s'enregistre dans un fichier sans image, prêt pour l'entraînement. Rien n'est envoyé.

Version 87 : vidéos longues acceptées en entier. On choisit un passage (Maj + glisser sur la frise, ou « Début ici » et « Fin ici ») pour le jeter, ne garder que lui, ou effacer son analyse. Ce qui est jeté disparaît de la frise, de la lecture et de l'analyse ; le fichier vidéo n'est pas modifié et tout peut être remis. Analyser un nouveau passage s'ajoute aux précédents.

Version 88 : barre de montage. Ciseaux (C) à la tête de lecture, bande d'images découpée en morceaux à cliquer, jeter (X) ou ne garder qu'un morceau, zoom (boutons, molette, + et −), défilement, règle des temps et « aller à ».

## Version 85 : le moteur s'améliore en jouant

`adapte.js` ajuste le moteur commun à chaque joueur, sur son appareil, avec les coups dont on connaît le nom : ceux demandés par le mode Rythme ou une séance, et ceux placés dans une ouverture pendant un combat (ils comptent moins, le joueur a pu faire autre chose).

- **Garde-fou** : la version ajustée ne sert que si elle fait nettement mieux sur des coups mis de côté. Petit progrès, petit pas.
- Vérifié sur les séances enregistrées. Les premiers chiffres donnés ici étaient faux (voir la version 89).
- L'écran de fin dit combien de coups ont été appris, et le progrès quand il y en a un. « Oublier mes coups » efface tout.
- **Chaque combat est étudié** (`partie.js`) : points du corps, gestes vus et décisions du jeu, jamais l'image. L'écran de fin en donne le résumé, les cinq derniers restent sur l'appareil, et « Envoyer mes parties à étudier » en fait un fichier.
- Une partie de Rythme seule ne remplace plus le moteur par l'ancienne base.

## Version 84 : bon dès le premier combat, sans apprentissage

Pour un joueur dont le jeu ne connaît pas encore les coups (nouveau téléphone, testeur), mesuré à 17 analyses par seconde :

- **Bon type de coup** (chiffres corrigés) : 52 % avant, 71 à 79 % après. En vrai combat, environ deux coups sur trois. Un petit modèle de forme (`deviner` dans `coups.js`, 74 nombres) remplace l'ancienne base pour choisir le coup. Il n'a été entraîné que sur deux personnes.
- **Retard** : le coup est décidé juste après le pic de vitesse, comme sur PC avec un profil. Médiane d'environ 200 ms au lieu de 347 (chiffres corrigés) après la frappe sentie par la Joy-Con, sans compter le temps de la caméra et du suivi.
- **Coups vus** (chiffres corrigés) : 81 % des frappes franches au lieu de 78 %, avec un tiers de faux coups en plus.

Avec un profil appris, rien ne change.

## Version 83 : reconnaissance des coups sur téléphone

- **Cause trouvée** : sous 9 analyses du corps par seconde, aucun coup ne pouvait être validé (la fenêtre de jugement était plus courte que l'écart entre deux images). Elle suit maintenant la cadence réelle. Rejoué sur cinq vrais combats ralentis, 168 frappes : à 8 analyses par seconde, 0 % avant, environ 80 % après. À 30, sur PC, rien ne change.
- **Sans Joy-Con**, un geste où l'autre main bouge autant (changement de garde) n'est plus un coup : environ 40 % de faux coups en moins, pour 1 à 3 % de vrais coups perdus.
- **Téléphone** : toujours le modèle de suivi rapide (le réglage automatique en choisissait un deux fois plus lourd), 3D sans ombres et limitée à 30 images par seconde, vignette de la caméra cachée pendant le combat. Au premier combat, le jeu compare carte graphique et processeur et garde le plus rapide.
- Mesuré aussi : une caméra de trois quarts ne reconnaît pas mieux qu'une caméra de face (92 et 91 frappes sur 114, avec plus de faux coups de trois quarts).

## Version 82 : la boxe en portrait sur téléphone

- Sur téléphone, la boxe se joue debout : menu, combat, pause et fin sont dessinés pour le portrait, avec des barres sur toute la largeur et des textes plus gros. Rythme et course restent à l'horizontale.
- Vue FPS par défaut sur téléphone. L'aide parle du téléphone seul, sans télé ni Joy-Con ; la ligne Joy-Con disparaît si l'appareil ne sait pas les lire.
- **Mode léger automatique** : si l'image reste sous 27 par seconde pendant 4 s, les ombres puis la finesse de l'image baissent.
- Sur téléphone, l'écran de fin donne la vitesse mesurée (images et suivis du corps par seconde).

## Version 81 : coups remis au propre, mêlés aux gestes du joueur

- **Début et fin** : chaque coup, esquive et enchaînement part de la garde et y revient exactement (avant, un genou ou un gant pouvait sauter), avec un départ progressif.
- **Vitesses** : direct de la main avant au contact en 0,24 s, direct arrière 0,32, crochets 0,38 et 0,42, uppercuts 0,40 et 0,43. En combat, le même ordre s'applique au temps avant l'impact et au temps avant de refaire le même coup. Pour un gaucher, les mains sont échangées.
- **Amplitudes** : crochets gauche et droit égaux, uppercuts aussi ; au corps, le boxeur descend moins. Mouvements et coudes lissés.
- **Mélange** (`animations.js`) : une part des gestes filmés du joueur (35 % par défaut, curseur « Part de moi » dans Atelier > Animations) s'ajoute à la base du boxeur, surtout au buste, à la tête et aux épaules. Cette part et l'ampleur varient un peu à chaque coup.

## Version 80 : les coups du boxeur par défaut

Les dix coups du personnage du joueur sont ceux du boxeur, plus propres que ceux filmés à la webcam. Les deux séries filmées restent dans Atelier > Animations, à choisir coup par coup ou toute la série d'un bouton. Le réglage « Mes coups » disparaît, remplacé par ce choix.

## Version 79 : anciens et nouveaux coups comparés

- Les deux prises de chaque coup filmé sont gardées et comparées image par image. Anciens repris : crochet gauche et crochet droit à la tête (poing à hauteur d'épaule), uppercut droit (contact au bon moment). Nouveaux gardés : tous les directs, l'uppercut gauche et les crochets au corps.
- Dans Atelier > Animations : Nouveaux, Anciens ou Boxeur pour chaque coup, et « Utiliser en combat » pour choisir soi-même. La coche montre la prise utilisée.

## Version 78 : liste des animations

Dans l'atelier, les 26 animations tiennent dans un seul panneau : une ligne par coup, gauche et droite côte à côte, et un choix de la prise qui garde le même coup affiché pour comparer. Flèches ‹ › pour passer à la suivante. Le panneau défile sur un petit écran. « Retour » ramène à l'atelier.

## Version 77 : la démo

- **Menu refait** : un écran d'accueil (jeu, Jouer, adversaire, Joy-Con), une page Réglages avec l'essentiel, une page Comment jouer. Tous les outils de fabrication (Moi en 3D, animations, séance, labo, fichiers, IA…) sont rangés dans Réglages > Atelier.
- **Joy-Con dans les menus** (`navigation.js`, boutons lus dans `joycon.js`) : stick ou croix pour choisir, A pour valider, B pour revenir, + ou − pour jouer et pour la pause, A pour écourter le repos entre deux rounds. Pendant le combat, seuls + et − agissent. Les flèches du clavier font pareil.
- **Départ rapide** : plus de pose bras tendus. Le jeu attend de voir le joueur puis compte 3, 2, 1 (environ 2 s) en mémorisant sa position. La garde et l'allonge s'apprennent toutes seules en combat et sont retenues (`bras.js`, `memoire`). Rejoué sur cinq vrais combats : sur quatre, le bras du personnage s'étend franchement pour 88 frappes fortes sur 141, contre 35 avec l'ancienne calibration.
- La détection et le ring se chargent pendant que le joueur est au menu. Le réglage du premier lancement passe d'environ 20 s à 7 s.
- Écran de fin en quatre chiffres, pause plus claire, bouton pause hors de la barre de vie, caméra plus petite en combat et cachée en rythme (elle couvrait la piste de droite).
- Police Barlow Condensed fournie avec le jeu : plus rien n'est demandé à Google Fonts.

## Version 76 : coups refaits, la 2e caméra sert en combat

- **Les dix coups filmés sont refaits** à partir de deux nouvelles séances à deux caméras (une de chaque côté) : le meilleur essai de chaque coup, recalé sur son vrai point de contact. Les crochets au corps sont enfin filmés aussi.
- **2e caméra en combat** : elle améliore la profondeur des bras du personnage, pendant le combat et quand il devient libre à la fin. La reconnaissance des coups, elle, ne change pas : le jeu reste le même avec une seule caméra.
- Si la 2e caméra ne voit personne (téléphone verrouillé, par exemple), son image le dit.
- **La largeur du geste compte** : un coup large fait jusqu'à 1,7 fois plus mal, mais il est plus lent, fatigue plus, se fait voir venir, et laisse à découvert s'il manque ou s'il est bloqué. Un coup court fait moins mal, mais il est vif, difficile à lire, passe parfois la garde, coupe une attaque, et devient très fort en contre. « Court » et « large » s'ajustent à chaque joueur.
- **La fatigue se voit et s'entend** : bords de l'écran sombres, gants qui tombent, respiration, coups ralentis, barre de souffle qui clignote, et le coach qui le dit.

## Version 75 : des adversaires qui te lisent, trois rounds, de vrais sons

- **Trois styles** (`adversaires.js`) : le cogneur, le contreur, le technicien. Chacun a ses coups préférés, son rythme, sa distance, sa force. Réglage « Adversaire », ou surprise à chaque combat.
- **Il te lit** : le même coup de la même main, trois fois de suite, et il l'esquive puis contre. Un coup nouveau le surprend toujours. Une feinte sur un coup qu'il croit connaître le fait s'ouvrir.
- **Il vise ce qui est ouvert** : il choisit ses attaques d'après ta garde du moment, et il peut enchaîner deux ou trois coups.
- **Trois rounds d'une minute**, avec 15 secondes dans le coin : on récupère, et le coach dit la chose la plus utile du round (voix de l'ordinateur). Entrée ou clic pour reprendre tout de suite.
- **Sons fabriqués par le jeu** (`sons.js`, aucun fichier) : cuir, corps, garde, souffle, cloche, public, cœur quand l'énergie est basse. Réglage « Sons ».
- « Moi en 3D » : le décalage de temps entre les deux caméras se mesure en direct, et le réglage est plus rapide.

## Version 74 : « Moi en 3D » utilise les deux caméras

- Quand une 2e caméra est choisie, ce mode l'ouvre, montre son image et s'en sert pour calculer la vraie profondeur des bras et des épaules.
- Rien à régler : la place de la 2e caméra se devine pendant que le joueur bouge (5 à 8 secondes), puis s'affine toute seule.
- Sur deux séances filmées, l'erreur médiane sur la direction des bras passe de 5-12° avec une caméra à 2-4° avec deux.
- Sans 2e caméra, rien ne change.

## Version 73 : vraies gardes, bras qui suit le joueur, boxeur réaliste

- **Garde normale** par défaut : elle n'arrête presque rien (il passe 80 % à la tête, 90 % au corps).
- **Garde renforcée** (deux gants sur le visage) : il passe environ un tiers. **Une tempe** : 8 % de ce côté, 75 % de l'autre.
- **Ventre** (deux mains en bas) : il passe un peu moins de la moitié. **Un côté du corps** (buste penché, coude baissé) : 12 % de ce côté, 68 % de l'autre.
- Chaque garde a sa pose, dans les deux vues. La hauteur de la garde normale s'apprend sur chaque joueur.
- **Le bras suit** : si le joueur tend le bras doucement, le personnage aussi. Les directs lents reconnus par l'image comptent à nouveau.
- **Boxeur réaliste** par défaut, créé par l'auteur du jeu dans Blender avec MPFB (MakeHuman, éléments de base en CC0).
- **Deux caméras** : nouvelle liste « Animations à refaire ». Au clavier : Espace protège le ventre, C le visage.

## Version 72 : corps crédible, deux caméras à l'écran, son propre boxeur

- **Corps** : le mouvement du joueur, l'esquive et l'animation ne s'additionnent plus. Le personnage ne s'assied plus par terre, ne se plie plus en deux et ne traverse plus l'adversaire.
- **Deux caméras** : quand la deuxième est là, son image s'affiche sous la première, et dans le film. Le jeu l'attend avant de commencer, au lieu de se figer au début du combat.
- **Mon boxeur .glb** : un modèle 3D choisi par le joueur sert aussi dans les combats. Il reste dans son navigateur.
- **Direct gauche au corps (filmé)** : épaule tournée, poing au centre, main droite au menton, retour plus rapide.

## Version 71 : vitesse, amplitude et blocages partiels

- **Vitesse du vrai geste** : un coup lent est lent dans le jeu, un coup vif est vif, entre certaines limites. Il fait aussi moins, ou plus, de dégâts.
- **Amplitude** : elle change le geste affiché et les dégâts ; à 90 %, un coup fait son maximum. Trop près, le direct ne peut plus se tendre et perd jusqu'à la moitié de son amplitude ; le crochet perd peu, l'uppercut rien.
- **Réglage par coup** : écran « Animations », curseurs Amplitude et Vitesse. Ils changent l'image et le rythme, pas les dégâts.
- **Le corps commande** : un coup part de la position réelle du buste (penché, baissé, avancé).
- **Blocages partiels**, à la tête comme au corps : deux mains laissent passer 28 à 36 % ; le bon côté, 8 % ; un coup droit sur une garde d'un seul côté, la moitié ; le mauvais côté, tout.
- **Faux coups** : lever les mains, les descendre ou se baisser ne donne plus de coup (seuil adapté à la force du joueur, avec Joy-Con). Les gardes ne clignotent plus.

## Version 70 : deuxième caméra pendant les combats, gardes du corps refaites

- Réglages « 2e caméra » : pendant un combat filmé, elle note les points du
  corps sous un autre angle (`seconde.js`). Elle ne sert pas à jouer, et le
  jeu marche pareil si elle est absente. Aucune image n'est gardée.
- Ventre, côté gauche et côté droit : poses refaites à partir de vraies gardes
  filmées à deux caméras.

## Version 69 : le corps s'adapte à la cible (cinématique inverse)

- Quelle que soit l'animation, le corps se place pour que le poing arrive au
  bon endroit : genoux et bassin pour la hauteur, buste pour la distance et le
  côté. Le bras garde l'extension du vrai geste. Avant, il n'était tendu qu'à
  35 à 70 % dans un direct ; maintenant 85 à 100 %.
- Le poing suit la tête, le ventre ou le gant visé si l'adversaire bouge.
- L'adversaire se place de la même façon pour ses attaques.
- Vue FPS : seuls les bras du joueur sont affichés.

## Version 68 : les coups du personnage sont des gestes filmés

- Huit coups reconstruits en 3D à partir de deux prises à deux caméras
  (directs tête et corps, crochets tête, uppercuts), moyenne de 3 à 7 essais.
  Les crochets au corps restent ceux d'origine. L'adversaire garde les siens.
- Réglages « Mes coups : filmés / boxeur » pour comparer.
- Profondeur devinée par le jeu, comparée à la vraie sur les deux bras :
  erreur médiane de 5 à 12° selon le bras.

## Version 67 : le buste travaille dans les coups

- Mesuré sur de vrais gestes filmés à deux caméras : les épaules tournent
  d'environ 40° dans un direct et 90° dans un crochet. Les animations
  d'origine partaient déjà de profil, sans élan.
- La garde est plus de face, crochets et uppercuts prennent leur élan en
  arrière, et le corps se baisse puis monte dans l'uppercut.
- En combat, cet élan est joué en entier avant l'impact.

## Version 66 : la page deux caméras aide à bien les placer

- Chaque image dit si un bras est caché ou si le corps sort du cadre.
- Première mesure sur de vrais gestes filmés à deux caméras : la profondeur
  devinée par le jeu se trompe de 7° sur le bras et 9° sur l'avant-bras
  (médiane, bras gauche).

## Version 65 : décor « grand soir »

- Grande salle pleine, vue depuis le centre. Image fournie par l'auteur du
  jeu. Réglages « Décor » : salle de boxe, grand soir, cirque, le mien, nuit.

## Version 64 : la garde suit le joueur

- Sept postures reconnues et jouées : tête, tête à gauche, tête à droite,
  corps, corps à gauche, corps à droite, bras relâchés (`defense.js` les
  reconnaît, `postures.js` les joue). Seuils tirés d'un vrai combat filmé.
- Chaque posture bloque ce qu'elle couvre. Couvrir le bon côté face à un
  crochet donne une parade parfaite et ouvre un contre. Bras relâchés : le
  souffle revient plus vite, mais tout passe.
- Nouvelle attaque : crochet au corps, à gauche ou à droite.
- Moins de faux coups en changeant de garde : un geste incertain et presque
  sans force (moins de 1,2 g) est ignoré.
- `deux-cameras.html` enregistre le corps vu par deux caméras, pour mieux
  entraîner la profondeur du jeu, qui se joue toujours avec une seule.
- « Mon image 360° » : le joueur charge son décor (jpg, png ou .hdr). L'image
  reste dans son navigateur.

## Version 63 : la grande arène

- Deuxième décor à 360° avec du public : « Circus Arena » de Oliksiy
  Yakovlyev, Poly Haven, licence CC0. Recomposée pour que les gradins fassent
  tout le tour du ring. Réglages « Décor » : salle de boxe, grande arène, nuit.

## Version 62 : une vraie salle de boxe

- Décor à 360° qui sert aussi d'éclairage : les néons se reflètent sur les
  gants et la peau. Réglages « Décor » pour revenir à la grande salle.
- Photo « Basement Boxing Ring » de Sergej Majboroda, Poly Haven, licence CC0.
  Retouchée : cordes effacées, affiches rendues illisibles, fond adouci.

## Version 61 : un vrai combat, contre un adversaire qui attaque

- Un combat de 2 minutes. Énergie et souffle des deux côtés : victoire ou
  défaite par K.-O., sinon aux points.
- Trois attaques qu'on voit venir (gant rouge vif, icône bleue) : direct à la
  tête (pencher la tête), crochet (se baisser), direct au corps (baisser les
  poings). Reculer au joystick marche contre les trois.
- Une esquive ouvre un contre ; le bon coup fait quatre fois plus de dégâts.
- Frapper fatigue. Rater ou taper dans la garde fatigue plus et l'expose.
- `defense.js` lit la garde et les esquives dans l'image, avec des seuils
  mesurés sur de vraies séances.
- Vue FPS : les deux gants sont visibles, l'image ne saute plus en frappant.
- Combat fini : plus d'animation, le personnage suit librement le joueur.
- Clavier : W et B esquivent sur les côtés, X se baisse, Espace baisse la garde.

## Version 59 : curseur de position en course

- Une barre en bas de la piste, alignée sur les trois couloirs, montre où se
  tient vraiment le joueur. Le rond est vert quand il est bien au milieu ; les
  deux traits sont les endroits exacts où l'on change de couloir.

## Version 58 : l'amplitude vient de la Joy-Con, vue FPS, combat filmé

- Le poing a trois positions : en garde, à mi-chemin, tendu. Une vraie frappe
  (selon la force habituelle du joueur pour ce coup) va au bout ; une petite
  s'arrête à mi-chemin, compte comme une feinte et ne fait pas de dégâts.
- Pendant qu'une main frappe, l'autre est ignorée 0,2 s, sauf vraie frappe.
- Nouvelle vue FPS (Réglages « Vue », ou touche C pendant le combat).
  L'ancien mode combat est supprimé : tout se passe en 3D.
- « Filmer mes combats » (éteint au départ) fabrique une vidéo du jeu et de la
  caméra, et un fichier de mesures. Tout reste sur l'appareil.

## Version 57 : de vraies animations en combat

- `acteur.js` : en combat, le personnage ne recopie plus les mesures de la caméra. Il joue de vraies animations de boxe (hanches, jambes, épaules) que le joueur dirige : son buste, sa tête et sa garde s'y ajoutent, et chaque coup reconnu lance le bon mouvement, corrigé pour que le gant arrive au point de contact.
- Reconnaissance en deux temps : une première décision dès le pic de vitesse si elle est sûre, sinon on attend la suite du geste. Même précision (216 coups sur 236), 95 ms plus tôt.
- L'adversaire encaisse vraiment : des ressorts poussent sa tête, son buste et ses gants selon le coup, puis les ramènent. Il vit aussi sur ses appuis.
- « Moi en 3D » reste une copie fidèle du joueur, pour les tests.

## Version 56 : nouveaux symboles des coups

- Une pastille par famille, la même partout : **direct** rouge avec une flèche en perspective vers l'avant, **crochet** orange avec une flèche qui vient du côté, **uppercut** jaune avec une flèche qui part du bas et monte.
- **Au corps** : même pastille, mais le haut passe au bleu, pour dire « baisse-toi ». Le bleu seul est réservé aux futures esquives.
- Les coups de la main gauche s'affichent à gauche, ceux de la main droite à droite. En combat, il faut la bonne main pour le coup parfait.

## Version 55 : notre IA de profondeur

- `profondeur.js` : une petite IA à nous devine la profondeur des bras, ce que la caméra ne voit pas. Entraînée sur des millions de positions de boxe fabriquées et filmées par une caméra virtuelle, avec la longueur mesurée des bras. 0,1 ms par image, sur l'appareil.
- Sur ces mouvements fabriqués, l'erreur de direction passe de 20° à 8°. Sur de vrais enregistrements, le gain est plus modeste : bras tendu mieux mesuré (0,94 au lieu de 0,90), poings collés plus stables, 19 % de tremblement en moins.
- Rigging : os intermédiaires aux coudes, hanches et genoux, une idée reprise de MHR (Meta). Les épaules restent à améliorer dans le modèle lui-même.

## Version 54 : le combat en temps réel

- Fini la suite de coups demandés : en combat 3D, on frappe quand on veut, où on veut (`duel.js`).
- **Zones de contact** (`zones.js`) : le gant suit un vrai chemin en 3D ; le premier obstacle décide. Gants et avant-bras bloquent, la tête et le corps encaissent.
- L'adversaire change de garde (haute, aux tempes, basse) et s'adapte aux coups qui le touchent.
- **Ouvertures** : par moments il se découvre, un rond montre le bon coup. Le bon coup fait 2,8 fois plus de dégâts et le sonne.
- Le coup part avec un vrai pas en avant et une rotation du buste, jusqu'au point de contact.
- La Joy-Con donne la force ; l'image dit quel coup. Sans séance apprise, faire d'abord une séance ou jouer à Rythme.
- Deux boxeurs au choix dans les réglages (détaillé ou classique) ; l'adversaire prend l'autre.
- La page se met à jour toute seule quand une nouvelle version sort, seulement au menu.

## Version 53 : mouvements plus fluides

- Nouveau lissage du personnage : un ressort sans rebond remplace l'ancien filtre. Mesuré sur une vraie séance de 50 coups : à-coups divisés par 3 pour les poings et par 5 pour le corps, pour environ 17 ms de retard en plus sur les poings.
- Les coups sentis par les Joy-Con comptent toujours tout de suite : ils ne passent pas par ce lissage.
- IA : MediaPipe reste le choix (licence libre, usage commercial permis). InstantHMR a été étudiée puis écartée : ses versions précises sont interdites d'usage commercial.

## Version 52 : se déplacer, et une caméra de cinéma

- En combat 3D, le joueur se déplace avec le **joystick d'une Joy-Con** (ou les flèches du clavier) : avancer, reculer, tourner autour de l'adversaire. Le centre du joystick est appris tout seul.
- L'adversaire bouge aussi : il tourne, recule, revient. Trop loin, les coups ne touchent pas.
- Les pieds restent plantés au sol et font de vrais pas (`ring.js`).
- La caméra suit avec des ressorts : tour des deux boxeurs avant le combat, petit rapprochement sur un coup, ralliement autour de l'adversaire au K.-O.
- Ring plus grand, public tout autour.

## À faire plus tard

- Rythme : plus lent, avec une vraie structure. Apprendre les enchaînements un par un, avec des pauses, puis refaire toute la série plusieurs fois en accélérant petit à petit.
- Boxe : des adversaires qui attaquent, des défenses, un mode carrière.

## Version 51 : mode Rythme

- Nouveau mode **Rythme** : une ligne en haut, des cercles qui montent en musique, et il faut frapper quand le cercle touche la ligne. Jaune pour les directs, bleu pour les crochets, rose pour les uppercuts, flèche vers le bas pour les coups au corps.
- La musique est originale, générée par le jeu (116 battements par minute).
- Le jeu apprend le petit retard de chaque joueur et se cale dessus.
- Un coach en 3D, en face comme dans un miroir, montre chaque coup : son poing arrive quand le cercle touche la ligne, et son gant prend la couleur du cercle. Il suit la musique, pas le joueur (`coach.js`). Pendant l'introduction, il montre le premier enchaînement.
- Deux nouvelles animations de coups au corps (direct gauche, crochet droit).

## Version 50 : reculer le buste, couleurs simplifiées
- Reculer : quand le joueur se penche en arrière, son nez passe au-dessus de ses oreilles à l'image. Mesuré sur six autres enregistrements : 0 à 0,1 % de fausses détections. Esquive rapide : le haut du corps rapetisse d'un coup, le personnage s'éloigne.
- Corrigé : après un passage de profil, le jeu perdait la taille du joueur et le personnage restait penché en avant.
- Une couleur pour tous les directs, une pour tous les crochets, une pour les uppercuts. Une flèche vers le bas veut dire « au corps ».
