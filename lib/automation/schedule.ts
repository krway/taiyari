export const DAILY_SLOTS = [
  ['07:00','current-affairs','carousel'],
  ['08:30','current-affairs-mcq','image'],
  ['10:30','mathematics','reel'],
  ['12:00','previous-year-question','image'],
  ['13:30','static-gk','carousel'],
  ['15:30','reasoning','image'],
  ['17:00','science','reel'],
  ['18:30','history-geography','carousel'],
  ['20:00','exam-topic','reel'],
  ['21:30','revision','carousel'],
] as const;

export function dailySchedule(dateIST: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIST)) throw new Error('Expected YYYY-MM-DD');
  const midnight = new Date(dateIST+'T00:00:00Z');
  if (!Number.isFinite(midnight.getTime()) || midnight.toISOString().slice(0,10)!==dateIST) throw new Error('Invalid date');
  return DAILY_SLOTS.map(([time,topic,format]) => ({
    idempotencyKey: 'instagram:'+dateIST+':'+time,
    topic, format,
    scheduledAt: new Date(dateIST+'T'+time+':00+05:30').toISOString(),
  }));
}
