// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore, enableIndexedDbPersistence } from "firebase/firestore";

// Your web app's Firebase configuration
const firebaseConfig = {
  projectId: "meditrack-b4ikp",
  appId: "1:295589447886:web:7e16ab21bd8ffcbf85a89f",
  storageBucket: "meditrack-b4ikp.firebasestorage.app",
  apiKey: "AIzaSyAKXqGTNp9IDLwbaFLPJuzsgwOxyidrT-4",
  authDomain: "meditrack-b4ikp.firebaseapp.com",
  measurementId: "",
  messagingSenderId: "295589447886"
};


// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// Enable offline persistence
enableIndexedDbPersistence(db)
  .catch((err) => {
    if (err.code == 'failed-precondition') {
      // Multiple tabs open, persistence can only be enabled
      // in one tab at a time.
      console.warn("Firestore persistence failed: multiple tabs open.");
    } else if (err.code == 'unimplemented') {
      // The current browser does not support all of the
      // features required to enable persistence
      console.warn("Firestore persistence not available in this browser.");
    }
  });