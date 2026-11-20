import { useEffect } from 'react';
import { AppState } from 'react-native';

import { ackInbox, fetchInbox, isOwner, loadSeen, markSeen, type InboxEntry } from './inbox';
import { appUserId, configurePurchases } from './premium/purchases';

/**
 * Picks up food sent from the owner's laptop (see inbox.ts) when the app opens
 * and whenever it comes back on screen. On any phone but the owner's this
 * stops at the id check and never touches the network.
 */
export function useInbox(hydrated: boolean, receive: (entries: InboxEntry[]) => void) {
  useEffect(() => {
    // Waits for the stored log, so what arrives is saved alongside it.
    if (!hydrated) return;
    let alive = true;
    let busy = false;

    const pull = async () => {
      if (busy) return;
      busy = true;
      try {
        configurePurchases();
        const id = await appUserId();
        if (!alive || !isOwner(id)) return;
        const entries = await fetchInbox(id!);
        if (!alive || !entries.length) return;
        const seen = await loadSeen();
        const fresh = entries.filter((e) => !seen.has(e.id));
        if (fresh.length) receive(fresh);
        // Give the log a moment to reach storage before the server forgets
        // them. If the app closes first, they're fetched again next time and
        // the log's ids keep them from doubling.
        await new Promise((resolve) => setTimeout(resolve, 1000));
        if (!alive) return;
        const ids = entries.map((e) => e.id);
        await markSeen(ids);
        await ackInbox(id!, ids);
      } catch {
        // Offline or the server is down: they wait there until next time.
      } finally {
        busy = false;
      }
    };

    void pull();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void pull();
    });
    return () => {
      alive = false;
      subscription.remove();
    };
  }, [hydrated, receive]);
}
