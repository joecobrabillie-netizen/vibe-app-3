import { cert, initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import firebaseConfig from '../../firebase-applet-config.json';

// Sur Render, pas d'Application Default Credentials : le certificat de compte
// de service est fourni via FIREBASE_SERVICE_ACCOUNT_B64 (JSON encodé en base64).
const serviceAccountB64 = process.env['FIREBASE_SERVICE_ACCOUNT_B64'];

const adminApp = getApps().length
  ? getApp()
  : serviceAccountB64
    ? initializeApp({
        credential: cert(JSON.parse(Buffer.from(serviceAccountB64, 'base64').toString('utf8'))),
      })
    : initializeApp({
        projectId: firebaseConfig.projectId,
      });

export const adminAuth = getAuth(adminApp);
