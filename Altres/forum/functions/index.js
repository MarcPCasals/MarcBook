const { onRequest } = require("firebase-functions/v2/https");
const { onDocumentWritten } = require("firebase-functions/v2/firestore");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { serverKeys, deliver } = require("./delivery");
initializeApp();
const db = getFirestore();
const region = "europe-southwest1";
exports.agoraPushKey = onRequest({ region, cors: true }, async (req, res) => {
  if (req.method !== "GET") return res.sendStatus(405);
  res.json({ publicKey: (await serverKeys(db)).publicKey });
});
exports.agoraTeacherPush = onDocumentWritten(
  {
    region,
    retry: true,
    document: "forumClasses/{room}/threads/{thread}",
  },
  async (event) => {
    if (!event.data) return;
    await deliver(
      db,
      event.params.room,
      event.params.thread,
      event.data.before.data(),
      event.data.after.data(),
    );
  },
);
