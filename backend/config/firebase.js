import { cert, initializeApp } from "firebase-admin";
import dotenv from "dotenv";
import { readFileSync } from "node:fs";

dotenv.config();

const serviceAccountMetadata = process.env.FIREBASE_SERVICE_ACCOUNT_JSON
  ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)
  : JSON.parse(
      readFileSync(new URL("../serviceAccountKey.json", import.meta.url), "utf8")
    );

const privateKey =
  process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n") ||
  serviceAccountMetadata.private_key;

if (!privateKey) {
  throw new Error("FIREBASE_PRIVATE_KEY is required for Firebase Admin.");
}

const serviceAccount = {
  ...serviceAccountMetadata,
  private_key_id:
    process.env.FIREBASE_PRIVATE_KEY_ID ||
    serviceAccountMetadata.private_key_id,
  private_key: privateKey,
};

export const app = initializeApp({
  projectId: serviceAccount.project_id,
  credential: cert(serviceAccount),
});
