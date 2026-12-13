/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import TodayTimeline from './TodayTimeline';
import { AdminClockContext, type AdminClock } from './adminClock';
import { atDayMinute } from '@/lib/admin/blacklineDemoFixtures/time';

const DAY = '2026-03-10'; // a Tuesday
const clock: AdminClock = { frozen: true, nowMs: () => Date.parse('2026-03-10T11:40:00.000Z') };

function mockMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
}

function booking(id: string, barberId: string, start: number, end: number, extra: Record<string, unknown> = {}) {
  return {
    id,
    fullName: `Client ${id}`,
    email: null,
    status: 'BOOKED',
    startAt: atDayMinute(DAY, start),
    endAt: atDayMinute(DAY, end),
    barberId,
    barber: { name: barberId },
    service: { id: 'svc', name: 'Haircut' },
    ...extra,
  };
}

function renderCalendar(props: Partial<React.ComponentProps<typeof TodayTimeline>> = {}) {
  return render(
    <AdminClockContext.Provider value={clock}>
      <TodayTimeline
        barbers={[
          { id: 'ellis', name: 'Ellis Ward', shiftWindow: { startMinutes: 9 * 60, endMinutes: 17 * 60 } },
          { id: 'kit', name: 'Kit Moss', shiftWindow: null },
        ]}
        bookings={[
          booking('a', 'ellis', 10 * 60, 10 * 60 + 45),
          booking('b', 'ellis', 10 * 60 + 15, 11 * 60, { paymentStatus: 'PAID', paymentRequired: true }),
          booking('c', 'ellis', 14 * 60, 14 * 60 + 30),
        ]}
        timeBlocks={[]}
        selectedDate={DAY}
        allowInitialNowScroll={false}
        onBookingClick={() => undefined}
        {...props}
      />
    </AdminClockContext.Provider>,
  );
}

describe('TodayTimeline v2 booking calendar', () => {
  afterEach(() => cleanup());

  it('renders one column per barber with their working hours, and hatches a day off', () => {
    mockMatchMedia();
    const { container } = renderCalendar();
    const heads = Array.from(container.querySelectorAll('.tl-col-id')).map((el) => el.textContent);
    expect(heads).toEqual(['Ellis09:00–17:00', 'KitOff']);
    expect(container.querySelector('[data-timeline-version="2"]')).toBeTruthy();
    // Ellis: before 09:00 and after 17:00 hatched; Kit: the whole column.
    const [ellis, kit] = Array.from(container.querySelectorAll('.tl-col'));
    expect(ellis.querySelectorAll('.tl-off')).toHaveLength(2);
    expect(kit.querySelectorAll('.tl-off')).toHaveLength(1);
    expect(kit.querySelector('.tl-off-label')?.textContent).toBe('Off');
  });

  it('puts overlapping appointments side by side and keeps the now laser', () => {
    mockMatchMedia();
    const { container } = renderCalendar();
    const a = container.querySelector<HTMLElement>('.tl-card[data-booking-id="a"]')!;
    const b = container.querySelector<HTMLElement>('.tl-card[data-booking-id="b"]')!;
    const c = container.querySelector<HTMLElement>('.tl-card[data-booking-id="c"]')!;
    expect(a.style.getPropertyValue('--tl-lanes')).toBe('2');
    expect(a.style.getPropertyValue('--tl-lane')).toBe('0');
    expect(b.style.getPropertyValue('--tl-lane')).toBe('1');
    expect(c.style.getPropertyValue('--tl-lanes')).toBe('1');
    expect(b.querySelector('.tl-card-icon--paid')).toBeTruthy();
    expect(container.querySelector('.admin-vtl-now-row')?.textContent).toContain('11:40');
    expect(container.querySelector('.tl-cal-open')?.textContent).toBe('09:00 – 17:00');
  });

  it('changes day from the week strip and opens the appointment actions from a card', () => {
    mockMatchMedia();
    const onSelectDate = vi.fn();
    const { container } = renderCalendar({ onSelectDate });
    fireEvent.click(screen.getByRole('button', { name: /Wednesday 11 March 2026/ }));
    expect(onSelectDate).toHaveBeenCalledWith('2026-03-11');
    fireEvent.click(screen.getByRole('button', { name: 'Next week' }));
    expect(onSelectDate).toHaveBeenCalledWith('2026-03-17');

    fireEvent.click(container.querySelector('.tl-card[data-booking-id="c"]')!);
    const dialog = screen.getByRole('dialog', { name: 'Appointment' });
    expect(dialog.textContent).toContain('Client c');
    expect(dialog.querySelector('.tl-btn--status')).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Appointment' })).toBeNull();
  });

  it('hides a barber column from the filter menu', () => {
    mockMatchMedia();
    const { container } = renderCalendar();
    fireEvent.click(screen.getByRole('button', { name: 'Filter barbers' }));
    fireEvent.click(screen.getByLabelText('Kit Moss'));
    expect(container.querySelectorAll('.tl-col-head')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Filter barbers, 1 hidden' })).toBeTruthy();
  });
});
