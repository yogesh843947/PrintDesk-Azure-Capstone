'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const P = require('../site/logic.js');

const input = {
  job: 'pd-101',
  category: 'Training notes',
  pages: '25',
  printMode: 'Monochrome'
};

const now = '2030-05-20T10:00:00.000Z';

// TEST 1: Register a valid print job
test('registers normalized job with numeric page count without mutating source', () => {
  const old = [];
  const next = P.register(old, input, '1', now);

  assert.equal(old.length, 0);

  assert.deepEqual(next[0], {
    id: '1',
    job: 'PD-101',
    category: 'Training notes',
    pages: 25,
    printMode: 'Monochrome',
    rate: 2,
    estimatedCharge: 50,
    createdAt: now,
    status: 'pending'
  });
});

// TEST 2: Reject duplicate job IDs
test('rejects duplicate IDs even with different case or after completion', () => {
  const r = P.register([], input, '1', now);

  assert.throws(
    () => P.register(r, { ...input, job: 'PD-101' }, '2', now),
    /already registered/
  );

  assert.throws(
    () => P.register(P.complete(r, '1', now), input, '2', now),
    /already registered/
  );
});

// TEST 3: Register multiple jobs and calculate totals
test('allows independent jobs and sums pages', () => {
  const r = P.register(
    P.register([], input, '1', now),
    {
      ...input,
      job: 'PD-102',
      category: 'Assignment',
      pages: '10'
    },
    '2',
    now
  );

  assert.deepEqual(P.totals(r), {
    total: 2,
    pending: 2,
    completed: 0,
    pages: 35
  });
});

// TEST 4: Validate job ID, category and pages
test('validates job ID, category and page boundaries', () => {
  const invalidInputs = [
    { job: '101' },
    { category: 'Invalid' },
    ...['', '0', '-1', '501', '2.5', 'NaN', '1e2']
      .map(pages => ({ pages }))
  ];

  for (const bad of invalidInputs) {
    assert.throws(
      () => P.register([], { ...input, ...bad }, '1', now)
    );
  }

  for (const pages of ['1', '500']) {
    assert.equal(
      P.register([], { ...input, pages }, '1', now)[0].pages,
      Number(pages)
    );
  }
});

// TEST 5: Complete a print job
test('completes a pending job and retains original request details', () => {
  const r = P.register([], input, '1', now);
  const next = P.complete(r, '1', now);

  assert.equal(r[0].status, 'pending');
  assert.equal(next[0].status, 'completed');
  assert.equal(next[0].pages, 25);
  assert.equal(next[0].printMode, 'Monochrome');
  assert.equal(next[0].estimatedCharge, 50);
  assert.equal(next[0].completedAt, now);
});

// TEST 6: Reject invalid completion and registration
test('rejects unknown or completed jobs, duplicate internal IDs and bad timestamps', () => {
  const r = P.register([], input, '1', now);

  assert.throws(() => P.complete(r, 'missing', now));

  assert.throws(
    () => P.complete(P.complete(r, '1', now), '1', now)
  );

  assert.throws(
    () => P.register(r, { ...input, job: 'PD-102' }, '1', now),
    /ID/
  );

  assert.throws(
    () => P.register([], input, '1', 'invalid'),
    /timestamp/
  );
});

// TEST 7: Filter print jobs
test('filters pending and completed jobs without altering totals', () => {
  const r = P.register(
    P.complete(
      P.register([], input, '1', now),
      '1',
      now
    ),
    {
      ...input,
      job: 'PD-102',
      pages: '10'
    },
    '2',
    now
  );

  assert.equal(P.filter(r, 'completed').length, 1);
  assert.equal(P.filter(r, 'pending').length, 1);
  assert.equal(P.filter(r, 'all').length, 2);

  assert.deepEqual(P.totals(r), {
    total: 2,
    pending: 1,
    completed: 1,
    pages: 35
  });
});

// TEST 8: Monochrome charge
test('calculates Monochrome printing charge', () => {
  assert.equal(P.calculateCharge(25, 'Monochrome'), 50);
});

// TEST 9: Colour charge
test('calculates Colour printing charge', () => {
  assert.equal(P.calculateCharge(25, 'Colour'), 200);
});

// TEST 10: Reject invalid print modes
test('rejects missing and invalid print modes', () => {
  for (const printMode of ['', 'Invalid', 'BlackWhite', undefined]) {
    assert.throws(
      () => P.register(
        [],
        { ...input, printMode },
        '1',
        now
      ),
      /valid print mode/
    );
  }
});

// TEST 11: Validate pricing boundaries
test('validates printing charge at page boundaries', () => {
  assert.equal(P.calculateCharge(1, 'Monochrome'), 2);
  assert.equal(P.calculateCharge(500, 'Colour'), 4000);

  for (const pages of [0, -1, 501, 2.5, '1e2', '']) {
    assert.throws(
      () => P.calculateCharge(pages, 'Colour')
    );
  }
});

// TEST 12: Existing V1 record compatibility
test('preserves existing V1 records as Not priced', () => {
  const oldRecord = {
    id: 'old-1',
    job: 'PD-100',
    category: 'Training notes',
    pages: 20,
    createdAt: now,
    status: 'pending'
  };

  const pricing = P.getPricing(oldRecord);

  assert.equal(pricing.display, 'Not priced');
  assert.equal(pricing.estimatedCharge, null);

  const next = P.complete([oldRecord], 'old-1', now);

  assert.equal(next[0].job, 'PD-100');
  assert.equal(next[0].pages, 20);
  assert.equal(next[0].status, 'completed');
});