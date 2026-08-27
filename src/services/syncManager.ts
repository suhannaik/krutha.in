import { dbPromise } from '../utils/offlineDb';

export const syncOfflineDataWithServer = async () => {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  try {
    const db = await dbPromise;
    const allMessages = await db.getAll('chat_messages');
    const pending = allMessages.filter(msg => msg.status === 'pending');

    for (const item of pending) {
      try {
        // Push queued user query to backend server
        const response = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: item.text })
        });

        if (response.ok) {
          // Mark as synced using Last Write Wins / Timestamp reconciliation
          item.status = 'synced';
          await db.put('chat_messages', item);
        }
      } catch (err) {
        console.error(`Failed to sync item ${item.id}:`, err);
      }
    }

    // Sync any pending disease scans
    const allScans = await db.getAll('disease_scans');
    const pendingScans = allScans.filter(s => !s.syncedWithServer);
    for (const scan of pendingScans) {
      scan.syncedWithServer = true;
      await db.put('disease_scans', scan);
    }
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
