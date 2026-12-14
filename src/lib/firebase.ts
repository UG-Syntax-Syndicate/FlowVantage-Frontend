import { initializeApp } from 'firebase/app'
import {
  browserPopupRedirectResolver,
  browserSessionPersistence,
  connectAuthEmulator,
  GoogleAuthProvider,
  initializeAuth,
  OAuthProvider,
} from 'firebase/auth'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export const app = initializeApp(firebaseConfig)

/**
 * Signed-in state lives in sessionStorage, not IndexedDB: closing the tab or
 * the browser signs you out, and reopening the app the next day asks for a
 * password again. With Firebase's default (local) persistence a device stayed
 * signed in indefinitely and the app silently minted a fresh backend session
 * from it. The backend enforces the same rule independently - it refuses a
 * Firebase sign-in older than SESSION_MAX_SIGNIN_AGE_HOURS.
 */
export const auth = initializeAuth(app, {
  persistence: browserSessionPersistence,
  popupRedirectResolver: browserPopupRedirectResolver,
})

// Earlier builds kept the Firebase user (including its long-lived refresh
// token) in IndexedDB. Nothing reads it any more; delete it so the credential
// does not sit on the device.
try {
  indexedDB?.deleteDatabase('firebaseLocalStorageDb')
} catch {
  // IndexedDB unavailable (private mode) - nothing was stored there.
}

// Firebase is strictly an auth provider - profile data and audit logs live
// in the FlowVantage-Backend (Neon/Postgres) instead, and images upload
// straight to Cloudinary (see src/lib/cloudinaryUpload.ts). No Firestore, no
// Storage.
//
// Local dev only: routes Auth calls to a local emulator (see `npm run
// emulators`) so test sign-ups never touch the real Firebase project.
if (import.meta.env.DEV && import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
}

export const googleProvider = new GoogleAuthProvider()

export const microsoftProvider = new OAuthProvider('microsoft.com')
microsoftProvider.setCustomParameters({ prompt: 'select_account', tenant: 'common' })
