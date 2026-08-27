import { openDB, DBSchema } from 'idb';

export interface KruthaDB extends DBSchema {
  chat_messages: {
    key: string;
    value: {
      id: string;
      role: 'user' | 'model';
      text: string;
      imageUri?: string;
      status: 'pending' | 'synced' | 'local_only';
      timestamp: number;
    };
    indexes: { 'by-timestamp': number };
  };
  disease_scans: {
    key: string;
    value: {
      id: string;
      imageBlob: Blob;
      diagnosis: string;
      confidence: number;
      treatment: string;
      createdAt: number;
      syncedWithServer: boolean;
    };
  };
}

export const dbPromise = openDB<KruthaDB>('krutha-offline-db', 1, {
  upgrade(db) {
    const chatStore = db.createObjectStore('chat_messages', { keyPath: 'id' });
    chatStore.createIndex('by-timestamp', 'timestamp');
    
    db.createObjectStore('disease_scans', { keyPath: 'id' });
  },
});

// Helper functions for convenient offline operations
export async function saveChatMessage(message: {
  id: string;
  role: 'user' | 'model';
  text: string;
  imageUri?: string;
  status: 'pending' | 'synced' | 'local_only';
  timestamp?: number;
}) {
  const db = await dbPromise;
  return db.put('chat_messages', {
    ...message,
    timestamp: message.timestamp || Date.now(),
  });
}

export async function getAllChatMessages() {
  const db = await dbPromise;
  return db.getAllFromIndex('chat_messages', 'by-timestamp');
}

export async function saveDiseaseScan(scan: {
  id: string;
  imageBlob: Blob;
  diagnosis: string;
  confidence: number;
  treatment: string;
  createdAt?: number;
  syncedWithServer?: boolean;
}) {
  const db = await dbPromise;
  return db.put('disease_scans', {
    ...scan,
    createdAt: scan.createdAt || Date.now(),
    syncedWithServer: scan.syncedWithServer ?? false,
  });
}

export async function getAllDiseaseScans() {
  const db = await dbPromise;
  return db.getAll('disease_scans');
}
