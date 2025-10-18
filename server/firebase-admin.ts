import admin from "firebase-admin";

// Initialize Firebase Admin SDK
if (!admin.apps.length) {
  try {
    // Try to use service account key if available
    const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_KEY 
      ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY)
      : null;

    if (serviceAccount) {
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        projectId: process.env.FIREBASE_PROJECT_ID
      });
    } else {
      // Fallback to default credentials or emulator
      admin.initializeApp({
        projectId: process.env.FIREBASE_PROJECT_ID || "demo-project"
      });
    }
  } catch (error) {
    console.log("Firebase Admin initialization error:", error);
    // Initialize with minimal config for development
    admin.initializeApp({
      projectId: "demo-project"
    });
  }
}

export const adminDb = admin.firestore();
export const adminAuth = admin.auth();

export default admin;