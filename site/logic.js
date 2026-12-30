(function(root, factory) {
  const api = factory();

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.PrintDesk = api;
  }

})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';

  const categories = [
    'Training notes',
    'Assignment',
    'Report',
    'Other'
  ];

  const printRates = {
    Monochrome: 2,
    Colour: 8
  };

  function validatePages(value) {
    const text = typeof value === 'number'
      ? String(value)
      : typeof value === 'string'
        ? value.trim()
        : '';

    const pages = Number(text);

    if (
      !/^\d+$/.test(text) ||
      !Number.isInteger(pages) ||
      pages < 1 ||
      pages > 500
    ) {
      throw Error('Enter a whole page count between 1 and 500.');
    }

    return pages;
  }

  function calculateCharge(pages, printMode) {
    if (!Object.prototype.hasOwnProperty.call(printRates, printMode)) {
      throw Error('Select a valid print mode.');
    }

    return validatePages(pages) * printRates[printMode];
  }

  function register(records, input, id, now = new Date().toISOString()) {
    const job = typeof input.job === 'string'
      ? input.job.trim().toUpperCase()
      : '';

    if (!/^PD-\d{3,6}$/.test(job)) {
      throw Error('Enter PD- followed by 3 to 6 digits.');
    }

    if (!categories.includes(input.category)) {
      throw Error('Select a valid document category.');
    }

    const pages = validatePages(input.pages);

    if (!id || records.some(r => r.id === id)) {
      throw Error('Missing or duplicate record ID.');
    }

    if (records.some(r => r.job === job)) {
      throw Error('This job ID is already registered.');
    }

    if (Number.isNaN(Date.parse(now))) {
      throw Error('Invalid request timestamp.');
    }

    const printMode = input.printMode;

    if (!Object.prototype.hasOwnProperty.call(printRates, printMode)) {
      throw Error('Select a valid print mode.');
    }

    const rate = printRates[printMode];
    const estimatedCharge = calculateCharge(pages, printMode);

    return [
      ...records,
      {
        id,
        job,
        category: input.category,
        pages,
        printMode,
        rate,
        estimatedCharge,
        createdAt: now,
        status: 'pending'
      }
    ];
  }

  function complete(records, id, now = new Date().toISOString()) {
    if (!records.some(r => r.id === id && r.status === 'pending')) {
      throw Error('Pending job not found.');
    }

    if (Number.isNaN(Date.parse(now))) {
      throw Error('Invalid completion timestamp.');
    }

    return records.map(r =>
      r.id === id
        ? {
            ...r,
            status: 'completed',
            completedAt: now
          }
        : r
    );
  }

  function filter(records, status) {
    return records.filter(
      r => status === 'all' || r.status === status
    );
  }

  function totals(records) {
    return {
      total: records.length,
      pending: records.filter(r => r.status === 'pending').length,
      completed: records.filter(r => r.status === 'completed').length,
      pages: records.reduce((sum, r) => sum + r.pages, 0)
    };
  }

  function getPricing(record) {
    const mode = record.printMode;

    if (
      !Object.prototype.hasOwnProperty.call(printRates, mode) ||
      record.rate !== printRates[mode] ||
      record.estimatedCharge !== record.pages * record.rate
    ) {
      return {
        printMode: 'Not priced',
        rate: null,
        estimatedCharge: null,
        display: 'Not priced'
      };
    }

    return {
      printMode: mode,
      rate: record.rate,
      estimatedCharge: record.estimatedCharge,
      display: 'INR ' + record.estimatedCharge
    };
  }

  return {
    categories,
    printRates,
    calculateCharge,
    register,
    complete,
    filter,
    totals,
    getPricing
  };

});
