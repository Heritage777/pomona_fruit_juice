const assert = require('node:assert/strict');
const test = require('node:test');
const {
  getActiveDeliveryDates,
  getLagosDateTime,
  isOrderWindowOpen
} = require('../schedule');

test('after Friday noon cutoff, preorders open immediately for the next Tuesday', () => {
  const now = getLagosDateTime(new Date('2026-12-25T11:00:00Z'));

  assert.deepEqual(getActiveDeliveryDates(now), ['2026-12-29']);
  assert.equal(isOrderWindowOpen('2026-12-29', now), true);
  assert.equal(isOrderWindowOpen('2026-12-26', now), false);
});

test('after Monday noon cutoff, preorders open immediately for the next Saturday', () => {
  const now = getLagosDateTime(new Date('2026-12-28T11:00:00Z'));

  assert.deepEqual(getActiveDeliveryDates(now), ['2027-01-02']);
  assert.equal(isOrderWindowOpen('2027-01-02', now), true);
  assert.equal(isOrderWindowOpen('2026-12-29', now), false);
});

test('the current delivery round remains orderable until its noon cutoff', () => {
  const now = getLagosDateTime(new Date('2026-12-25T10:59:00Z'));

  assert.deepEqual(getActiveDeliveryDates(now), ['2026-12-26']);
  assert.equal(isOrderWindowOpen('2026-12-26', now), true);
});
