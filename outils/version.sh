#!/usr/bin/env bash
# Passe tout le site à une nouvelle version : bash outils/version.sh 89 90
# Le numéro est dans les imports (?v=89), le menu, les fichiers enregistrés et le cache hors ligne. Un oubli = un ancien fichier servi.
set -e; cd "$(dirname "$0")/.."; A=$1; N=$2; [ -n "$N" ] || { echo "usage : bash outils/version.sh ANCIEN NOUVEAU"; exit 1; }
sed -i "s/v=$A\b/v=$N/g" *.js *.html; sed -i "s/Version $A\b/Version $N/" index.html; sed -i "s/version:$A\b/version:$N/g" *.js; sed -i "s/v$A'/v$N'/" sw.js
reste=$(grep -rn "v=$A\b\|Version $A\b\|version:$A\b\|v$A'" *.js *.html | cut -c1-120 || true)
[ -z "$reste" ] || { echo "$reste"; echo "ATTENTION : ancien numéro encore présent"; exit 1; }
bash outils/verifier.sh
