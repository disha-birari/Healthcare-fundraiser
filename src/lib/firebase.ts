import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, enableIndexedDbPersistence } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyASJxGED6W5rzhhhZTGpbagj8vl-QSGoOM",
  authDomain: "disha21.firebaseapp.com",
  projectId: "disha21",
  storageBucket: "disha21.firebasestorage.app",
  messagingSenderId: "201383521403",
  appId: "1:201383521403:web:1659ebe617f9dd82f9c6de"
};

// Ensure Firebase is only initialized once
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);
export const db = getFirestore(app);

// Enable offline local caching for low-connectivity emergency wards
if (typeof window !== 'undefined') {
  try {
    enableIndexedDbPersistence(db).catch((err) => {
      if (err.code === 'failed-precondition') {
        // Multiple tabs open, persistence can only be enabled in one tab at a time.
      } else if (err.code === 'unimplemented') {
        // The current browser does not support all of the features required to enable persistence
      }
    });
  } catch {
    // Ignore duplicate initialization errors
  }
}

