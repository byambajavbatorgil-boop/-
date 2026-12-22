import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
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

export async function registerWithEmail(email, password, profile = {}) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  await savePlayerProfile(cred.user.uid, {
    email: cred.user.email,
    displayName: profile.displayName || cred.user.email.split("@")[0],
    ...profile
  });
  return cred.user;
}

export async function loginWithEmail(email, password) {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function loginWithGoogle() {
  const cred = await signInWithPopup(auth, googleProvider);
  const snap = await getDoc(doc(db, "players", cred.user.uid));
  if (!snap.exists()) {
    await savePlayerProfile(cred.user.uid, {
      email: cred.user.email,
      displayName: cred.user.displayName || "Player"
    });
  }
  return cred.user;
}

export async function logoutUser() {
  await signOut(auth);
}

export async function savePlayerProfile(uid, data) {
  if (!uid) throw new Error("Missing user uid");
  const ref = doc(db, "players", uid);
  await setDoc(
    ref,
    {
      ...data,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
}

export async function loadPlayerProfile(uid) {
  if (!uid) return null;
  const snap = await getDoc(doc(db, "players", uid));
  return snap.exists() ? snap.data() : null;
}

export function subscribePlayerProfile(uid, callback) {
  if (!uid) return () => {};
  const ref = doc(db, "players", uid);
  return onSnapshot(ref, (snap) => {
    callback(snap.exists() ? snap.data() : null);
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
  savePlayerProfile,
  loadPlayerProfile,
  subscribePlayerProfile,
  watchAuth
};
