import { useState, useEffect, useCallback } from 'react';
import { mockSocketEngine, type SocketMessage } from '../lib/mockSocketEngine';

export type ConnectionStatus = 'CONNECTING' | 'CONNECTED' | 'DISCONNECTED' | 'ERROR';

/**
 * useWebSocket
 * Hook for consuming real-time updates.
 * Automatically switches to mock mode if VITE_USE_MOCKS=true.
 */
export function useWebSocket() {
  const [status, setStatus] = useState<ConnectionStatus>('CONNECTING');
  const [lastMessage, setLastMessage] = useState<SocketMessage | null>(null);

  const isMock = import.meta.env.VITE_USE_MOCKS === 'true';

  useEffect(() => {
    if (isMock) {
      // Mock flow
      mockSocketEngine.start();
      setStatus('CONNECTED');
      
      const unsubscribe = mockSocketEngine.onMessage((msg) => {
        setLastMessage(msg);
      });

      return () => {
        unsubscribe();
        // We don't stop the engine here as other components might be using it
      };
    } else {
      // Real WebSocket flow (Phase 2)
      setStatus('DISCONNECTED');
      return () => {};
    }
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
