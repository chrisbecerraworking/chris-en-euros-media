#!/bin/bash
# Sube INSTAGRAM_USER_ID e INSTAGRAM_ACCESS_TOKEN a los secrets de GitHub Actions de este repo, sin mostrar valores.
set -e
F="$HOME/.chris-en-euros/instagram.json"
[ -f "$F" ] || { echo "Primero ejecuta: node scripts/setup.mjs"; exit 1; }
REPO="chrisbecerraworking/chris-en-euros-media"
python3 -c "import json;print(json.load(open('$F'))['ig_user_id'],end='')" | gh secret set INSTAGRAM_USER_ID --repo "$REPO"
python3 -c "import json;print(json.load(open('$F'))['access_token'],end='')" | gh secret set INSTAGRAM_ACCESS_TOKEN --repo "$REPO"
echo "Secrets subidos a $REPO (valores no mostrados)."
