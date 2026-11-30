import { useEffect } from 'react';
import { io, Socket } from 'socket.io-client';
import { BroadcastEventPayload } from '../utils/broadcast';

export function useLiveBridge(
  tiktokUsername: string,
  onEvent: (event: BroadcastEventPayload) => void
): void {
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      channel = new BroadcastChannel('dzoverlay-events');
      channel.onmessage = (msg) => {
        if (msg.data) {
          onEvent(msg.data as BroadcastEventPayload);
        }
      };
    }

    const bridgeUrl = import.meta.env.VITE_BRIDGE_URL || 'http://localhost:4000';
    let socket: Socket | null = null;
    try {
      socket = io(bridgeUrl, {
        transports: ['websocket', 'polling'],
        reconnectionAttempts: 5,
        timeout: 4000,
      });

      socket.on('connect', () => {
        if (tiktokUsername) {
          socket?.emit('connect_tiktok', { username: tiktokUsername });
        }
      });

      socket.on('tiktok_event', (payload: BroadcastEventPayload) => {
        onEvent(payload);
      });

      socket.on('trigger_test', (payload: BroadcastEventPayload) => {
        onEvent(payload);
      });
    } catch {
      // Local bridge optional when offline
    }

    return () => {
      channel?.close();
      socket?.disconnect();
    };
  }, [tiktokUsername, onEvent]);
}
