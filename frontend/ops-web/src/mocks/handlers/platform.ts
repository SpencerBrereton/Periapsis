import { http, HttpResponse } from 'msw';

// Platform-level endpoints: health, operator config, feature flags
export const platformHandlers = [
  // GET /api/health
  http.get('/api/health', () => {
    return HttpResponse.json({
      status: 'ok',
      version: '0.1.0-mock',
      timestamp: new Date().toISOString(),
      services: {
        postgres: 'ok',
        redis: 'ok',
        nats: 'ok',
      },
    });
  }),

  // GET /api/operator
  http.get('/api/operator', () => {
    return HttpResponse.json({
      id: 'op-001',
      name: 'Test Airlines',
      icao_code: 'TA',
      regulatory_framework: 'FAR_117',
      features: {
        dispatch: true,
        crew_scheduling: true,
        maintenance_control: true,
        ops_coordination: true,
      },
      agent_authority_defaults: {
        dispatcher: 'AGENTIC',
        crew_scheduler: 'AGENTIC',
        flight_planner: 'ADVISORY',
        ops_coordinator: 'AGENTIC',
        mcc: 'ADVISORY',
        notam_analyst: 'ADVISORY',
      },
    });
  }),

  // GET /api/platform/feature-flags
  http.get('/api/platform/feature-flags', () => {
    return HttpResponse.json({
      msw_active: true,
      websocket_enabled: false,
      dark_mode_default: true,
    });
  }),
];
