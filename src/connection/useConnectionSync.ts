import { useEffect } from 'react';
import { connectionManager } from './connectionManager';
import { useAppStore } from '../store/useAppStore';
import { setExplicitBridgeUrlForLinks } from '../utils/obsUrl';

/**
 * Mirror the central Connection Manager into the app store so every
 * dashboard page reads one snapshot, and keep the OBS URL builder aware
 * of the explicitly configured bridge URL. Subscribing never connects.
 */
export function useConnectionSync(): void {
  const bridgeUrl = useAppStore((s) => s.bridgeUrl);
  const setConnectionSnapshot = useAppStore((s) => s.setConnectionSnapshot);

  // During render (idempotent) so links built by children already carry it.
  setExplicitBridgeUrlForLinks(bridgeUrl || null);

  useEffect(() => {
    setExplicitBridgeUrlForLinks(bridgeUrl || null);
  }, [bridgeUrl]);

  useEffect(() => {
    const sync = () => {
      const snap = connectionManager.getSnapshot();
      setConnectionSnapshot(snap, snap.eventsProcessed > 0 || connectionManager.getRealEvents().length > 0
        ? connectionManager.getRealStats()
        : null);
    };
    const unsubSnap = connectionManager.subscribe(sync);
    const unsubEvents = connectionManager.onEvent((e) => {
      if (!e.simulated) sync();
    });
    sync();
    return () => {
      unsubSnap();
      unsubEvents();
    };
  }, [setConnectionSnapshot]);
}
