import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  writeBatch,
  query,
  where
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCABHKEpjqJ8YJ_tmNc3hlfE74fAi1eEvk",
  authDomain: "surplussight.firebaseapp.com",
  projectId: "surplussight",
  storageBucket: "surplussight.firebasestorage.app",
  messagingSenderId: "164112669365",
  appId: "1:164112669365:web:bedf384c1520de6acbbcfc"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

export function watchAuth(onAuthenticated) {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      window.location.replace("./index.html");
      return;
    }
    onAuthenticated(user);
  });
}

export async function signOutUser() {
  await signOut(auth);
  window.location.replace("./index.html");
}

export async function getCollectionDocs(collectionName) {
  const snap = await getDocs(collection(db, collectionName));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function batchSetDocs(collectionName, items, idKey) {
  const chunkSize = 400;
  for (let i = 0; i < items.length; i += chunkSize) {
    const batch = writeBatch(db);
    const slice = items.slice(i, i + chunkSize);
    for (const item of slice) {
      const docId = String(item[idKey]);
      const ref = doc(db, collectionName, docId);
      batch.set(ref, { ...item, updated_at: new Date().toISOString() }, { merge: true });
    }
    await batch.commit();
  }
}

export async function getUserProfile(uid) {
  const snap = await getDoc(doc(db, "users", uid));
  return snap.exists() ? snap.data() : null;
}

export async function saveUserProfile(uid, payload) {
  const ref = doc(db, "users", uid);
  await setDoc(
    ref,
    {
      ...payload,
      updated_at: new Date().toISOString()
    },
    { merge: true }
  );
  return getUserProfile(uid);
}

export async function getVisionConfig() {
  try {
    const snap = await getDoc(doc(db, "app_config", "vision"));
    return snap.exists() ? snap.data() : null;
  } catch (err) {
    console.warn("Unable to read app_config/vision:", err?.message || err);
    return null;
  }
}

export async function createDoc(collectionName, data) {
  const payload = {
    ...data,
    created_at: data.created_at || new Date().toISOString()
  };
  const ref = await addDoc(collection(db, collectionName), payload);
  return { id: ref.id, ...payload };
}

export async function updateDocById(collectionName, docId, updates) {
  const ref = doc(db, collectionName, docId);
  await updateDoc(ref, {
    ...updates,
    updated_at: new Date().toISOString()
  });
}

export async function queryDocsByField(collectionName, field, value) {
  const q = query(collection(db, collectionName), where(field, "==", value));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

