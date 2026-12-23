import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  sendPasswordResetEmail,
  updatePassword,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  doc,
  setDoc,
  updateDoc,
  getDoc,
  collection,
  addDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  arrayUnion
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// Өөрийн Firebase тохиргоог энд тавина
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

function watchAuth(cb) {
  return onAuthStateChanged(auth, cb);
}

async function loginWithEmail(email, password) {
  return signInWithEmailAndPassword(auth, email, password);
}

async function registerWithEmail(email, password, extra = {}) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  if (extra.displayName) {
    await updateProfile(cred.user, { displayName: extra.displayName }).catch(() => {});
  }
  await savePlayerProfile(cred.user.uid, {
    uid: cred.user.uid,
    email,
    displayName: extra.displayName || email.split("@")[0],
    clan: extra.clan || "Хөх Тэнгэр",
    score: extra.score || 0,
    area: extra.area || 0
  });
  return cred;
}

async function loginWithGoogle() {
  const cred = await signInWithPopup(auth, googleProvider);
  await savePlayerProfile(cred.user.uid, {
    uid: cred.user.uid,
    email: cred.user.email || "",
    displayName: cred.user.displayName || "Тоглогч"
  });
  return cred;
}

async function logoutUser() {
  return signOut(auth);
}

async function resetPasswordByEmail(email) {
  return sendPasswordResetEmail(auth, email);
}

async function changeCurrentPassword(newPassword) {
  if (!auth.currentUser) throw new Error("Not authenticated");
  return updatePassword(auth.currentUser, newPassword);
}

async function savePlayerProfile(uid, data) {
  const ref = doc(db, "players", uid);
  await setDoc(
    ref,
    {
      ...data,
      uid,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
}

function subscribePlayerProfile(uid, cb) {
  return onSnapshot(doc(db, "players", uid), (snap) => {
    cb(snap.exists() ? { id: snap.id, ...snap.data() } : null);
  });
}

function subscribeAllPlayers(cb) {
  const q = query(collection(db, "players"), limit(200));
  return onSnapshot(q, (snap) => {
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    cb(list);
  });
}

// --- ОВОГ / БАГ (CLANS) ---
async function saveClan(clanId, clanData) {
  const safeId = String(clanId || clanData.name || "clan")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "_");
  const ref = doc(db, "clans", safeId);
  const existing = await getDoc(ref);
  await setDoc(
    ref,
    {
      ...clanData,
      id: safeId,
      members: existing.exists()
        ? Array.from(new Set([...(existing.data().members || []), ...(clanData.members || [])]))
        : clanData.members || [],
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
  return safeId;
}

async function joinClan(clanId, uid) {
  const ref = doc(db, "clans", clanId);
  await updateDoc(ref, {
    members: arrayUnion(uid),
    updatedAt: serverTimestamp()
  });
}

function subscribeClans(cb) {
  return onSnapshot(collection(db, "clans"), (snap) => {
    cb(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}

// --- ОВГИЙН ЧАТ ---
async function sendClanMessage(clanId, msg) {
  const safeId = String(clanId || "default").trim();
  return addDoc(collection(db, "clans", safeId, "messages"), {
    authorUid: auth.currentUser?.uid || "",
    author: msg.author || "Тоглогч",
    text: String(msg.text || "").slice(0, 240),
    createdAt: serverTimestamp()
  });
}

function subscribeClanMessages(clanId, cb) {
  const safeId = String(clanId || "default").trim();
  const q = query(
    collection(db, "clans", safeId, "messages"),
    orderBy("createdAt", "desc"),
    limit(30)
  );
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}

// --- НАЙЗЫН ХҮСЭЛТ (FRIEND REQUESTS) ---
async function sendFriendRequest(queryOrUid, payload = {}) {
  const fromUid = auth.currentUser?.uid;
  if (!fromUid) throw new Error("Not authenticated");

  let toUid = payload.toUid || "";
  if (!toUid && queryOrUid.includes("@")) {
    const q = query(collection(db, "players"), where("email", "==", queryOrUid.trim()), limit(1));
    const snap = await new Promise((resolve) => {
      const unsub = onSnapshot(q, (s) => {
        unsub();
        resolve(s);
      });
    });
    if (!snap.empty) toUid = snap.docs[0].id;
  } else if (!toUid) {
    toUid = queryOrUid.trim();
  }

  if (!toUid) throw new Error("Тоглогч олдсонгүй");

  return addDoc(collection(db, "friendRequests"), {
    fromUid,
    fromName: payload.fromName || auth.currentUser.displayName || auth.currentUser.email || "Тоглогч",
    toUid,
    status: "pending",
    createdAt: serverTimestamp()
  });
}

function subscribeFriendRequests(uid, cb) {
  const q = query(collection(db, "friendRequests"), where("toUid", "==", uid));
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}

async function respondFriendRequest(reqId, accept) {
  const ref = doc(db, "friendRequests", reqId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const data = snap.data();

  await updateDoc(ref, {
    status: accept ? "accepted" : "declined",
    respondedAt: serverTimestamp()
  });

  if (accept && data.fromUid && data.toUid) {
    await setDoc(doc(db, "players", data.toUid), { friends: arrayUnion(data.fromUid) }, { merge: true });
    await setDoc(doc(db, "players", data.fromUid), { friends: arrayUnion(data.toUid) }, { merge: true });
  }
}

// --- БУЛААЛТЫН ТҮҮХ (FEED) ---
async function saveFeedEvent(uid, entry) {
  return addDoc(collection(db, "feed"), {
    uid,
    text: entry.text,
    timeLabel: entry.time || "",
    createdAt: serverTimestamp()
  });
}

function subscribeFeed(cb) {
  const q = query(collection(db, "feed"), orderBy("createdAt", "desc"), limit(25));
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}

window.FirebaseSync = {
  watchAuth,
  loginWithEmail,
  registerWithEmail,
  loginWithGoogle,
  logoutUser,
  resetPasswordByEmail,
  changeCurrentPassword,
  savePlayerProfile,
  subscribePlayerProfile,
  subscribeAllPlayers,
  saveClan,
  joinClan,
  subscribeClans,
  sendClanMessage,
  subscribeClanMessages,
  sendFriendRequest,
  subscribeFriendRequests,
  respondFriendRequest,
  saveFeedEvent,
  subscribeFeed
};
