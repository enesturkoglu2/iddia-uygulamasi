import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FirebaseApp } from 'firebase/app';
// @ts-expect-error firebase bu işlevi yalnızca telefon sürümünün tiplerinde gösteriyor.
import { getReactNativePersistence, initializeAuth } from 'firebase/auth';

/** Kimlik telefonda saklanır, uygulama kapanınca kaybolmaz. */
export const createAuth = (app: FirebaseApp) =>
  initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
