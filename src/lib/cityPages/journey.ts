/**
 * Pure helpers for the city-page booking walk-through (CwRoute): reads the "Sat 10:15" slot and builds the
 * day strip, the time chips and the barbers on shift that day for the illustrated booking screen.
 * Server-rendered only; no browser or server dependencies.
 */

const WEEKDAYS = [
  { short: 'Sun', name: 'Sunday' },
  { short: 'Mon', name: 'Monday' },
  { short: 'Tue', name: 'Tuesday' },
  { short: 'Wed', name: 'Wednesday' },
  { short: 'Thu', name: 'Thursday' },
  { short: 'Fri', name: 'Friday' },
  { short: 'Sat', name: 'Saturday' },
] as const;

export type JourneySlot = {
  /** 0 = Sunday … 6 = Saturday. */
  weekday: number;
  dayName: string;
  /** Minutes after midnight. */
  time: number;
};

export function parseJourneySlot(slot: string): JourneySlot {
  const match = /^(Sun|Mon|Tue|Wed|Thu|Fri|Sat) ([01]\d|2[0-3]):([0-5]\d)$/.exec(slot);
  if (!match) throw new Error(`Journey slot must look like "Sat 10:15", got "${slot}"`);
  const weekday = WEEKDAYS.findIndex((day) => day.short === match[1]);
  return { weekday, dayName: WEEKDAYS[weekday].name, time: Number(match[2]) * 60 + Number(match[3]) };
}

export function formatClock(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Monday to Sunday, the slot's day selected; Sunday shown as closed unless the slot is on a Sunday. */
export function bookingDayStrip(weekday: number): { short: string; selected: boolean; closed: boolean }[] {
  return [1, 2, 3, 4, 5, 6, 0].map((day) => ({
    short: WEEKDAYS[day].short.slice(0, 2),
    selected: day === weekday,
    closed: day === 0 && weekday !== 0,
  }));
}

/** Four times around the slot: two earlier (the nearer one taken), the slot itself and one later (taken). */
export function bookingTimes(slotMinutes: number): { label: string; selected: boolean; taken: boolean }[] {
  return [-60, -30, 0, 45].map((offset) => ({
    label: formatClock(slotMinutes + offset),
    selected: offset === 0,
    taken: offset === -30 || offset === 45,
  }));
}

/**
 * Up to three barbers on shift that day, the chosen one included. Throws when the chosen barber does not
 * work that weekday, so a walk-through can never book someone who is off.
 */
export function journeyBarbers<T extends { siteId: string; days: readonly number[] }>(
  all: readonly T[],
  chosenId: string,
  weekday: number,
): T[] {
  const onShift = all.filter((barber) => barber.days.includes(weekday));
  const chosen = onShift.find((barber) => barber.siteId === chosenId);
  if (!chosen) throw new Error(`Barber "${chosenId}" does not work on weekday ${weekday}`);
  const others = onShift.filter((barber) => barber !== chosen).slice(0, 2);
  return [chosen, ...others];
}
