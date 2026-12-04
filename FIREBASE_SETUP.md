# Activació de l’editor de MarcBook

La pàgina pública sempre pot mostrar les targetes que ja existeixen a `index.html`. La creació i l’edició de targetes utilitzen el projecte Firebase `eines-docents`.

**Estat:** configuració activada i regles publicades l’1 de setembre de 2026.

## 1. Inici de sessió amb Google

Configuració verificada al tauler de Firebase:

1. Obre **Authentication → Sign-in method**.
2. Activa el proveïdor **Google**.
3. A **Authentication → Settings → Authorized domains**, comprova que hi hagi `marcpcasals.github.io`.

## 2. Regles de Firestore

Aquest bloc està publicat dins de `match /databases/{database}/documents`, sense substituir les regles de les altres eines del projecte.

```text
match /marcbook_artifacts/{artifactId} {
  allow read: if true;
  allow create, update, delete: if request.auth != null
    && request.auth.token.email == "mperezc@educand.ad";
}
```

La lectura és pública perquè els alumnes puguin veure el catàleg sense iniciar sessió. L’escriptura queda limitada al compte indicat encara que algú intenti saltar-se els botons de la pàgina.

Proves efectuades després de publicar:

- Lectura sense sessió: permesa.
- Escriptura sense sessió: denegada amb `PERMISSION_DENIED`.

## Funcionament

- Col·lecció de Firestore: `marcbook_artifacts`
- Compte editor: `mperezc@educand.ad`
- Les targetes originals continuen sent la còpia de seguretat local.
- Les targetes noves i les modificacions es guarden a Firestore.
- Un enllaç `github.com/MarcPCasals/MarcBook/blob/main/...` es converteix automàticament en una ruta de GitHub Pages.

## Les meves tasques

La miniapp `Personal/tasques/` té un projecte Firebase propi, `checklist-7cdaf`. Fa servir l’accés amb Google i la base de dades Firestore `(default)`. Cada tasca és un document de `marcbookTasks/{uid}/tasks`. La subscripció de Firestore actualitza la llista oberta als altres dispositius del mateix compte. La preferència de menú es desa al navegador.

### Per publicar-la

1. A la [consola del projecte checklist-7cdaf](https://console.firebase.google.com/project/checklist-7cdaf/overview), comprova que `marcpcasals.github.io` figuri a **Authentication → Settings → Authorized domains**.
2. A **Firestore Database → Regles**, publica les [regles del projecte](Personal/tasques/firestore.rules).
3. A **Firestore Database → Dades**, crea la col·lecció `marcbookConfig`, el document amb identificador exacte `owner` i el camp de text `email` amb l’adreça del compte de Google autoritzat. Les regles consulten aquest document privat i exigeixen el correu verificat i l’UID de la sessió per accedir a cada llista.
4. Publica a la branca `main` la carpeta `Personal/tasques/`, el catàleg arrel `marcbook-catalog.json`, l’actualització de `renovacio/tests/catalog.test.mjs` i aquesta guia. Pages serveix l’arrel i el portal llegeix el catàleg en obrir-se.
5. Obre [Les meves tasques](https://marcpcasals.github.io/MarcBook/Personal/tasques/) al Mac i al mòbil amb el mateix compte. Comprova la sincronització amb una tasca de prova abans de carregar dades personals. Per desar l’accés, afegeix l’adreça als favorits del Mac o a la pantalla d’inici des del menú del navegador al mòbil.

### Importar la checklist privada

Obre **Vida personal → Importa una llista**, selecciona el fitxer Markdown privat i prem **Importa**. Les capçaleres reconegudes trien la categoria, i les caselles marcades es conserven a **Fetes**. La importació desa un registre privat per element per evitar duplicats i impedir que una segona importació recuperi una tasca ja eliminada.
