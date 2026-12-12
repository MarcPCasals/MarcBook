#!/bin/zsh
set -eu
cd "${0:A:h}"

url='http://127.0.0.1:5039/Altres/forum/'
respon() {
  curl -s --max-time 2 -o /dev/null "http://127.0.0.1:$1/"
}

serveis=()
respon 9139 || serveis+=(auth)
respon 8139 || serveis+=(firestore)
if respon 5039 && (( ! ${#serveis} )); then
  exec open "$url"
fi

path=(/opt/homebrew/opt/openjdk/bin $path)
if ! command -v node >/dev/null && [[ -s "$HOME/.nvm/nvm.sh" ]]; then
  source "$HOME/.nvm/nvm.sh"
fi
if [[ -f .firebase/sdk/firebase-app.js ]]; then
  export FORUM_FIREBASE_SDK="$PWD/.firebase/sdk"
fi

echo "Deixa oberta aquesta finestra mentre facis servir Àgora. Per aturar-la, prem Ctrl+C."
(
  for intent in {1..60}; do
    if respon 5039 && respon 9139 && respon 8139; then
      open "$url"
      exit 0
    fi
    sleep 1
  done
) &

if (( ! ${#serveis} )); then
  exec node preview.mjs
fi

cli=(firebase)
if ! command -v firebase >/dev/null; then
  disponibles=("$HOME"/.npm/_npx/*/node_modules/.bin/firebase(Nom))
  if (( ${#disponibles} )); then
    cli=("$disponibles[1]")
  else
    cli=(npx --yes firebase-tools@15.34.0)
  fi
fi

dades=.mostra
if [[ -f .firebase/represa/firebase-export-metadata.json ]]; then
  dades=.firebase/represa
fi
opcions=(--project demo-forum --config firebase.demo.json --only "${(j:,:)serveis}")
if [[ -d "$dades" ]]; then
  opcions+=(--import="$dades")
fi
# Una exportació parcial substituiria la còpia completa de la classe.
if (( ${#serveis} == 2 )); then
  opcions+=(--export-on-exit="$dades")
fi
if respon 5039; then
  exec "${cli[@]}" emulators:start "${opcions[@]}"
fi
exec "${cli[@]}" emulators:exec "${opcions[@]}" 'node preview.mjs'
