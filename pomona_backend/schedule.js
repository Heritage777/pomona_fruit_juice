function getLagosDateTime(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Lagos',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return {
    date: `${values.year}-${values.month}-${values.day}`,
    minutes: Number(values.hour) * 60 + Number(values.minute)
  };
}

function shiftDate(date, days) {
  const shifted = new Date(`${date}T00:00:00.000Z`);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

function getDayOfWeek(date) {
  return new Date(`${date}T00:00:00.000Z`).getUTCDay();
}

function nextDeliveryDate(date) {
  for (let offset = 1; offset <= 7; offset += 1) {
    const candidate = shiftDate(date, offset);
    if (getDayOfWeek(candidate) === 2 || getDayOfWeek(candidate) === 6) return candidate;
  }
  throw new Error('Could not find the next production delivery date.');
}

function nextOrderableDeliveryDate(date) {
  return nextDeliveryDate(nextDeliveryDate(date));
}

function getOrderWindow(deliveryDate) {
  const day = getDayOfWeek(deliveryDate);
  if (day !== 2 && day !== 6) return null;
  return day === 2
    ? { opens: shiftDate(deliveryDate, -3), closes: shiftDate(deliveryDate, -1) }
    : { opens: shiftDate(deliveryDate, -4), closes: shiftDate(deliveryDate, -1) };
}

function isOrderWindowOpen(deliveryDate, now = getLagosDateTime()) {
  const window = getOrderWindow(deliveryDate);
  if (!window || deliveryDate <= now.date) return false;
  if (now.date >= window.opens && now.date <= window.closes) {
    return now.date !== window.closes || now.minutes < 12 * 60;
  }

  const today = getDayOfWeek(now.date);
  const cutoffHasPassed = now.minutes >= 12 * 60;
  return cutoffHasPassed &&
    (today === 1 || today === 5) &&
    deliveryDate === nextOrderableDeliveryDate(now.date);
}

function getActiveDeliveryDates(now = getLagosDateTime()) {
  const dates = [];
  for (let offset = 1; offset <= 14; offset += 1) {
    const date = shiftDate(now.date, offset);
    if (isOrderWindowOpen(date, now)) dates.push(date);
  }
  if (!dates.length) {
    const today = getDayOfWeek(now.date);
    if (now.minutes >= 12 * 60 && (today === 1 || today === 5)) {
      dates.push(nextOrderableDeliveryDate(now.date));
    }
  }
  return dates;
}

module.exports = {
  getActiveDeliveryDates,
  getDayOfWeek,
  getLagosDateTime,
  isOrderWindowOpen,
  nextDeliveryDate
};
