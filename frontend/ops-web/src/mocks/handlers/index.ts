import { authHandlers } from './auth';
import { flightHandlers } from './flights';
import { crewHandlers } from './crew';
import { aircraftHandlers } from './aircraft';
import { stationHandlers } from './stations';
import { alertHandlers } from './alerts';
import { agentHandlers } from './agents';
import { platformHandlers } from './platform';

export const handlers = [
  ...platformHandlers,
  ...authHandlers,
  ...flightHandlers,
  ...crewHandlers,
  ...aircraftHandlers,
  ...stationHandlers,
  ...alertHandlers,
  ...agentHandlers,
];
