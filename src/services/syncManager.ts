import { dbPromise } from '../utils/offlineDb';

export const syncOfflineDataWithServer = async (currentUserId?: string) => {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  // User isolation: require an explicit authenticated user ID to sync pending messages
  if (!currentUserId || typeof currentUserId !== 'string' || !currentUserId.trim()) return;

  const normalizedUserId = currentUserId.trim();

  try {
    const db = await dbPromise;
    const allMessages = await db.getAll('chat_messages');
    const pending = allMessages.filter(msg => msg.status === 'pending' && msg.userId === normalizedUserId);

    for (const item of pending) {
      try {
        // Push queued user query to backend server
        const response = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: item.text })
        });

        if (response.ok) {
          const data = await response.json().catch(() => null);
          if (data && data.success && data.text) {
            // Mark user message as synced only after valid response received
            item.status = 'synced';
            await db.put('chat_messages', item);

            // Persist assistant response to IndexedDB
            const modelMessageId = `replay_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
            await db.put('chat_messages', {
              id: modelMessageId,
              userId: item.userId,
              role: 'model',
              text: data.text,
              status: 'synced',
              timestamp: Date.now()
            });
          }
        }
      } catch (err) {
        console.error(`Failed to sync item ${item.id}:`, err);
      }
    }

    // Pending disease scans remain pending until a verified server sync endpoint exists.
    // Strictly NEVER mark syncedWithServer = true without genuine server confirmation.
    // All offline scans remain intact and accessible in IndexedDB.
  } catch (e) {
    console.error('Error syncing offline data:', e);
  }
};

// Event listener for network restoration
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    console.log('Network back online. Synchronizing local database...');
    syncOfflineDataWithServer();
  });
}
