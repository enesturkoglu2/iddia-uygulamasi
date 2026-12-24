// Firebase ayarları .env dosyasından gelir (bkz. .env.example). Boşsa uygulama
// yalnızca bu telefonda çalışır, davet linki kapalı kalır.
const apiKey = process.env.EXPO_PUBLIC_FIREBASE_API_KEY;
const projectId = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID;
const appId = process.env.EXPO_PUBLIC_FIREBASE_APP_ID;

export const firebaseConfig =
  apiKey && projectId && appId ? { apiKey, projectId, appId, authDomain: `${projectId}.firebaseapp.com` } : null;

export const sharingEnabled = firebaseConfig !== null;

/** Davet sayfasının adresi, örneğin https://proje-adi.web.app */
export const webUrl = process.env.EXPO_PUBLIC_WEB_URL?.replace(/\/+$/, '') || null;

/** Yalnızca geliştirme testi için: Firebase'in bilgisayarda çalışan kopyası. */
export const useEmulator = process.env.EXPO_PUBLIC_FIREBASE_EMULATOR === '1';
