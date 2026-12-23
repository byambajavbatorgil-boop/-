import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  sendPasswordResetEmail,
  updatePassword
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  collection,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyATMlCzVvmD6gXW8knqtOMdOl53f-W7ho0",
  authDomain: "bat-orgil-21802.firebaseapp.com",
  projectId: "bat-orgil-21802",
  storageBucket: "bat-orgil-21802.firebasestorage.app",
  messagingSenderId: "1057153589225",
  appId: "1:1057153589225:web:0af984923df704e2d23578"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

const googleProvider = new GoogleAuthProvider();

function normalizePlayerPayload(uid, email, profile = {}) {
  const area = Number(profile.area ?? profile.score ?? 0) || 0;
  return {
    uid,
    email: email || profile.email || "",
    displayName: profile.displayName || (email ? email.split("@")[0] : "Тоглогч"),
    avatar: typeof profile.avatar === "string" && profile.avatar.length < 300000 ? profile.avatar : "",
    area,
    score: area,
    walk: Number(profile.walk) || 0,
    run: Number(profile.run) || 0,
    bike: Number(profile.bike) || 0,
    captures: Number(profile.captures) || 0,
    streak: Number(profile.streak) || 0,
    lastActiveDate: profile.lastActiveDate || null,
    rank: profile.rank || "Хээрийн отог",
    playerPolyJson: typeof profile.playerPolyJson === "string" ? profile.playerPolyJson : ""
  };
}

export async function registerWithEmail(email, password, profile = {}) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  await setDoc(
    doc(db, "players", cred.user.uid),
    {
      ...normalizePlayerPayload(cred.user.uid, cred.user.email, profile),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
  return cred.user;
}

export async function loginWithEmail(email, password) {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function loginWithGoogle() {
  const cred = await signInWithPopup(auth, googleProvider);
  const ref = doc(db, "players", cred.user.uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(
      ref,
      {
        ...normalizePlayerPayload(cred.user.uid, cred.user.email, {
          displayName: cred.user.displayName || "Тоглогч"
        }),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );
  }
  return cred.user;
}

export async function logoutUser() {
  await signOut(auth);
}

export async function resetPasswordByEmail(email) {
  const cleanEmail = String(email || "").trim();
  if (!cleanEmail) throw new Error("Имэйл хаягаа оруулна уу.");
  await sendPasswordResetEmail(auth, cleanEmail);
}

export async function changeCurrentPassword(newPassword) {
  if (!auth.currentUser) throw new Error("Эхлээд нэвтэрнэ үү.");
  if (!newPassword || newPassword.length < 6) {
    throw new Error("Шинэ нууц үг 6-аас дээш тэмдэгттэй байна.");
  }
  await updatePassword(auth.currentUser, newPassword);
}

export async function savePlayerProfile(uid, data = {}) {
  if (!uid) throw new Error("Missing user uid");
  await setDoc(
    doc(db, "players", uid),
    {
      ...normalizePlayerPayload(uid, data.email || auth.currentUser?.email || "", data),
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
}

export function subscribePlayerProfile(uid, callback) {
  if (!uid) return () => {};
  return onSnapshot(doc(db, "players", uid), (snap) => {
    callback(snap.exists() ? { id: snap.id, ...snap.data() } : null);
  });
}

export function subscribeAllPlayers(callback) {
  return onSnapshot(collection(db, "players"), (snap) => {
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    list.sort((a, b) => (Number(b.area ?? b.score) || 0) - (Number(a.area ?? a.score) || 0));
    callback(list);
  });
}

export function watchAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

window.FirebaseSync = {
  app,
  auth,
  db,
  registerWithEmail,
  loginWithEmail,
  loginWithGoogle,
  logoutUser,
  resetPasswordByEmail,
  changeCurrentPassword,
  savePlayerProfile,
  subscribePlayerProfile,
  subscribeAllPlayers,
  watchAuth
};
