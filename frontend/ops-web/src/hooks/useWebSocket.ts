import { useState, useEffect, useCallback } from 'react';
import { mockSocketEngine, type SocketMessage } from '../lib/mockSocketEngine';

export type ConnectionStatus = 'CONNECTING' | 'CONNECTED' | 'DISCONNECTED' | 'ERROR';

/**
 * useWebSocket
 * Hook for consuming real-time updates.
 * Automatically switches to mock mode if VITE_USE_MOCKS=true.
 */
export function useWebSocket() {
  const isMock = import.meta.env.VITE_USE_MOCKS === 'true';
  const [status] = useState<ConnectionStatus>(isMock ? 'CONNECTED' : 'DISCONNECTED');
  const [lastMessage, setLastMessage] = useState<SocketMessage | null>(null);

  useEffect(() => {
    if (isMock) {
      // Mock flow
      mockSocketEngine.start();

      const unsubscribe = mockSocketEngine.onMessage((msg) => {
        setLastMessage(msg);
      });

      return () => {
        unsubscribe();
        // We don't stop the engine here as other components might be using it
      };
    }

    // Real WebSocket flow (Phase 2)
    return () => {};
  }, [isMock]);

  const subscribe = useCallback((entityType: string, entityIds: string[]) => {
    if (isMock) {
      mockSocketEngine.subscribe(entityType, entityIds);
    } else {
      // Real socket sub logic
    }
  }, [isMock]);

  return {
    status,
    lastMessage,
    subscribe,
    isMock
  };
}
