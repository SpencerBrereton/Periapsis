/**
 * legalityWorker.ts
 *
 * Compute crew legality previews off-thread.
 */

self.onmessage = (ev: MessageEvent) => {
  const { type, payload } = ev.data;

  if (type === 'CHECK_LEGALITY') {
    const { actuals, limits, newAssignmentHrs } = payload;
    
    const results = {
      '24h': actuals['24h'] + newAssignmentHrs <= limits['24h'],
      '7d': actuals['7d'] + newAssignmentHrs <= limits['7d'],
      '28d': actuals['28d'] + newAssignmentHrs <= limits['28d'],
      '365h': actuals['365h'] + newAssignmentHrs <= limits['365h'],
    };

    const isLegal = Object.values(results).every(v => v);

    self.postMessage({
      type: 'LEGALITY_RESULT',
      result: {
        isLegal,
        details: results,
        margin: limits['24h'] - (actuals['24h'] + newAssignmentHrs)
      }
    });
  }
};
