'use client';

import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import {
  Firestore,
  connectFirestoreEmulator,
  getFirestore,
} from 'firebase/firestore';

export interface FirebaseClientConfigStatus {
  configured: boolean;
  emulatorHost: string | null;
  projectId: string | null;
}

const firebaseWebConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() || undefined,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() || undefined,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || undefined,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() || undefined,
  messagingSenderId:
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim() || undefined,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim() || undefined,
};

const emulatorHost = process.env.NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST?.trim() || null;

let cachedClientApp: FirebaseApp | null = null;
let cachedClientDb: Firestore | null = null;
let emulatorConnected = false;

export function getFirebaseClientStatus(): FirebaseClientConfigStatus {
  const configured = Boolean(
    (firebaseWebConfig.projectId && firebaseWebConfig.apiKey) || emulatorHost
  );
  return {
    configured,
    emulatorHost,
    projectId: firebaseWebConfig.projectId ?? (emulatorHost ? 'vietnamxanh-local' : null),
  };
}

/**
 * Tra ve Firebase Web App neu da cau hinh bien NEXT_PUBLIC_FIREBASE_* hoac Emulator.
 * Khong nem loi neu chua cau hinh de tranh anh huong giao dien SSR/Static.
 */
export function getFirebaseClientApp(): FirebaseApp | null {
  const status = getFirebaseClientStatus();
  if (!status.configured) return null;
  if (cachedClientApp) return cachedClientApp;

  if (getApps().length > 0) {
    cachedClientApp = getApp();
    return cachedClientApp;
  }

  cachedClientApp = initializeApp({
    ...firebaseWebConfig,
    projectId: status.projectId ?? undefined,
    apiKey: firebaseWebConfig.apiKey ?? 'local-emulator-key',
  });
  return cachedClientApp;
}

/**
 * Tra ve Firestore Client SDK (chi dung cho doc cong khai khi duoc bat).
 * Moi thao tac ghi ket qua quet va danh gia rui ro chi duoc phep qua Admin SDK o server.
 */
export function getClientFirestore(): Firestore | null {
  if (cachedClientDb) return cachedClientDb;
  const app = getFirebaseClientApp();
  if (!app) return null;

  const db = getFirestore(app);
  if (emulatorHost && !emulatorConnected) {
    const [host, rawPort] = emulatorHost.split(':');
    const port = Number(rawPort || 8080);
    if (host && Number.isFinite(port)) {
      connectFirestoreEmulator(db, host, port);
      emulatorConnected = true;
    }
  }

  cachedClientDb = db;
  return cachedClientDb;
}
