/**
 * gridWorker.ts
 * 
 * Handles heavy sort and filter operations for the AG Grid row model.
 * Prevents main thread jank when processing thousands of flight records.
 */

self.onmessage = (ev: MessageEvent) => {
  const { type, data, options } = ev.data;

  if (type === 'SORT_FILTER') {
    let result = [...data];

    // 1. Filtering
    if (options.filters) {
      const filters = options.filters; // { column: value }
      result = result.filter((row: any) => {
        return Object.entries(filters).every(([col, val]) => {
          if (!val) return true;
          const rowVal = String(row[col] || '').toLowerCase();
          return rowVal.includes(String(val).toLowerCase());
        });
      });
    }

    // 2. Sorting
    if (options.sort) {
      const { column, direction } = options.sort;
      const dir = direction === 'desc' ? -1 : 1;
      
      result.sort((a: any, b: any) => {
        const valA = a[column];
        const valB = b[column];

        if (valA === valB) return 0;
        if (valA === null || valA === undefined) return 1;
        if (valB === null || valB === undefined) return -1;
        
        return valA < valB ? -dir : dir;
      });
    }

    self.postMessage({ 
      type: 'SORT_FILTER_RESULT', 
      result 
    });
  }
};
