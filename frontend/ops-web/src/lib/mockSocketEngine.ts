import flightsFixture from '../mocks/fixtures/flights.json';
import type { Flight } from '../types/flight';

type FlightUpdatePayload = Partial<Flight> & { id: string };

type AlertCountPayload = { count: number };

export type SocketMessage = {
  type: string;
  entity_type?: string;
  entity_id?: string;
  timestamp?: string;
  payload: FlightUpdatePayload | AlertCountPayload | Record<string, unknown>;
};

type MessageCallback = (msg: SocketMessage) => void;

/**
 * MockSocketEngine
 * A browser-native simulated WebSocket server.
 */
class MockSocketEngine {
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private listeners: Set<MessageCallback> = new Set();
  private subscriptions: Set<string> = new Set();

  start() {
    if (this.intervalId) return;
    
    this.intervalId = setInterval(() => {
      this.emitRandomUpdate();
    }, 8000);
    
    console.info('[MockSocket] Simulated update scheduler active (8s)');
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  onMessage(cb: MessageCallback) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  subscribe(entityType: string, entityIds: string[]) {
    entityIds.forEach(id => this.subscriptions.add(`${entityType}:${id}`));
    console.debug(`[MockSocket] Subscribed to ${entityType}: [${entityIds.join(', ')}]`);
  }

  private emitRandomUpdate() {
    const flights = flightsFixture as Flight[];
    const randomFlight = flights[Math.floor(Math.random() * flights.length)];
    
    const updateType = Math.random() > 0.5 ? 'STATE_CHANGE' : 'TIME_UPDATE';
    const payload: FlightUpdatePayload = { id: randomFlight.id };
    
    if (updateType === 'STATE_CHANGE') {
      const states: Flight['status'][] = ['SCHEDULED', 'FILED', 'RELEASED', 'DELAYED', 'DEPARTED', 'AIRBORNE', 'LANDED', 'ARRIVED'];
      const currentIndex = states.indexOf(randomFlight.status);
      const nextIndex = (currentIndex + 1) % states.length;
      payload.status = states[nextIndex];
    } else {
      const dateStr = randomFlight.estimated_departure_utc || randomFlight.scheduled_departure_utc;
      const currentEtd = new Date(dateStr);
      if (!isNaN(currentEtd.getTime())) {
        currentEtd.setMinutes(currentEtd.getMinutes() + 5);
        payload.estimated_departure_utc = currentEtd.toISOString();
      } else {
        console.warn(`[MockSocket] Invalid date encountered for flight ${randomFlight.id}: ${dateStr}`);
        return; // Skip this update
      }
    }

    const message: SocketMessage = {
      type: 'ENTITY_UPDATE',
      entity_type: 'flight',
      entity_id: randomFlight.id,
      timestamp: new Date().toISOString(),
      payload
    };

    this.listeners.forEach(cb => cb(message));
    
    if (Math.random() > 0.7) {
      this.listeners.forEach((cb) => cb({
        type: 'ALERT_COUNT_UPDATE',
        payload: { count: Math.floor(Math.random() * 10) }
      }));
    }
  }
}

export const mockSocketEngine = new MockSocketEngine();
