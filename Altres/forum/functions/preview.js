// The local preview connects only to the demo project's loopback emulator.
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { serverKeys, deliver } = require("./delivery");
async function sendWithRetry(db, doc, before, after) {
  for (const delay of [0, 5000, 30000]) {
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
    try {
      await deliver(db, doc.ref.parent.parent.id, doc.id, before, after);
      return;
    } catch {
      /* A retry rechecks whether the teacher has already answered. */
    }
  }
  console.error(
    "El servei no ha acceptat l’avís local després de tres intents.",
  );
}

function startPreviewPush() {
  process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8139";
  const db = getFirestore(initializeApp({ projectId: "demo-forum" }));
  const previous = new Map();
  let initial = true;
  db.collectionGroup("threads")
    .where("pending", "==", true)
    .onSnapshot(
      (snap) => {
        for (const change of snap.docChanges()) {
          const doc = change.doc,
            path = doc.ref.path;
          if (change.type === "removed") {
            previous.delete(path);
            continue;
          }
          const data = doc.data(),
            before = previous.get(path);
          previous.set(path, data);
          if (!initial) void sendWithRetry(db, doc, before, data);
        }
        initial = false;
      },
      () =>
        console.error("El servei de mostra necessita l’emulador de Firestore."),
    );
  return async () => ({ publicKey: (await serverKeys(db)).publicKey });
}
module.exports = { startPreviewPush };
