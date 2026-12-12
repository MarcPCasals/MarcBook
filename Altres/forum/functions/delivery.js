const webpush = require("web-push");
const { createHash } = require("node:crypto");

async function serverKeys(db) {
  const ref = db.doc("forumPushPrivate/vapid");
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists) return snap.data();
    const keys = webpush.generateVAPIDKeys();
    tx.create(ref, keys);
    return keys;
  });
}

function validEndpoint(value) {
  try {
    const url = new URL(value);
    const host = url.hostname;
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      (host === "fcm.googleapis.com" ||
        host.endsWith(".push.apple.com") ||
        host.endsWith(".push.services.mozilla.com") ||
        host.endsWith(".notify.windows.com"))
    );
  } catch {
    return false;
  }
}

function version(data) {
  return data?.requestedAt ? data.requestedAt.valueOf() : null;
}

// Only explicit requests and new student messages in an open teacher thread advance the timestamp.
async function deliver(
  db,
  roomId,
  threadId,
  before,
  after,
  send = webpush.sendNotification.bind(webpush),
) {
  const stamp = version(after);
  if (
    !after?.pending ||
    after.target !== "teacher" ||
    !stamp ||
    stamp === version(before)
  )
    return;
  const room = db.doc("forumClasses/" + roomId);
  const [roomSnap, current] = await Promise.all([
    room.get(),
    room.collection("threads").doc(threadId).get(),
  ]);
  const owner = roomSnap.get("owner");
  if (
    !owner ||
    after.requestedBy === owner ||
    !current.data()?.pending ||
    version(current.data()) !== stamp
  )
    return;
  const devices = await db
    .collection("forumUsers")
    .doc(owner)
    .collection("pushDevices")
    .get();
  if (devices.empty) return;
  const keys = await serverKeys(db);
  const topic = createHash("sha256")
    .update(roomId + "/" + threadId)
    .digest("base64url")
    .slice(0, 32);
  const payload = JSON.stringify({ thread: threadId });
  await Promise.all(
    devices.docs.map(async (device) => {
      const { endpoint, p256dh, auth } = device.data();
      if (!validEndpoint(endpoint)) return;
      const receipt = device.ref.collection("sent").doc(threadId);
      if ((await receipt.get()).get("stamp") >= stamp) return;
      try {
        await send({ endpoint, keys: { p256dh, auth } }, payload, {
          TTL: 3600,
          topic,
          timeout: 12000,
          vapidDetails: { subject: "mailto:mperezc@educand.ad", ...keys },
        });
      } catch (e) {
        if ([404, 410].includes(e.statusCode)) {
          await device.ref.delete();
          return;
        }
        if ([400, 413].includes(e.statusCode)) return;
        throw new Error("Enviament Web Push pendent de reintent.");
      }
      await receipt.set({ stamp });
    }),
  );
}

module.exports = { serverKeys, deliver };
