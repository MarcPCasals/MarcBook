import { initializeApp } from "https://www.gstatic.com/firebasejs/12.13.0/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  connectAuthEmulator,
  signInWithCredential,
} from "https://www.gstatic.com/firebasejs/12.13.0/firebase-auth.js";
import {
  getFirestore,
  doc,
  collection,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  where,
  writeBatch,
  addDoc,
  setDoc,
  deleteDoc,
  updateDoc,
  runTransaction,
  serverTimestamp,
  connectFirestoreEmulator,
} from "https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js";

export const demo =
  ["localhost", "127.0.0.1"].includes(location.hostname) &&
  location.port === "5039";
const firebaseConfig = {
  apiKey: "AIzaSyCmqJ_7yODTl7u5yiccgGUii3XIs9IVTCg",
  authDomain: "agora-forum-a3420.firebaseapp.com",
  projectId: "agora-forum-a3420",
  storageBucket: "agora-forum-a3420.firebasestorage.app",
  messagingSenderId: "1052471465385",
  appId: "1:1052471465385:web:154baeee6ccbb3a992e0b8",
  measurementId: "G-37VNYKY16P",
};
const app = initializeApp(
  demo
    ? {
        apiKey: "demo-forum-key",
        projectId: "demo-forum",
        authDomain: "demo-forum.firebaseapp.com",
        appId: "1:1052471465385:web:demo",
      }
    : firebaseConfig,
);
const auth = getAuth(app);
const db = getFirestore(app);
if (!demo) {
  import("https://www.gstatic.com/firebasejs/12.13.0/firebase-analytics.js")
    .then(async ({ getAnalytics, isSupported }) => {
      if (await isSupported()) getAnalytics(app);
    })
    .catch(() => console.info("Analítica no disponible en aquest navegador."));
}
if (demo) {
  connectAuthEmulator(auth, "http://127.0.0.1:9139", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8139);
}
const classRef = (code) => doc(db, "forumClasses", code);
const membership = (code) =>
  doc(db, "forumUsers", auth.currentUser.uid, "classes", code);
const threads = (code) => collection(classRef(code), "threads");
const thread = (code, id) => doc(threads(code), id);
const identity = () => ({
  author: auth.currentUser.uid,
  name: (auth.currentUser.displayName || "Participant").slice(0, 80),
  created: serverTimestamp(),
});
const entries = (snap) => snap.docs.map((d) => ({ ...d.data(), id: d.id }));
export const onUser = (cb) => onAuthStateChanged(auth, cb);
export const logout = () => signOut(auth);
export const login = () =>
  signInWithPopup(
    auth,
    new GoogleAuthProvider().setCustomParameters({ prompt: "select_account" }),
  );
export async function sample(profile) {
  if (!demo) throw Error();
  const profiles = {
    docent: ["Professor de mostra", "mperezc@educand.ad"],
    ona: ["Ona", "ona@example.test"],
    nil: ["Nil", "nil@example.test"],
  };
  const [name, email] = profiles[profile];
  await signInWithCredential(
    auth,
    GoogleAuthProvider.credential(
      JSON.stringify({
        sub: "forum-demo-" + profile,
        name,
        email,
        email_verified: true,
      }),
    ),
  );
}
export async function isTeacher(user) {
  return (
    user.emailVerified &&
    (user.email === "mperezc@educand.ad" ||
      (await getDoc(doc(db, "forumTeachers", user.uid))).data()?.enabled ===
        true)
  );
}
export function watchClasses(user, cb, fail) {
  let version = 0;
  const stop = onSnapshot(
    collection(db, "forumUsers", user.uid, "classes"),
    async (snap) => {
      const current = ++version;
      try {
        const rooms = await Promise.all(
          snap.docs.map((row) => getDoc(classRef(row.id))),
        );
        if (current === version)
          cb(
            rooms
              .map((r) => ({ id: r.id, ...r.data() }))
              .sort((a, b) => a.name.localeCompare(b.name, "ca")),
          );
      } catch (e) {
        if (current === version) fail(e);
      }
    },
    fail,
  );
  return () => {
    version++;
    stop();
  };
}
export async function openClass(name) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const code = Array.from(
    crypto.getRandomValues(new Uint8Array(16)),
    (n) => alphabet[n % 32],
  ).join("");
  const batch = writeBatch(db);
  batch.set(classRef(code), { name, owner: auth.currentUser.uid });
  batch.set(membership(code), { joined: serverTimestamp() });
  await batch.commit();
  return code;
}
export async function joinClass(code) {
  if (!(await getDoc(membership(code))).exists())
    await setDoc(membership(code), { joined: serverTimestamp() });
  return code;
}
export function watchThreads(room, cb, fail) {
  // Older threads predate the marker. Read at most one answer by the class teacher.
  const historical = new Map();
  let current = [];
  let watching = true;
  const publish = () =>
    cb(
      current.map((row) =>
        historical.get(row.id)?.found ? { ...row, teacherReplied: true } : row,
      ),
    );
  const stop = onSnapshot(
    threads(room.id),
    (snap) => {
      current = entries(snap);
      publish();
      for (const row of current) {
        if (row.teacherReplied !== undefined || !row.count) continue;
        const cached = historical.get(row.id);
        if (cached?.found || cached?.count === row.count) continue;
        const entry = { count: row.count, found: false };
        historical.set(row.id, entry);
        const replies = collection(thread(room.id, row.id), "replies");
        getDocs(query(replies, where("author", "==", room.owner), limit(1)))
          .then((result) => {
            if (watching && historical.get(row.id) === entry && !result.empty) {
              entry.found = true;
              publish();
            }
          })
          .catch((error) => {
            if (watching && historical.get(row.id) === entry) {
              historical.delete(row.id);
              fail(error);
            }
          });
      }
    },
    fail,
  );
  return () => {
    watching = false;
    stop();
  };
}
export const watchTeacherRequests = (code, cb, fail) =>
  onSnapshot(
    query(threads(code), where("pending", "==", true)),
    (snap) => cb(entries(snap)),
    fail,
  );
const requestStamp = () => ({
  requestedBy: auth.currentUser.uid,
  requestedAt: serverTimestamp(),
});
export const watchReplies = (code, id, cb, fail) =>
  onSnapshot(
    collection(thread(code, id), "replies"),
    { includeMetadataChanges: true },
    (snap) => cb(entries(snap), snap.metadata.fromCache),
    fail,
  );
export const watchMyVote = (code, id, cb, fail) =>
  onSnapshot(
    doc(thread(code, id), "votes", auth.currentUser.uid),
    (snap) => cb(snap.exists()),
    fail,
  );
export const post = (code, fields) =>
  addDoc(threads(code), {
    ...identity(),
    ...fields,
    accepted: "",
    count: 0,
    voteCount: 0,
    lastReply: "",
    teacherReplied: false,
    pending: fields.target === "teacher",
    ...(fields.target === "teacher" ? requestStamp() : {}),
  });
export async function reply(code, id, body) {
  const parent = thread(code, id);
  const ref = doc(collection(parent, "replies"));
  const actor = identity();
  await runTransaction(db, async (tx) => {
    const record = (await tx.get(parent)).data();
    const owner = (await tx.get(classRef(code))).data().owner;
    const addressed =
      record.target === "teacher" && !record.accepted && actor.author !== owner;
    tx.set(ref, { ...actor, body });
    tx.update(parent, {
      count: record.count + 1,
      lastReply: ref.id,
      pending: addressed,
      ...(actor.author === owner ? { teacherReplied: true } : {}),
      ...(addressed ? requestStamp() : {}),
    });
  });
}
export async function vote(code, id, remove) {
  const parent = thread(code, id);
  const ref = doc(parent, "votes", auth.currentUser.uid);
  await runTransaction(db, async (tx) => {
    const record = (await tx.get(parent)).data();
    const exists = (await tx.get(ref)).exists();
    if (exists !== remove) return;
    if (remove) tx.delete(ref);
    else tx.set(ref, { value: true });
    tx.update(parent, {
      voteCount: (record.voteCount ?? 0) + (remove ? -1 : 1),
    });
  });
}
export const escalate = (code, id) =>
  updateDoc(thread(code, id), {
    target: "teacher",
    pending: true,
    ...requestStamp(),
  });
export const accept = (code, id, answer) =>
  updateDoc(thread(code, id), { accepted: answer, pending: false });

export async function pushDevice(uid, subscription) {
  const { endpoint, keys } = subscription.toJSON();
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(endpoint),
  );
  const id = Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  const device = doc(db, "forumUsers", uid, "pushDevices", id);
  return {
    exists: async () => (await getDoc(device)).exists(),
    save: (room) =>
      setDoc(device, { endpoint, p256dh: keys.p256dh, auth: keys.auth, room }),
    remove: () => deleteDoc(device),
  };
}
export const lookupThread = async (code, id) =>
  (await getDoc(thread(code, id))).exists();
