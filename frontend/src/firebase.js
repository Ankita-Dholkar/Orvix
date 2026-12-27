import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: "automate-ai-32da5.firebaseapp.com",
  projectId: "automate-ai-32da5",
  storageBucket: "automate-ai-32da5.firebasestorage.app",
  messagingSenderId: "967792306758",
  appId: "1:967792306758:web:a7a50a9a64d77fa31ef847",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

