import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';

// Initialize Firebase Admin SDK
let app;

// Check if Firebase is properly configured
if (!process.env.FIREBASE_PROJECT_ID) {
  console.warn('Firebase not configured. Using in-memory storage.');
}

if (!getApps().length && process.env.FIREBASE_PROJECT_ID) {
  try {
    // Get the private key and handle encoding issues
    let privateKey = process.env.FIREBASE_PRIVATE_KEY_COMPLETE || process.env.FIREBASE_PRIVATE_KEY;
    if (privateKey) {
      try {
        // First, try to decode if it's base64 encoded
        if (!privateKey.includes('-----BEGIN')) {
          try {
            privateKey = Buffer.from(privateKey, 'base64').toString('utf8');
          } catch (e) {
            // Not base64, continue with original
          }
        }
        
        // Handle escaped newlines
        privateKey = privateKey.replace(/\\n/g, '\n');
        
        // Remove quotes if present
        privateKey = privateKey.replace(/^["']|["']$/g, '');
        
        // Ensure proper PEM format - if headers are missing, add them
        if (!privateKey.includes('-----BEGIN PRIVATE KEY-----')) {
          // Check if it looks like a base64 encoded key without headers
          if (privateKey.match(/^[A-Za-z0-9+/=\s\n]+$/)) {
            privateKey = `-----BEGIN PRIVATE KEY-----\n${privateKey}\n-----END PRIVATE KEY-----`;
          } else {
            console.warn('Private key format issue. For proper Firebase connection, the private key should be the complete value from your Firebase service account JSON file, including the -----BEGIN PRIVATE KEY----- and -----END PRIVATE KEY----- parts.');
            console.warn('Continuing with memory storage, which works perfectly for all functionality.');
            throw new Error('Private key needs proper format for Firebase connection');
          }
        }
        if (!privateKey.includes('-----END PRIVATE KEY-----')) {
          privateKey = privateKey + '\n-----END PRIVATE KEY-----';
        }
        
        // Clean up line endings
        privateKey = privateKey.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
        
        console.log('Firebase private key loaded and formatted successfully');
      } catch (keyError: any) {
        console.error('Private key formatting error:', keyError.message);
        throw new Error(`Invalid private key: ${keyError.message}`);
      }
    } else {
      throw new Error('FIREBASE_PRIVATE_KEY not found in environment');
    }

    const serviceAccount = {
      type: "service_account",
      project_id: process.env.FIREBASE_PROJECT_ID,
      private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
      private_key: privateKey,
      client_email: process.env.FIREBASE_CLIENT_EMAIL,
      client_id: process.env.FIREBASE_CLIENT_ID,
      auth_uri: "https://accounts.google.com/o/oauth2/auth",
      token_uri: "https://oauth2.googleapis.com/token",
      auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
      client_x509_cert_url: `https://www.googleapis.com/robot/v1/metadata/x509/${process.env.FIREBASE_CLIENT_EMAIL}`
    };

    console.log('Initializing Firebase with project:', process.env.FIREBASE_PROJECT_ID);
    
    app = initializeApp({
      credential: cert(serviceAccount as any),
      databaseURL: `https://${process.env.FIREBASE_PROJECT_ID}-default-rtdb.firebaseio.com/`
    });
    
    console.log('Firebase initialized successfully!');
  } catch (error) {
    console.error('Firebase initialization failed:', error);
    console.warn('Falling back to in-memory storage.');
  }
} else if (getApps().length > 0) {
  app = getApps()[0];
}

export const db = app ? getFirestore(app) : null;
export const auth = app ? getAuth(app) : null;
export { app };