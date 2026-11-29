import {
  App,
  applicationDefault,
  cert,
  getApps,
  initializeApp,
} from 'firebase-admin/app';
import { Firestore, getFirestore } from 'firebase-admin/firestore';

export type FirebaseConnectionMode =
  | 'connected_cloud'
  | 'connected_emulator'
  | 'local_json_fallback';

export interface FirebaseConnectionStatus {
  mode: FirebaseConnectionMode;
  configured: boolean;
  projectId: string | null;
  emulatorHost: string | null;
  detail: string;
}

const globalForFirebase = globalThis as unknown as {
  __vnxFirebaseAdminApp?: App;
  __vnxFirebaseAdminDb?: Firestore;
  __vnxFirebaseSettingsApplied?: boolean;
};

function resolveCredentialsConfig() {
  const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST?.trim() || null;
  const projectId =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() ||
    null;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim() || null;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.trim() || null;
  const googleAppCreds = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim() || null;

  return {
    emulatorHost,
    projectId,
    clientEmail,
    privateKey,
    googleAppCreds,
  };
}

export function getFirebaseConnectionStatus(): FirebaseConnectionStatus {
  const cfg = resolveCredentialsConfig();

  if (cfg.emulatorHost) {
    return {
      mode: 'connected_emulator',
      configured: true,
      projectId: cfg.projectId || 'vietnamxanh-local',
      emulatorHost: cfg.emulatorHost,
      detail: `Đang kết nối Firestore Emulator tại ${cfg.emulatorHost}.`,
    };
  }

  if (cfg.projectId && cfg.clientEmail && cfg.privateKey) {
    return {
      mode: 'connected_cloud',
      configured: true,
      projectId: cfg.projectId,
      emulatorHost: null,
      detail: `Đã cấu hình Firebase Admin SDK (Service Account) cho dự án ${cfg.projectId}.`,
    };
  }

  if (cfg.googleAppCreds) {
    return {
      mode: 'connected_cloud',
      configured: true,
      projectId: cfg.projectId,
      emulatorHost: null,
      detail: 'Đã cấu hình Firebase Admin SDK qua GOOGLE_APPLICATION_CREDENTIALS.',
    };
  }

  return {
    mode: 'local_json_fallback',
    configured: false,
    projectId: null,
    emulatorHost: null,
    detail:
      'Chưa cấu hình FIREBASE_PROJECT_ID / Service Account hoặc FIRESTORE_EMULATOR_HOST; hệ thống đang dùng bộ đệm cấu trúc cục bộ (.data/firestore-local.json) theo đúng schema Firestore.',
  };
}

/**
 * Khoi tao va tra ve instance Cloud Firestore tu Firebase Admin SDK.
 * Tra ve null neu moi truong chua cau hinh Firebase Cloud hoac Firestore Emulator.
 */
export function getAdminFirestore(): Firestore | null {
  if (typeof window !== 'undefined') {
    return null;
  }

  const status = getFirebaseConnectionStatus();
  if (!status.configured) {
    return null;
  }

  if (globalForFirebase.__vnxFirebaseAdminDb) {
    return globalForFirebase.__vnxFirebaseAdminDb;
  }

  const cfg = resolveCredentialsConfig();
  let app: App;

  if (globalForFirebase.__vnxFirebaseAdminApp) {
    app = globalForFirebase.__vnxFirebaseAdminApp;
  } else if (getApps().length > 0) {
    app = getApps()[0];
    globalForFirebase.__vnxFirebaseAdminApp = app;
  } else if (cfg.emulatorHost) {
    app = initializeApp({
      projectId: cfg.projectId || 'vietnamxanh-local',
    });
    globalForFirebase.__vnxFirebaseAdminApp = app;
  } else if (cfg.projectId && cfg.clientEmail && cfg.privateKey) {
    app = initializeApp({
      credential: cert({
        projectId: cfg.projectId,
        clientEmail: cfg.clientEmail,
        privateKey: cfg.privateKey.replace(/\\n/g, '\n'),
      }),
      projectId: cfg.projectId,
    });
    globalForFirebase.__vnxFirebaseAdminApp = app;
  } else {
    app = initializeApp({
      credential: applicationDefault(),
      projectId: cfg.projectId ?? undefined,
    });
    globalForFirebase.__vnxFirebaseAdminApp = app;
  }

  const db = getFirestore(app);
  if (!globalForFirebase.__vnxFirebaseSettingsApplied) {
    try {
      db.settings({ ignoreUndefinedProperties: true });
    } catch {
      // Settings already applied on existing Firestore instance
    }
    globalForFirebase.__vnxFirebaseSettingsApplied = true;
  }

  globalForFirebase.__vnxFirebaseAdminDb = db;
  return db;
}
