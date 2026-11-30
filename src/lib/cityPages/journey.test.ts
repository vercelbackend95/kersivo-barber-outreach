import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HERITAGE_BARBERS } from '@/lib/demo/heritage/data';
import { PUBLISHED_CITY_PAGES } from '@/lib/seo/cityPages';
import { bookingDayStrip, bookingTimes, formatClock, journeyBarbers, parseJourneySlot } from './journey';

describe('city walk-through helpers', () => {
  it('reads a "Sat 10:15" slot', () => {
    expect(parseJourneySlot('Sat 10:15')).toEqual({ weekday: 6, dayName: 'Saturday', time: 615 });
    expect(parseJourneySlot('Thu 17:30')).toEqual({ weekday: 4, dayName: 'Thursday', time: 1050 });
    expect(() => parseJourneySlot('Saturday 10am')).toThrow();
  });

  it('builds a Monday-to-Sunday strip with the slot day selected and Sunday closed', () => {
    const strip = bookingDayStrip(6);
    expect(strip.map((day) => day.short)).toEqual(['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']);
    expect(strip.filter((day) => day.selected).map((day) => day.short)).toEqual(['Sa']);
    expect(strip.filter((day) => day.closed).map((day) => day.short)).toEqual(['Su']);
  });

  it('offers four times around the slot with the slot selected', () => {
    const times = bookingTimes(parseJourneySlot('Fri 17:45').time);
    expect(times.map((time) => time.label)).toEqual(['16:45', '17:15', '17:45', '18:30']);
    expect(times.find((time) => time.selected)?.label).toBe('17:45');
    expect(times.find((time) => time.selected)?.taken).toBe(false);
    expect(formatClock(570)).toBe('09:30');
  });

  it('never books a barber on their day off', () => {
    expect(() => journeyBarbers(HERITAGE_BARBERS, 'rafi', 5)).toThrow();
    expect(journeyBarbers(HERITAGE_BARBERS, 'kit', 6)[0].siteId).toBe('kit');
  });
});

describe.each(PUBLISHED_CITY_PAGES.map((city) => [city.name, city] as const))('%s walk-through data', (_name, city) => {
  const j = city.journey;

  it('books a demo barber who works that day, with up to three on shift', () => {
    const slot = parseJourneySlot(j.slot);
    const barbers = journeyBarbers(HERITAGE_BARBERS, j.barber, slot.weekday);
    expect(barbers[0].siteId).toBe(j.barber);
    expect(barbers.length).toBeGreaterThanOrEqual(2);
    expect(barbers.length).toBeLessThanOrEqual(3);
  });

  it('shows the search before the booking and before closing time', () => {
    const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
    expect(j.clock).toMatch(/^\d{2}:\d{2}$/);
    expect(toMin(j.clock)).toBeLessThan(parseJourneySlot(j.slot).time);
    expect(parseJourneySlot(j.slot).time + j.serviceMinutes).toBeLessThanOrEqual(toMin(j.closes));
  });

  it('uses product photos that exist in the Heritage Grooming demo', () => {
    for (const image of [j.productImage, ...j.shelf.map((item) => item.image)]) {
      expect(existsSync(`public/demo/heritage-grooming/assets/img/featured/${image}.webp`), image).toBe(true);
    }
  });

  it('keeps map points inside the frame and names the walk-through street on the map', () => {
    for (const point of [j.map.shop, j.map.you, ...(j.map.rail ? [j.map.rail.at] : [])]) {
      expect(point.x).toBeGreaterThan(5);
      expect(point.x).toBeLessThan(95);
      expect(point.y).toBeGreaterThan(15);
      expect(point.y).toBeLessThan(90);
    }
    expect(j.map.streets.map((street) => street.name)).toContain(j.near);
    expect(j.map.streets.filter((street) => street.kind === 'main').length).toBeGreaterThanOrEqual(1);
  });

  it('writes its own scene for every step, naming the district or street in the first', () => {
    expect(Object.keys(j.scenes)).toEqual(['search', 'profile', 'book', 'pickup']);
    expect(j.scenes.search).toMatch(new RegExp(`${j.district}|${j.near}`));
    expect(j.scenes.search).toContain(j.query);
    expect(j.lead).toContain(j.district);
  });
});
