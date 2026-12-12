# Fòrum de classe

Cada espai té un professor i un codi d’entrada. L’alumnat inicia sessió amb Google i introdueix el codi una vegada. En tornar-hi amb el mateix compte, retroba les seves classes i els seus fils. El codi dona accés a qui el rep i convé compartir-lo dins del grup.

**Puc ajudar** mostra els dubtes d’altres alumnes que demanen ajuda als companys i encara esperen resposta. **Dona una pista** porta directament al camp per escriure-la. L’autor pot retrobar la pregunta a **Els meus dubtes** i marcar la resposta que li ha servit.

Qualsevol membre de la classe pot fer servir **Obre un tema** per agrupar preguntes. Dins d’un tema o d’una pregunta, **Obre un subtema** crea un fil amb respostes i resolució pròpies. El botó amb el títol del fil d’origen permet tornar-hi.

## Provar-lo al Mac

La previsualització és a [Fòrum de mostra](http://127.0.0.1:5039/Altres/forum/). Tria **Professor**, **Ona** o **Nil**. El botó **Surt** permet canviar de paper. Per veure com un dubte o una resposta apareixen en directe, obre la segona sessió en una finestra privada.

Instal·la les dependències del servei d’avisos una vegada amb `npm ci --prefix functions`.

Per reprendre la mostra després d’aturar-la, executa aquesta ordre des d’`Altres/forum/`, amb Node, Java i Firebase CLI instal·lats.

```sh
firebase emulators:exec --project demo-forum --config firebase.demo.json --only auth,firestore --import=.mostra --export-on-exit=.mostra 'node preview.mjs'
```

La carpeta local `.mostra` conserva les dades fictícies entre sessions. En una còpia nova, si encara no existeix, els emuladors comencen buits. Entra com a **Professor**, obre una classe i copia’n el codi. Després entra com a **Ona** o **Nil** i fes servir **Entra amb un codi**. La pàgina carrega els mòduls web de Firebase 12.13.0. Per fer la prova sense Internet, la variable opcional `FORUM_FIREBASE_SDK` pot apuntar a una còpia local del paquet `firebase` d’aquesta versió.

## Accés compartit a MarcBook

[Àgora](https://marcpcasals.github.io/MarcBook/Altres/forum/) utilitza Google, Analytics i la base de dades Firestore `(default)` del projecte `agora-forum-a3420`, a Madrid. El domini autoritzat per a l’accés amb Google és `marcpcasals.github.io`.

Per actualitzar els permisos des d’aquesta carpeta, executa `firebase deploy --only firestore:rules --project agora-forum-a3420 --config firebase.json`.

Entra amb el compte docent de MarcBook, obre una classe i comparteix-ne el codi. Per habilitar un altre professor, crea a Firestore el document `forumTeachers/UID` amb el camp booleà `enabled: true`. Per retirar el permís d’obrir noves classes, canvia el camp a `false`. La propietat de les classes ja obertes es conserva.

## Avisos al professor

**Avisos al professor** reuneix els fils pendents de totes les classes obertes pel compte. S’activa quan un alumne publica per al professor, li deriva un dubte o continua un fil obert adreçat al professor. Tocar un avís obre el fil. Respondre o marcar-lo com a resolt el retira dels pendents.

A la mostra local, dins del desplegable, **Activa els avisos en aquest dispositiu** demana el permís de notificacions. La subscripció es pot activar en diversos dispositius i desactivar en cadascun. Sortir del compte desactiva la subscripció d’aquest navegador. La notificació de sistema porta només un text genèric i un identificador de fil. El compte docent ha d’iniciar sessió per obrir-lo.

A la mostra del Mac, el servidor local i els emuladors han de continuar en marxa amb connexió a Internet. Pots tancar la pestanya. A l’iPhone o l’iPad cal una versió accessible per HTTPS, afegir-la a la pantalla d’inici i concedir el permís des d’allà.

La versió pública ofereix els avisos dins del fòrum. Per activar també Web Push cal desplegar el servei de Firebase Functions `agora` amb un pla compatible i configurar `pushKeyUrl` a `push.js` amb l’adreça de la funció `agoraPushKey`. La clau privada Web Push es genera al servidor i es desa en un document sense accés de client. Les còpies de l’emulador amb subscripcions o claus són privades.
