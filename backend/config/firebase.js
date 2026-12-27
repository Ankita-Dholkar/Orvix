import { cert, initializeApp } from "firebase-admin";
import dotenv from "dotenv";

dotenv.config();

const projectId = process.env.FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;

const privateKey =
  process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

const missingFirebaseConfig = [
  ["FIREBASE_PROJECT_ID", projectId],
  ["FIREBASE_CLIENT_EMAIL", clientEmail],
  ["FIREBASE_PRIVATE_KEY", privateKey],
].filter(([, value]) => !value);

if (missingFirebaseConfig.length > 0) {
  throw new Error(
    `Missing Firebase Admin environment variables: ${missingFirebaseConfig
      .map(([name]) => name)
      .join(", ")}`
  );
}

export const app = initializeApp({
  projectId,
  credential: cert({
    projectId,
    clientEmail,
    privateKey,
  }),
});
