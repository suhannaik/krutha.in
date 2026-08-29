import { openDB, DBSchema, IDBPDatabase } from 'idb';

export interface QueuedChatItem {
  id: string;
  prompt: string;
  imageDataUri?: string;
  timestamp: number;
  status: 'pending' | 'syncing' | 'failed';
}

interface KruthaDB extends DBSchema {
  chat_queue: {
    key: string;
    value: QueuedChatItem;
  };
}

const DB_NAME = 'krutha-offline-db';
const STORE_NAME = 'chat_queue';

export const getDB = async (): Promise<IDBPDatabase<KruthaDB>> => {
  return openDB<KruthaDB>(DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    },
  });
};

export const enqueueOfflineChat = async (prompt: string, imageDataUri?: string): Promise<QueuedChatItem> => {
  const db = await getDB();
  const queueItem: QueuedChatItem = {
    id: `queue_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
    prompt,
    imageDataUri,
    timestamp: Date.now(),
    status: 'pending',
  };
  await db.put(STORE_NAME, queueItem);
  return queueItem;
};

export const getOfflineQueue = async (): Promise<QueuedChatItem[]> => {
  try {
    const db = await getDB();
    return await db.getAll(STORE_NAME);
  } catch (err) {
    console.error('Failed to read offline queue:', err);
    return [];
  }
};

export const syncOfflineQueue = async (sendApiCall: (item: QueuedChatItem) => Promise<boolean>) => {
  try {
    const db = await getDB();
    const allItems = await db.getAll(STORE_NAME);
    const pendingItems = allItems.filter(item => item.status === 'pending' || item.status === 'failed');

    for (const item of pendingItems) {
      try {
        await db.put(STORE_NAME, { ...item, status: 'syncing' });
        const success = await sendApiCall(item);
        if (success) {
          await db.delete(STORE_NAME, item.id);
        } else {
          await db.put(STORE_NAME, { ...item, status: 'failed' });
        }
      } catch (err) {
        console.error(`Failed to sync offline item ${item.id}:`, err);
        await db.put(STORE_NAME, { ...item, status: 'failed' });
      }
    }
  } catch (err) {
    console.error('Offline queue synchronization error:', err);
  }
};
