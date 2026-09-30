import { openDB, DBSchema, IDBPDatabase } from 'idb';

export interface QueuedChatItem {
  id: string;
  userId?: string;
  prompt: string;
  imageDataUri?: string;
  timestamp: number;
  status: 'pending' | 'syncing' | 'failed';
}

export interface KruthaDB extends DBSchema {
  chat_messages: {
    key: string;
    value: {
      id: string;
      userId?: string;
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
      userId?: string;
      imageBlob: Blob;
      diagnosis: string;
      confidence: number;
      treatment: string;
      createdAt: number;
      syncedWithServer: boolean;
    };
  };
  chat_queue: {
    key: string;
    value: QueuedChatItem;
  };
}

export const DB_NAME = 'krutha-offline-db';
export const DB_VERSION = 2;

export const dbPromise: Promise<IDBPDatabase<KruthaDB>> = typeof indexedDB !== 'undefined'
  ? openDB<KruthaDB>(DB_NAME, DB_VERSION, {
  upgrade(db, oldVersion, newVersion, transaction) {
    // 1. Ensure 'chat_messages' store exists with its index
    if (!db.objectStoreNames.contains('chat_messages')) {
      const chatStore = db.createObjectStore('chat_messages', { keyPath: 'id' });
      chatStore.createIndex('by-timestamp', 'timestamp');
    } else {
      const chatStore = transaction.objectStore('chat_messages');
      if (!chatStore.indexNames.contains('by-timestamp')) {
        chatStore.createIndex('by-timestamp', 'timestamp');
      }
    }

    // 2. Ensure 'disease_scans' store exists
    if (!db.objectStoreNames.contains('disease_scans')) {
      db.createObjectStore('disease_scans', { keyPath: 'id' });
    }

    // 3. Ensure 'chat_queue' store exists
    if (!db.objectStoreNames.contains('chat_queue')) {
      db.createObjectStore('chat_queue', { keyPath: 'id' });
    }
  },
  blocked() {
    console.warn('[IndexedDB] Database upgrade blocked by an open connection.');
  },
  blocking() {
    console.warn('[IndexedDB] Database connection blocking a newer version upgrade.');
  },
}) : new Promise<IDBPDatabase<KruthaDB>>(() => {});

export const getDB = async (): Promise<IDBPDatabase<KruthaDB>> => {
  return dbPromise;
};

// Helper functions for convenient offline operations
export async function saveChatMessage(message: {
  id: string;
  userId?: string;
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

export async function getAllChatMessages(userId?: string) {
  const db = await dbPromise;
  const messages = await db.getAllFromIndex('chat_messages', 'by-timestamp');
  if (userId) {
    return messages.filter(m => m.userId === userId);
  }
  return messages;
}

export async function clearChatMessagesForUser(userId: string) {
  if (!userId) return;
  const db = await dbPromise;
  const tx = db.transaction('chat_messages', 'readwrite');
  const store = tx.objectStore('chat_messages');
  const all = await store.getAll();
  for (const m of all) {
    if (m.userId === userId || !m.userId) {
      await store.delete(m.id);
    }
  }
  await tx.done;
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
