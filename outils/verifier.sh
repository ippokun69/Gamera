#!/usr/bin/env bash
# À lancer avant chaque commit : syntaxe, fichiers personnels, liste hors ligne.
cd "$(dirname "$0")/.."; ok=1
for f in *.js; do node --check --input-type=module < "$f" || { echo "ERREUR DE SYNTAXE : $f"; ok=0; }; done
if git ls-files -co --exclude-standard | grep -iE '\.(json|jsonl|npz|mp4|webm|mov|zip)$|gamera-(seance|combat|gants|copie|parties|analyse)'; then echo "ATTENTION : enregistrement ou vidéo, ne pas publier"; ok=0; fi
for f in *.js; do case $f in sw.js|test-joycon.js) ;; *) grep -q "'./$f'" sw.js || echo "à vérifier : $f n'est pas dans la liste de sw.js";; esac; done
[ $ok = 1 ] && echo "Tout est bon." || exit 1
