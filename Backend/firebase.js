import admin from "firebase-admin";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS
    || resolve(__dirname, "serviceAccountKey.json");

// The Firestore collection that the "Trigger Email" extension watches.
// Default is "mail". If you configured the extension with a different name,
// set MAIL_COLLECTION env var.
export const MAIL_COLLECTION = process.env.MAIL_COLLECTION || "mail";

let app = null;
let initialized = false;

export function initFirebase() {
    if (app) return app;

    if (!existsSync(credentialsPath)) {
        throw new Error(
            `Service account key not found at ${credentialsPath}. ` +
            `Download it from Firebase Console -> Project Settings -> Service Accounts ` +
            `-> Generate new private key, then save as Backend/serviceAccountKey.json.`
        );
    }

    const serviceAccount = JSON.parse(readFileSync(credentialsPath, "utf-8"));

    app = admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
    });

    initialized = true;
    console.log(`Firebase Admin initialized for project: ${serviceAccount.project_id}`);
    console.log(`Mail collection (Trigger Email watches this): "${MAIL_COLLECTION}"`);
    return app;
}

export function getDb() {
    if (!app) initFirebase();
    return admin.firestore();
}

export function isInitialized() {
    return initialized;
}

export { admin };
