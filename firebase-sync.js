import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';
import {
  getFirestore,
  doc,
  setDoc,
  collection,
  onSnapshot,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';
import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-storage.js';

const firebaseConfig = {
  apiKey: 'AIzaSyBDMLsvneN0_Xby3QEifBH2jrIHwFAOXEY',
  authDomain: 'bat-orgil-1c2e5.firebaseapp.com',
  projectId: 'bat-orgil-1c2e5',
  storageBucket: 'bat-orgil-1c2e5.firebasestorage.app',
  messagingSenderId: '1052864749314',
  appId: '1:1052864749314:web:dfe1eb79dfc402b513ec1b'
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export async function registerPlayer(email, password, name) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  await setDoc(doc(db, 'players', cred.user.uid), {
    name: name.trim() || 'Талын Эзэн',
    email,
    avatarUrl: '',
    area: 0,
    walk: 0,
    run: 0,
    bike: 0,
    streak: 0,
    captures: 0,
    rank: 'Хээрийн отог',
    badges: [],
    updatedAt: serverTimestamp()
  }, { merge: true });
  return cred.user;
}

export async function loginPlayer(email, password) {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export function logoutPlayer() {
  return signOut(auth);
}

export async function uploadAvatarFile(uid, file) {
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
  const storageRef = ref(storage, `avatars/${uid}/profile.${ext}`);
  await uploadBytes(storageRef, file, { contentType: file.type || 'image/jpeg' });
  const url = await getDownloadURL(storageRef);
  await setDoc(doc(db, 'players', uid), { avatarUrl: url, updatedAt: serverTimestamp() }, { merge: true });
  return url;
}

export async function syncPlayerStats(uid, payload) {
  if (!uid) return;
  await setDoc(doc(db, 'players', uid), {
    ...payload,
    updatedAt: serverTimestamp()
  }, { merge: true });
}

export function subscribeLeaderboard(onUpdate) {
  return onSnapshot(collection(db, 'players'), (snap) => {
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    onUpdate(list);
  });
}

export function watchAuth(callback) {
  return onAuthStateChanged(auth, callback);
}
