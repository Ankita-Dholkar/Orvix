import { cert, initializeApp } from "firebase-admin";
import dotenv from "dotenv";
import { readFileSync } from "node:fs";

dotenv.config();

const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_JSON
  ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)
  : JSON.parse(
      readFileSync(new URL("../serviceAccountKey.json", import.meta.url), "utf8")
    );

export const app = initializeApp({
  projectId: serviceAccount.project_id,
  credential: cert(serviceAccount),
});
