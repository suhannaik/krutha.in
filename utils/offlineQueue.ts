import { IDBPDatabase } from 'idb';
import { getDB, KruthaDB, QueuedChatItem } from '../src/utils/offlineDb';

export type { QueuedChatItem, KruthaDB };
export { getDB };

const STORE_NAME = 'chat_queue';

export const enqueueOfflineChat = async (prompt: string, imageDataUri?: string, userId?: string, customDb?: any): Promise<QueuedChatItem> => {
  const db = customDb || (await getDB());
  const queueItem: QueuedChatItem = {
    id: `queue_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
    userId,
    prompt,
    imageDataUri,
    timestamp: Date.now(),
    status: 'pending',
  };
  await db.put(STORE_NAME, queueItem);
  return queueItem;
};

export const getOfflineQueue = async (userId?: string, customDb?: any): Promise<QueuedChatItem[]> => {
  try {
    const db = customDb || (await getDB());
    const all = await db.getAll(STORE_NAME);
    if (userId && typeof userId === 'string' && userId.trim()) {
      return all.filter((item: QueuedChatItem) => item.userId === userId.trim());
    }
    return all;
  } catch (err) {
    console.error('Failed to read offline queue:', err);
    return [];
  }
};

/**
 * Synchronizes offline chat queue items strictly isolated to the explicitly authenticated user.
 * 
 * Requirements:
 * - currentUserId must be explicitly provided.
 * - If currentUserId is missing/null/empty: DO NOT replay any queue items.
 * - Replays ONLY queue items where item.userId === currentUserId.
 * - Never rewrites or reassigns item.userId (Preserves existing userId strictly).
 * - Leaves other users' items untouched in pending/failed state.
 * - Deletes an item from the queue ONLY upon verified sendApiCall success (OFF-01).
 * - Leaves failed items in the queue with status 'failed' for future retry (OFF-01).
 */
export const syncOfflineQueue = async (
  currentUserId: string | null | undefined,
  sendApiCall: (item: QueuedChatItem) => Promise<boolean>,
  customDb?: any
): Promise<number> => {
  // If currentUserId is missing/null/empty: DO NOT replay any queue items.
  if (!currentUserId || typeof currentUserId !== 'string' || !currentUserId.trim()) {
    return 0;
  }

  const normalizedUserId = currentUserId.trim();

  try {
    const db = customDb || (await getDB());
    const allItems = await db.getAll(STORE_NAME);
    const eligibleItems = allItems.filter(
      (item: QueuedChatItem) => item.userId === normalizedUserId && (item.status === 'pending' || item.status === 'failed')
    );

    let processedCount = 0;
    for (const item of eligibleItems) {
      try {
        await db.put(STORE_NAME, { ...item, status: 'syncing' });
        const success = await sendApiCall(item);
        if (success) {
          await db.delete(STORE_NAME, item.id);
          processedCount++;
        } else {
          // Preserve existing userId and payload, set status failed for retry
          await db.put(STORE_NAME, { ...item, status: 'failed' });
        }
      } catch (err) {
        console.error(`Failed to sync offline item ${item.id}:`, err);
        await db.put(STORE_NAME, { ...item, status: 'failed' });
      }
    }
    return processedCount;
  } catch (err) {
    console.error('Offline queue synchronization error:', err);
    return 0;
  }
};
