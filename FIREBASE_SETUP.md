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

### Resum diari a l’iPhone

Obre la miniapp des de la pantalla d’inici, entra amb el compte autoritzat i toca **Activa el resum de les 9**. Permet les notificacions quan t’ho demani iOS. El botó permet desactivar l’avís més endavant. Cada activació en un altre iPhone trasllada l’enviament a aquell dispositiu.

El flux [Resum diari de Les meves tasques](.github/workflows/resum-tasques.yml) està programat a les 9 del matí en el fus `Europe/Andorra`. L’iPhone rep un avís Web Push i consulta les tasques pendents a Firestore amb la sessió del dispositiu. Si avui en venç alguna, mostra fins a tres títols i indica quantes més en vencen. Els altres dies mostra el recompte de pendents per àmbit. Si no pot llegir la llista, l’avís convida a obrir la llista. El secret d’Actions `MARCBOOK_DAILY_PUSH` permet enviar l’avís a l’iPhone inscrit. L’iPhone prepara el text de la notificació. GitHub i el missatge Web Push no reben els títols.

L’execució manual del flux comprova la connexió i prepara el registre privat per al primer dispositiu. GitHub pot endarrerir l’hora d’execució i desactiva les programacions dels repositoris públics després de 60 dies sense activitat. Per reprendre-la, obre el flux a **Actions** i prem **Enable workflow**. [Programacions de GitHub Actions](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)

## Llista de la compra

La targeta de l’espai personal i el manifest del mòbil obren [Llista de la compra](https://marcpcasals.github.io/MarcBook/Personal/compra/). La compra fa servir Google Authentication i Firestore al projecte propi `llista-compra-5fa49`. Firestore desa els productes a `marcbookShopping/{uid}/lists/menjar` i `marcbookShopping/{uid}/lists/llar`. La llista és privada fins que el titular obre **Comparteix la compra** i hi escriu el correu de Google de la seva parella. El document `marcbookShoppingShares/{uid}` dona accés a les dues pestanyes a un únic compte convidat amb correu verificat. La parella obre el mateix enllaç, entra amb el seu compte i selecciona la llista del titular. Pot tornar a la seva llista pròpia en qualsevol moment. El navegador recorda quina llista i quina pestanya ha triat cada compte. **Deixa de compartir** retira l’accés a la compra. Els permisos de les tasques es gestionen per separat.

El catàleg inicial es carrega sense afegir pendents. Cada pestanya desa els noms i les preferències de casa a la subcol·lecció `catalog`. La subcol·lecció `additions` registra les altes i reposicions amb l’hora del servidor, dins de la mateixa transacció que modifica la llista. Desfer una eliminació, editar o corregir una marca de comprat durant el primer minut no genera una reposició. Els dos comptes que comparteixen la compra tenen accés a la mateixa memòria.

«Potser us falta» agrupa les anotacions de cada producte per dia d’Andorra. A partir de tres dies diferents, calcula la mediana dels cinc intervals més recents disponibles. La proposta apareix quan ha passat aquest nombre de dies des de l’última anotació i el producte no està pendent en cap pestanya. L’ajornament compartit (`snoozedAt` al catàleg de casa) el torna a mostrar al cap de set dies si encara toca. Una anotació posterior comença un cicle nou.

Per actualitzar les regles, executa `firebase deploy --only firestore:rules --project llista-compra-5fa49 --config Personal/compra/firebase.json` des de l’arrel del repositori. GitHub Pages serveix la carpeta `Personal/compra/` de la branca principal. Comprova l’enllaç directe i l’accés amb Google al Mac i al mòbil. A l’iPhone, obre l’enllaç a Safari i tria **Compartir → Afegir a la pantalla d’inici**.


### Categories editables

A cada menú, **Edita les categories** permet afegir, reanomenar i eliminar categories. Els noms es desen al document privat `marcbookTasks/{uid}/categories/{menu}` i s’actualitzen als dispositius connectats. Les tasques conserven un identificador de categoria estable. En eliminar-la, apareixen a **Per classificar**, també les ja fetes. **Per classificar** és una destinació permanent. Les categories inicials s’utilitzen fins al primer canvi de cada menú.

Abans de publicar el codi, publica les regles actualitzades de `Personal/tasques/firestore.rules` al projecte `checklist-7cdaf`.
