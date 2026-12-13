import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { formatInTimeZone } from 'date-fns-tz';
import { minutesInLondonDay } from '../../lib/booking/time';
import { getEffectiveBookingStatus, getManualBookingActionOptions } from '../../lib/booking/operationalStatus';
import { getBookingPaymentChipState } from '../../lib/booking/paymentReporting';
import { getBookingStatusTone, getStatusLabel } from './bookingStatus';
import { SkeletonVerticalTimeline } from '../skeleton';
import { ArrowRight, Check, ChevronDown, Scissors, Star, User, X } from '../lucide-react';
import ClientProfilePanel from './ClientProfilePanel';
import { adminFetchJson, ADMIN_DEMO_BLOCKED_EVENT } from './adminAuth';
import { useAdminClock } from './adminClock';
import { resolveClientIdForBooking } from '../../lib/admin/resolveClientIdForBooking';
import { scrollContainerToRow } from '../../lib/admin/timelineNowScroll';
import { isHolidayBlockTitle } from '../../lib/admin/todayWorkingHours';
import '../../styles/components/admin-timeline.css';

/** A barber's working hours on the shown day, in London minutes from midnight. */
export type ShiftWindow = {
  startMinutes: number;
  endMinutes: number;
  breakStartMin?: number | null;
  breakEndMin?: number | null;
};

export type TimelineBarber = {
  id: string;
  name: string;
  avatarUrl?: string | null;
  /**
   * Working hours on `selectedDate`. `null` = off that day (column hatched);
   * omitted = unknown (no out-of-hours shading).
   */
  shiftWindow?: ShiftWindow | null;
};

export type TimelineBooking = {
  id: string;
  fullName: string;
  /** Null when the viewer is not allowed to see the client's email. */
  email: string | null;
  phone?: string | null;
  clientTags?: string[];
  clientAvatarUrl?: string | null;
  status: string;
  startAt: string;
  endAt: string;
  barberId?: string;
  clientId?: string | null;
  notes?: string | null;
  rescheduledAt?: string | null;
  barber: { name: string };
  service: { id?: string; name: string };
  paymentRequired?: boolean;
  depositAmountPence?: number | null;
  paymentStatus?: string | null;
  totalPricePence?: number | null;
  servicePricePenceAtBooking?: number | null;
};

type TimelineTimeBlock = {
  id: string;
  title: string;
  barberId?: string | null;
  startAt: string;
  endAt: string;
};

type TodayTimelineProps = {
  barbers: TimelineBarber[];
  bookings: TimelineBooking[];
  timeBlocks: TimelineTimeBlock[];
  selectedDate: string;
  isLoading?: boolean;
  isSearchActive?: boolean;
  allowInitialNowScroll?: boolean;
  /**
   * Landing showcase: move only the timeline's own scroll container to the "now" row (never
   * the page or any other ancestor), with an eased scroll the visitor can watch.
   */
  containInitialNowScroll?: boolean;
  /** Fires once when the initial scroll to "now" starts. */
  onInitialNowScroll?: () => void;
  scrollContainerRef?: React.RefObject<HTMLDivElement | null>;
  onBookingClick: (booking: TimelineBooking) => void;
  onGoToNextDay?: () => void;
  /** @deprecated v1 floating button label; the v2 calendar uses its own day menu. */
  nextDayShortLabel?: string;
  /** Week strip, day title and "more" menu change the day through this. Embeds leave it out. */
  onSelectDate?: (date: string) => void;
  /** Day title, opening hours, filter/more menus and week strip above the grid. */
  showHeader?: boolean;
  floatingTopRight?: React.ReactNode;
  /**
   * Preview/landing embeds: when provided, tapping a client profile routes to
   * this handler instead of opening the real ClientProfilePanel (and skips the
   * client-lookup fetch). Admin usage leaves this undefined for normal behavior.
   */
  onClientProfileIntercept?: (booking: TimelineBooking) => void;
  /**
   * Preview/landing embeds: appointment actions show the demo lock instead of
   * changing anything. Real admin leaves this undefined.
   */
  previewSwipe?: boolean;
  /** Deep-link: scroll to this booking's card and highlight it once present. */
  focusBookingId?: string | null;
  /**
   * Landing embeds: reveal the focused booking by scrolling only the timeline's own scroll
   * container (never the page). Real admin leaves this undefined.
   */
  containFocusScroll?: boolean;
  onFocusBookingHandled?: (bookingId: string) => void;
  /** Linked roster id for BARBER; null for Owner/Manager. */
  sessionBarberId?: string | null;
  /** When true, actor can change service and use shop cancel/reschedule. */
  canManageBookings?: boolean;
};

const ADMIN_TIMEZONE = 'Europe/London';
const NOW_REFRESH_MS = 15000;

function usePrefersReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduce(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  return reduce;
}

// ─── Utility formatters ───────────────────────────────────────────────────────

function formatTimeRange(startAt: string, endAt: string): string {
  const start = formatInTimeZone(new Date(startAt), ADMIN_TIMEZONE, 'HH:mm');
  const end = formatInTimeZone(new Date(endAt), ADMIN_TIMEZONE, 'HH:mm');
  return `${start} – ${end}`;
}

function formatDuration(startAt: string, endAt: string): string {
  const mins = Math.round((new Date(endAt).getTime() - new Date(startAt).getTime()) / 60000);
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h} hr` : `${h} hr ${m} min`;
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '—';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function getLondonMinuteOfDay(input: Date | string): number {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return 0;
  return minutesInLondonDay(date);
}

function getCurrentLondonTimeLabel(nowMs: number): string {
  return formatInTimeZone(new Date(nowMs), ADMIN_TIMEZONE, 'HH:mm');
}

function formatEndTime(endAt: string): string {
  return formatInTimeZone(new Date(endAt), ADMIN_TIMEZONE, 'HH:mm');
}

// ─── Booking ticket (inline expansion) ────────────────────────────────────────

type ServiceOption = {
  id: string;
  name: string;
  durationMinutes: number;
  pricePence: number;
  bufferMinutes?: number;
  isActive?: boolean;
  barberServices?: Array<{ barber: { id: string; name?: string; active?: boolean } }>;
};

const SERVICE_EDITABLE_STATUSES = new Set(['BOOKED', 'ARRIVED', 'IN_PROGRESS']);

type TimeState = 'idle' | 'future' | 'live' | 'past';

function getTimeState(booking: TimelineBooking, nowMs: number | null): TimeState {
  if (nowMs === null) return 'idle';
  const startMs = new Date(booking.startAt).getTime();
  const endMs = new Date(booking.endAt).getTime();
  if (nowMs >= endMs) return 'past';
  if (nowMs >= startMs) return 'live';
  return 'future';
}

function formatMinutesShort(totalMinutes: number): string {
  const mins = Math.max(1, Math.round(totalMinutes));
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h} hr` : `${h} hr ${m} min`;
}

function getTimingLabel(booking: TimelineBooking, nowMs: number | null, cancelled: boolean): string | null {
  if (nowMs === null || cancelled) return null;
  const startMs = new Date(booking.startAt).getTime();
  const endMs = new Date(booking.endAt).getTime();
  if (nowMs >= endMs) return `Ended ${formatEndTime(booking.endAt)}`;
  if (nowMs >= startMs) return `${formatMinutesShort((endMs - nowMs) / 60000)} left`;
  const until = (startMs - nowMs) / 60000;
  return until > 12 * 60 ? null : `Starts in ${formatMinutesShort(until)}`;
}

function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? fullName;
}

function formatPence(pence: number): string {
  return `£${(pence / 100).toFixed(2)}`;
}

type StatusMenuItem = {
  value: 'ARRIVED' | 'IN_PROGRESS' | 'COMPLETED' | 'NO_SHOW' | 'CANCELLED_BY_SHOP' | 'RESCHEDULE';
  label: string;
  enabled: boolean;
  reason: string;
};

type PopoverPosition = { left: number; maxHeight: number; top?: number; bottom?: number };

type BookingTicketProps = {
  booking: TimelineBooking;
  barber: TimelineBarber;
  index: number;
  nowMs: number | null;
  onExpand: () => void;
  onStatusChange?: (bookingId: string, newStatus: string) => void;
  onClientProfile?: (booking: TimelineBooking) => void;
  isClientProfileLoading?: boolean;
  /** Preview embeds: actions show the demo lock instead of mutating. */
  isPreview?: boolean;
  /** Can mutate this booking (own seat or shop manager). */
  canMutateBooking?: boolean;
  /** Can replace service (Owner/Manager with bookings.manage). */
  canChangeService?: boolean;
  /** Status menu scope: barber day-of only, or full shop actions. */
  actionRoleScope?: 'barber' | 'shop';
};

const BookingTicket = memo(function BookingTicket({
  booking,
  barber,
  index,
  nowMs,
  onExpand,
  onStatusChange,
  onClientProfile,
  isClientProfileLoading = false,
  isPreview = false,
  canMutateBooking = true,
  canChangeService = true,
  actionRoleScope = 'shop',
}: BookingTicketProps) {
  const clock = useAdminClock();
  const timeRange = formatTimeRange(booking.startAt, booking.endAt);
  const duration = formatDuration(booking.startAt, booking.endAt);
  const [barberImgError, setBarberImgError] = useState(false);
  const [clientImgError, setClientImgError] = useState(false);
  const hasClientAvatar = Boolean(booking.clientAvatarUrl?.trim()) && !clientImgError;
  const clientTags = (booking.clientTags ?? []).map((tag) => tag.trim()).filter(Boolean);

  const rootRef = useRef<HTMLElement>(null);
  const anchorRef = useRef<HTMLElement | null>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  // ── Optimistic status ─────────────────────────────────────────────────────────
  const [localStatus, setLocalStatus] = useState(booking.status);
  const [isMobileView, setIsMobileView] = useState(false);
  const [isStatusSheetOpen, setIsStatusSheetOpen] = useState(false);
  const [isServiceSheetOpen, setIsServiceSheetOpen] = useState(false);
  const [actionError, setActionError] = useState('');
  const [serviceError, setServiceError] = useState('');
  const [popoverPos, setPopoverPos] = useState<PopoverPosition | null>(null);

  // ── Service picker ────────────────────────────────────────────────────────────
  const [services, setServices] = useState<ServiceOption[]>([]);
  const [serviceLoading, setServiceLoading] = useState(false);
  const [pendingService, setPendingService] = useState<ServiceOption | null>(null);
  const [serviceReplaceLoading, setServiceReplaceLoading] = useState(false);

  const isMenuOpen = isStatusSheetOpen || isServiceSheetOpen;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 640px)');
    const sync = () => setIsMobileView(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    setBarberImgError(false);
  }, [barber.avatarUrl]);

  useEffect(() => {
    setClientImgError(false);
  }, [booking.clientAvatarUrl]);

  useEffect(() => {
    setLocalStatus(booking.status);
  }, [booking.status]);

  useEffect(() => {
    if (!isMobileView || !isMenuOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isMobileView, isMenuOpen]);

  const updatePopoverPosition = useCallback(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const margin = 8;
    const gap = 6;
    const width = Math.min(19 * 16, window.innerWidth - margin * 2);
    const preferred = Math.min(window.innerHeight * 0.52, 22 * 16);
    const spaceBelow = window.innerHeight - rect.bottom - gap - margin;
    const spaceAbove = rect.top - gap - margin;
    const left = Math.max(margin, Math.min(rect.left, window.innerWidth - width - margin));
    if (spaceBelow >= Math.min(preferred, 220) || spaceBelow >= spaceAbove) {
      setPopoverPos({ left, top: rect.bottom + gap, maxHeight: Math.max(160, Math.min(preferred, spaceBelow)) });
    } else {
      setPopoverPos({
        left,
        bottom: window.innerHeight - rect.top + gap,
        maxHeight: Math.max(160, Math.min(preferred, spaceAbove)),
      });
    }
  }, []);

  useEffect(() => {
    if (isMobileView || !isMenuOpen) {
      setPopoverPos(null);
      return undefined;
    }
    updatePopoverPosition();
    const scrollRoot = rootRef.current?.closest('.admin-vtl-scroll');
    const onReposition = () => updatePopoverPosition();
    scrollRoot?.addEventListener('scroll', onReposition, { passive: true });
    window.addEventListener('resize', onReposition);
    return () => {
      scrollRoot?.removeEventListener('scroll', onReposition);
      window.removeEventListener('resize', onReposition);
    };
  }, [isMobileView, isMenuOpen, updatePopoverPosition]);

  // Move focus into the menu when it opens; hand it back to the trigger when it closes.
  useEffect(() => {
    if (!isMenuOpen) return undefined;
    const id = window.requestAnimationFrame(() => {
      const host = isMobileView ? sheetRef.current : popoverRef.current;
      const target =
        host?.querySelector<HTMLElement>('.admin-vtl-bottom-sheet-content button:not([disabled])') ??
        host?.querySelector<HTMLElement>('button:not([disabled])');
      target?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(id);
  }, [isMenuOpen, isMobileView, popoverPos === null]);

  const closeActionSheets = useCallback(() => {
    const host = isMobileView ? sheetRef.current : popoverRef.current;
    const hadFocus = Boolean(host && host.contains(document.activeElement));
    setIsStatusSheetOpen(false);
    setIsServiceSheetOpen(false);
    setPendingService(null);
    setServiceError('');
    if (hadFocus) anchorRef.current?.focus({ preventScroll: true });
  }, [isMobileView]);

  useEffect(() => {
    if (!isMenuOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      if (pendingService) {
        setPendingService(null);
        setServiceError('');
        return;
      }
      closeActionSheets();
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [isMenuOpen, pendingService, closeActionSheets]);

  // ── Status mutation ───────────────────────────────────────────────────────────
  const handleStatusChange = useCallback(
    async (newStatus: string) => {
      const prev = localStatus;
      setLocalStatus(newStatus);
      setActionError('');
      try {
        await adminFetchJson(`/api/admin/bookings/${booking.id}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: newStatus }),
          errorMessage: 'Could not update booking status.',
        });
        onStatusChange?.(booking.id, newStatus);
        closeActionSheets();
      } catch (error) {
        setLocalStatus(prev);
        setActionError(error instanceof Error ? error.message : 'Could not update booking status.');
      }
    },
    [booking.id, localStatus, onStatusChange, closeActionSheets],
  );

  // ── Service picker helpers ────────────────────────────────────────────────────
  const openServicePicker = useCallback(async () => {
    setServiceLoading(true);
    setServiceError('');
    try {
      const data = await adminFetchJson<{ services?: ServiceOption[] }>('/api/admin/services', {
        errorMessage: 'Could not load services.',
      });
      setServices(data.services ?? []);
    } catch (error) {
      setServices([]);
      setServiceError(error instanceof Error ? error.message : 'Could not load services.');
    } finally {
      setServiceLoading(false);
    }
  }, []);

  const isSameBookingService = useCallback(
    (svc: ServiceOption) => {
      if (booking.service.id && svc.id === booking.service.id) return true;
      return svc.name === booking.service.name;
    },
    [booking.service.id, booking.service.name],
  );

  const handleServiceReplace = useCallback(
    async (serviceId: string) => {
      setServiceError('');
      setServiceReplaceLoading(true);
      try {
        await adminFetchJson(`/api/admin/bookings/${booking.id}/service`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ serviceId }),
          errorMessage: 'Could not update booking service.',
        });
        onStatusChange?.(booking.id, localStatus);
        closeActionSheets();
      } catch (error) {
        setServiceError(error instanceof Error ? error.message : 'Could not update booking service.');
      } finally {
        setServiceReplaceLoading(false);
      }
    },
    [booking.id, localStatus, onStatusChange, closeActionSheets],
  );

  const confirmServiceReplace = useCallback(() => {
    if (!pendingService || serviceReplaceLoading) return;
    void handleServiceReplace(pendingService.id);
  }, [pendingService, serviceReplaceLoading, handleServiceReplace]);

  const handleServiceOptionSelect = useCallback(
    (svc: ServiceOption) => {
      setServiceError('');
      if (isSameBookingService(svc)) {
        closeActionSheets();
        return;
      }
      setPendingService(svc);
    },
    [isSameBookingService, closeActionSheets],
  );

  // ── Derived status flags ──────────────────────────────────────────────────────
  const clockNowMs = clock.nowMs();
  const effectiveStatus = getEffectiveBookingStatus({
    status: localStatus,
    startAt: booking.startAt,
    endAt: booking.endAt,
    nowMs: clockNowMs,
  });
  const statusLabel = getStatusLabel(effectiveStatus, booking.rescheduledAt);
  const isCancelled = effectiveStatus.startsWith('CANCELLED') || effectiveStatus === 'NO_SHOW';
  const isCompleted = effectiveStatus === 'COMPLETED';
  const showServiceChange =
    canChangeService && SERVICE_EDITABLE_STATUSES.has(localStatus) && effectiveStatus !== 'COMPLETED';
  const assignedBarberId = booking.barberId ?? barber.id;
  const eligibleServices = services.filter(
    (svc) =>
      svc.isActive !== false &&
      (svc.barberServices ?? []).some((link) => link.barber.id === assignedBarberId),
  );
  const pendingServiceEndLabel = pendingService
    ? formatEndTime(
        new Date(
          new Date(booking.startAt).getTime() +
            (pendingService.durationMinutes + (pendingService.bufferMinutes || 0)) * 60 * 1000,
        ).toISOString(),
      )
    : null;
  const statusMenuItems: StatusMenuItem[] = canMutateBooking
    ? (getManualBookingActionOptions(
        { startAt: booking.startAt, endAt: booking.endAt, nowMs: clockNowMs },
        actionRoleScope,
      ) as StatusMenuItem[])
    : [];
  const localTone = getBookingStatusTone({
    status: effectiveStatus,
    rescheduledAt: booking.rescheduledAt ?? null,
  });
  const timeState = getTimeState(booking, nowMs);
  const timingLabel = getTimingLabel(booking, nowMs, isCancelled);

  const openStatusActions = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      e.stopPropagation();
      if (!canMutateBooking) return;
      if (isPreview) {
        window.dispatchEvent(new CustomEvent(ADMIN_DEMO_BLOCKED_EVENT));
        return;
      }
      anchorRef.current = e.currentTarget;
      if (isStatusSheetOpen) {
        closeActionSheets();
        return;
      }
      setActionError('');
      setPendingService(null);
      setIsServiceSheetOpen(false);
      setIsStatusSheetOpen(true);
    },
    [isPreview, canMutateBooking, isStatusSheetOpen, closeActionSheets],
  );

  const openServiceActions = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      e.stopPropagation();
      if (!showServiceChange) return;
      if (isPreview) {
        window.dispatchEvent(new CustomEvent(ADMIN_DEMO_BLOCKED_EVENT));
        return;
      }
      anchorRef.current = e.currentTarget;
      if (isServiceSheetOpen) {
        closeActionSheets();
        return;
      }
      setServiceError('');
      setPendingService(null);
      setIsStatusSheetOpen(false);
      setIsServiceSheetOpen(true);
      void openServicePicker();
    },
    [openServicePicker, isPreview, showServiceChange, isServiceSheetOpen, closeActionSheets],
  );

  const statusActionsContent = (
    <div className="admin-vtl-bottom-sheet-content admin-vtl-action-sheet-content tl-menu">
      {actionError ? <p className="admin-vtl-message-chooser-error" role="alert">{actionError}</p> : null}
      {statusMenuItems.map((item) => {
        const isReschedule = item.value === 'RESCHEDULE';
        const tone = isReschedule
          ? 'rescheduled'
          : getBookingStatusTone({ status: item.value, rescheduledAt: booking.rescheduledAt ?? null });
        const isUnavailableFromState =
          (item.value === 'CANCELLED_BY_SHOP' || item.value === 'RESCHEDULE') && (isCancelled || isCompleted);
        const enabled = item.enabled && !isUnavailableFromState;
        const reason = isUnavailableFromState
          ? `Unavailable: booking is ${statusLabel.toLowerCase()}.`
          : item.reason;
        const label = isReschedule ? item.label : getStatusLabel(item.value, booking.rescheduledAt);
        const isCurrent = !isReschedule && item.value === effectiveStatus;
        return (
          <button
            key={item.value}
            type="button"
            className={`tl-menu-item tl-menu-item--${tone}${isCurrent ? ' tl-menu-item--current' : ''}`}
            disabled={!enabled}
            aria-current={isCurrent ? 'true' : undefined}
            onClick={() => {
              if (!enabled) return;
              if (isReschedule) {
                closeActionSheets();
                onExpand();
              } else if (item.value !== effectiveStatus) {
                void handleStatusChange(item.value);
              } else {
                closeActionSheets();
              }
            }}
          >
            <span className="tl-menu-dot" aria-hidden="true" />
            <span className="tl-menu-text">
              <span className="tl-menu-label">{label}</span>
              <span className="tl-menu-reason">{reason}</span>
            </span>
            {isCurrent ? <Check className="tl-menu-check" width={14} height={14} aria-hidden /> : null}
          </button>
        );
      })}
    </div>
  );

  const serviceActionsContent = (
    <div className="admin-vtl-bottom-sheet-content admin-vtl-action-sheet-content tl-menu">
      {pendingService ? (
        <div className="tl-confirm">
          <p className="tl-confirm-title">Change service?</p>
          <p className="tl-confirm-copy">
            <strong>{booking.service.name}</strong>
            <ArrowRight className="tl-confirm-arrow" width={13} height={13} aria-hidden />
            <strong>{pendingService.name}</strong>
          </p>
          <dl className="tl-confirm-facts">
            <div>
              <dt>New price</dt>
              <dd>{formatPence(pendingService.pricePence)}</dd>
            </div>
            {pendingServiceEndLabel ? (
              <div>
                <dt>New end time</dt>
                <dd>{pendingServiceEndLabel}</dd>
              </div>
            ) : null}
          </dl>
          {serviceError ? <p className="admin-vtl-message-chooser-error" role="alert">{serviceError}</p> : null}
          <div className="tl-confirm-actions">
            <button
              type="button"
              className="tl-btn"
              disabled={serviceReplaceLoading}
              onClick={() => {
                setPendingService(null);
                setServiceError('');
              }}
            >
              Back
            </button>
            <button
              type="button"
              className="tl-btn tl-btn--primary"
              disabled={serviceReplaceLoading}
              onClick={confirmServiceReplace}
            >
              {serviceReplaceLoading ? 'Saving…' : 'Change service'}
            </button>
          </div>
        </div>
      ) : serviceLoading ? (
        <p className="tl-menu-note">Loading services…</p>
      ) : serviceError && eligibleServices.length === 0 ? (
        <p className="admin-vtl-message-chooser-error" role="alert">{serviceError}</p>
      ) : !serviceError && eligibleServices.length === 0 ? (
        <p className="tl-menu-note">No services available for this barber.</p>
      ) : (
        <>
          {serviceError ? <p className="admin-vtl-message-chooser-error" role="alert">{serviceError}</p> : null}
          {eligibleServices.map((svc) => {
            const isCurrent = isSameBookingService(svc);
            return (
              <button
                key={svc.id}
                type="button"
                className={`tl-menu-item tl-menu-item--service${isCurrent ? ' tl-menu-item--current' : ''}`}
                aria-current={isCurrent ? 'true' : undefined}
                onClick={() => handleServiceOptionSelect(svc)}
              >
                <span className="tl-menu-text">
                  <span className="tl-menu-label">{svc.name}</span>
                  <span className="tl-menu-reason">{formatMinutesShort(svc.durationMinutes)}</span>
                </span>
                <span className="tl-menu-price">{formatPence(svc.pricePence)}</span>
              </button>
            );
          })}
        </>
      )}
    </div>
  );

  // ── Payment helpers ───────────────────────────────────────────────────────────
  const displayAmount =
    booking.totalPricePence != null
      ? formatPence(booking.totalPricePence)
      : booking.servicePricePenceAtBooking != null
        ? formatPence(booking.servicePricePenceAtBooking)
        : null;
  const paymentMethod = booking.paymentRequired ? 'Deposit' : 'Cash';
  const paymentChipState = getBookingPaymentChipState({
    status: effectiveStatus,
    startAt: booking.startAt,
    endAt: booking.endAt,
    paymentStatus: booking.paymentStatus ?? null,
    // Same clock as the rest of the ticket (frozen and demo clocks differ from Date.now()).
    nowMs: clock.nowMs(),
  });
  const isPaid = paymentChipState === 'paid';
  const menuTitle = isStatusSheetOpen ? 'Update status' : 'Change service';

  const bottomSheetPortal =
    isMobileView && isMenuOpen
      ? createPortal(
          <div
            className="admin-vtl-bottom-sheet-backdrop tl-sheet-backdrop"
            onClick={(e) => {
              e.stopPropagation();
              closeActionSheets();
            }}
          >
            <div
              ref={sheetRef}
              className="admin-vtl-bottom-sheet tl-sheet"
              role="dialog"
              aria-modal="true"
              aria-labelledby={`tl-sheet-title-${booking.id}`}
              onClick={(e) => e.stopPropagation()}
            >
              <span className="tl-sheet-grip" aria-hidden="true" />
              <div className="tl-menu-header">
                <div>
                  <p id={`tl-sheet-title-${booking.id}`} className="tl-menu-title">{menuTitle}</p>
                  <p className="tl-menu-sub">{`${booking.fullName} · ${timeRange}`}</p>
                </div>
                <button type="button" className="tl-icon-btn" onClick={closeActionSheets} aria-label="Close">
                  <X width={16} height={16} aria-hidden />
                </button>
              </div>
              {isStatusSheetOpen ? statusActionsContent : serviceActionsContent}
            </div>
          </div>,
          document.body,
        )
      : null;

  const desktopActionPopover =
    !isMobileView && isMenuOpen && popoverPos
      ? createPortal(
          <>
            <div
              className="admin-vtl-action-popover-backdrop"
              aria-hidden="true"
              onClick={(e) => {
                e.stopPropagation();
                closeActionSheets();
              }}
            />
            <div
              ref={popoverRef}
              className="admin-vtl-action-popover admin-vtl-action-popover--portal tl-popover"
              role="dialog"
              aria-labelledby={`tl-popover-title-${booking.id}`}
              style={{
                top: popoverPos.top ?? 'auto',
                bottom: popoverPos.bottom ?? 'auto',
                left: popoverPos.left,
                maxHeight: popoverPos.maxHeight,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="tl-menu-header">
                <div>
                  <p id={`tl-popover-title-${booking.id}`} className="tl-menu-title">{menuTitle}</p>
                  <p className="tl-menu-sub">{`${booking.fullName} · ${timeRange}`}</p>
                </div>
                <button type="button" className="tl-icon-btn" onClick={closeActionSheets} aria-label="Close">
                  <X width={16} height={16} aria-hidden />
                </button>
              </div>
              {isStatusSheetOpen ? statusActionsContent : serviceActionsContent}
            </div>
          </>,
          document.body,
        )
      : null;

  const clientProfileDisabled = isClientProfileLoading || !onClientProfile;

  return (
    <article
      ref={rootRef}
      className={`tl-ticket tl-ticket--${localTone} tl-ticket--${timeState}`}
      data-booking-id={booking.id}
      tabIndex={-1}
      style={{ '--tl-i': index } as React.CSSProperties}
      aria-label={`${booking.fullName}, ${booking.service.name}, ${timeRange}, ${statusLabel}`}
    >
      <div className="tl-ticket-head">
        <div className="tl-ticket-avatars" aria-hidden="true">
          <span className="tl-ava tl-ava--barber admin-vtl-expansion-avatar--barber">
            {barber.avatarUrl && !barberImgError ? (
              <img
                src={barber.avatarUrl}
                alt=""
                className="admin-vtl-expansion-avatar-img"
                loading="lazy"
                width={40}
                height={40}
                onError={() => setBarberImgError(true)}
              />
            ) : (
              <span className="tl-ava-initials">{getInitials(barber.name)}</span>
            )}
          </span>
          <span
            className={`tl-ava tl-ava--client ${hasClientAvatar ? 'admin-vtl-expansion-avatar--client' : 'admin-vtl-expansion-avatar--client-placeholder'}`}
          >
            {hasClientAvatar ? (
              <img
                src={booking.clientAvatarUrl ?? undefined}
                alt=""
                className="admin-vtl-expansion-avatar-img"
                loading="lazy"
                width={24}
                height={24}
                onError={() => setClientImgError(true)}
              />
            ) : (
              <span className="tl-ava-initials">{getInitials(booking.fullName)}</span>
            )}
          </span>
        </div>

        <div className="tl-ticket-id">
          <p className="tl-ticket-client">{booking.fullName}</p>
          <p className="tl-ticket-service">{booking.service.name}</p>
        </div>

        <div className="tl-ticket-amount">
          <span className="tl-ticket-price">{displayAmount ?? '—'}</span>
          <span className={`tl-ticket-pay tl-ticket-pay--${isPaid ? 'paid' : 'unpaid'}`}>
            {isPaid ? 'Paid' : 'Unpaid'}
            <span className="tl-ticket-pay-method">{` · ${paymentMethod}`}</span>
          </span>
        </div>
      </div>

      <p className="tl-ticket-meta">
        <span className="tl-ticket-time">{timeRange}</span>
        <span className="tl-sep" aria-hidden="true" />
        <span>{duration}</span>
        <span className="tl-sep" aria-hidden="true" />
        <span>{`with ${firstName(barber.name)}`}</span>
        {timingLabel ? (
          <span className={`tl-ticket-timing tl-ticket-timing--${timeState}`}>{timingLabel}</span>
        ) : null}
      </p>

      {clientTags.length > 0 ? (
        <ul className="tl-ticket-tags" aria-label="Client tags">
          {clientTags.map((tag, tagIndex) => (
            <li key={`${booking.id}-${tag}-${tagIndex}`} className="tl-ticket-tag">
              {tag}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="tl-ticket-actions">
        {canMutateBooking ? (
          <button
            type="button"
            className={`tl-btn tl-btn--status tl-btn--tone-${localTone}${isStatusSheetOpen ? ' is-open' : ''}`}
            onClick={openStatusActions}
            aria-haspopup="dialog"
            aria-expanded={isStatusSheetOpen}
            aria-label={`Status: ${statusLabel}. Update status for ${booking.fullName}`}
          >
            <span className="tl-status-dot" aria-hidden="true" />
            <span className="tl-btn-label">{statusLabel}</span>
            <ChevronDown className="tl-btn-chevron" width={14} height={14} aria-hidden />
          </button>
        ) : (
          <span className={`tl-status-static tl-btn--tone-${localTone}`}>
            <span className="tl-status-dot" aria-hidden="true" />
            {statusLabel}
          </span>
        )}
        <button
          type="button"
          className="tl-btn"
          onClick={(e) => {
            e.stopPropagation();
            onClientProfile?.(booking);
          }}
          disabled={clientProfileDisabled}
          aria-busy={isClientProfileLoading || undefined}
          aria-label={`Open client profile for ${booking.fullName}`}
        >
          <User className="tl-btn-icon" width={15} height={15} aria-hidden />
          <span className="tl-btn-label">{isClientProfileLoading ? 'Opening…' : 'Client profile'}</span>
        </button>
        {showServiceChange ? (
          <button
            type="button"
            className={`tl-btn${isServiceSheetOpen ? ' is-open' : ''}`}
            onClick={openServiceActions}
            aria-haspopup="dialog"
            aria-expanded={isServiceSheetOpen}
            aria-label={`Change service for ${booking.fullName}`}
          >
            <Scissors className="tl-btn-icon" width={15} height={15} aria-hidden />
            <span className="tl-btn-label">Change service</span>
          </button>
        ) : null}
        {!canMutateBooking ? <span className="tl-ticket-readonly">View only</span> : null}
      </div>

      {bottomSheetPortal}
      {desktopActionPopover}
    </article>
  );
});

// ─── Calendar v2: geometry helpers ───────────────────────────────────────────

const DAY_MINUTES = 24 * 60;
const DEFAULT_RANGE_START = 8 * 60;
const DEFAULT_RANGE_END = 20 * 60;
const GRID_STEP_MINUTES = 15;
const WEEKDAY_SHORT = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const MOBILE_QUERY = '(max-width: 640px)';

function ymdToUtcNoon(ymd: string): Date {
  return new Date(`${ymd}T12:00:00.000Z`);
}

function addDaysYmd(ymd: string, days: number): string {
  const date = ymdToUtcNoon(ymd);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** ISO weekday: 1 = Monday … 7 = Sunday. */
function isoWeekdayOf(ymd: string): number {
  const day = ymdToUtcNoon(ymd).getUTCDay();
  return day === 0 ? 7 : day;
}

function weekOf(ymd: string): string[] {
  const monday = addDaysYmd(ymd, 1 - isoWeekdayOf(ymd));
  return Array.from({ length: 7 }, (_, index) => addDaysYmd(monday, index));
}

function formatDayMinute(minute: number): string {
  const safe = Math.max(0, Math.min(DAY_MINUTES, Math.round(minute)));
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

function formatDayTitle(selectedDate: string, today: string): string {
  if (selectedDate === today) return 'Today';
  if (selectedDate === addDaysYmd(today, 1)) return 'Tomorrow';
  if (selectedDate === addDaysYmd(today, -1)) return 'Yesterday';
  return formatInTimeZone(ymdToUtcNoon(selectedDate), 'UTC', 'EEE d MMM');
}

function formatLongDate(ymd: string): string {
  return formatInTimeZone(ymdToUtcNoon(ymd), 'UTC', 'EEEE d MMMM yyyy');
}

type CardVariant = 'booked' | 'arrived' | 'live' | 'done' | 'cancelled' | 'rescheduled' | 'pending';

function getCardVariant(effectiveStatus: string, rescheduledAt?: string | null): CardVariant {
  if (effectiveStatus.startsWith('CANCELLED') || effectiveStatus === 'NO_SHOW') return 'cancelled';
  if (effectiveStatus === 'IN_PROGRESS') return 'live';
  if (effectiveStatus === 'ARRIVED') return 'arrived';
  if (effectiveStatus === 'COMPLETED') return 'done';
  if (rescheduledAt || effectiveStatus.includes('RESCHEDULED')) return 'rescheduled';
  if (effectiveStatus === 'BOOKED') return 'booked';
  return 'pending';
}

const CARD_PALETTE_SIZE = 6;

/** Stable colour slot per service, so the same service keeps its colour across days. */
function paletteIndexFor(key: string): number {
  let hash = 0;
  for (let index = 0; index < key.length; index += 1) hash = (hash * 31 + key.charCodeAt(index)) >>> 0;
  return hash % CARD_PALETTE_SIZE;
}

type PlacedBooking = {
  booking: TimelineBooking;
  barber: TimelineBarber;
  start: number;
  end: number;
  lane: number;
  lanes: number;
};

type PlacedBlock = {
  block: TimelineTimeBlock;
  start: number;
  end: number;
};

type CalendarColumn = {
  key: string;
  barber: TimelineBarber;
  unassigned: boolean;
  /** undefined = hours unknown (no hatching); null = off all day. */
  shift: ShiftWindow | null | undefined;
  offLabel: string | null;
  bookings: PlacedBooking[];
  blocks: PlacedBlock[];
};

/** Side-by-side lanes for overlapping appointments in one column. */
function layoutLanes(items: Array<Omit<PlacedBooking, 'lane' | 'lanes'>>): PlacedBooking[] {
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
  const out: PlacedBooking[] = [];
  let cluster: PlacedBooking[] = [];
  let clusterEnd = -1;
  let laneEnds: number[] = [];

  const flush = () => {
    const lanes = Math.max(1, laneEnds.length);
    for (const item of cluster) item.lanes = lanes;
    out.push(...cluster);
    cluster = [];
    laneEnds = [];
  };

  for (const item of sorted) {
    if (cluster.length > 0 && item.start >= clusterEnd) flush();
    let lane = laneEnds.findIndex((end) => end <= item.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(item.end);
    } else {
      laneEnds[lane] = item.end;
    }
    cluster.push({ ...item, lane, lanes: 1 });
    clusterEnd = cluster.length === 1 ? item.end : Math.max(clusterEnd, item.end);
  }
  if (cluster.length > 0) flush();
  return out;
}

function bookingMinutes(booking: TimelineBooking): { start: number; end: number } {
  const start = getLondonMinuteOfDay(booking.startAt);
  const durationMin = Math.max(
    5,
    Math.round((new Date(booking.endAt).getTime() - new Date(booking.startAt).getTime()) / 60000),
  );
  return { start, end: Math.min(DAY_MINUTES, start + durationMin) };
}

function blockMinutes(block: TimelineTimeBlock, selectedDate: string): { start: number; end: number } {
  const startDay = formatInTimeZone(new Date(block.startAt), ADMIN_TIMEZONE, 'yyyy-MM-dd');
  const endDay = formatInTimeZone(new Date(block.endAt), ADMIN_TIMEZONE, 'yyyy-MM-dd');
  const start = startDay < selectedDate ? 0 : getLondonMinuteOfDay(block.startAt);
  const end = endDay > selectedDate ? DAY_MINUTES : getLondonMinuteOfDay(block.endAt);
  return { start, end: Math.max(start, end) };
}

function buildColumns(
  barbers: TimelineBarber[],
  bookings: TimelineBooking[],
  timeBlocks: TimelineTimeBlock[],
  selectedDate: string,
): CalendarColumn[] {
  const columns: CalendarColumn[] = barbers.map((barber) => ({
    key: barber.id,
    barber,
    unassigned: false,
    shift: barber.shiftWindow,
    offLabel: barber.shiftWindow === null ? 'Off' : null,
    bookings: [],
    blocks: [],
  }));
  const byId = new Map(columns.map((column) => [column.key, column]));
  const pending = new Map<string, Array<Omit<PlacedBooking, 'lane' | 'lanes'>>>();

  for (const booking of bookings) {
    let column = booking.barberId ? byId.get(booking.barberId) : undefined;
    if (!column) {
      const key = booking.barberId ? `extra-${booking.barberId}` : 'unassigned';
      column = byId.get(key);
      if (!column) {
        column = {
          key,
          barber: { id: booking.barberId ?? '', name: booking.barberId ? booking.barber.name : 'Unassigned' },
          unassigned: !booking.barberId,
          shift: undefined,
          offLabel: null,
          bookings: [],
          blocks: [],
        };
        byId.set(key, column);
        columns.push(column);
      }
    }
    const { start, end } = bookingMinutes(booking);
    const list = pending.get(column.key) ?? [];
    list.push({ booking, barber: column.barber, start, end });
    pending.set(column.key, list);
  }

  for (const column of columns) {
    column.bookings = layoutLanes(pending.get(column.key) ?? []);
  }

  for (const block of timeBlocks) {
    const { start, end } = blockMinutes(block, selectedDate);
    if (end <= start) continue;
    const targets = block.barberId ? columns.filter((column) => column.barber.id === block.barberId) : columns;
    for (const column of targets) {
      if (isHolidayBlockTitle(block.title) && start <= 60 && end >= DAY_MINUTES - 60) {
        column.offLabel = 'Holiday';
        column.shift = null;
        continue;
      }
      column.blocks.push({ block, start, end });
    }
  }

  return columns;
}

function computeRange(columns: CalendarColumn[], nowDayMinute: number | null): { start: number; end: number } {
  let lo = Number.POSITIVE_INFINITY;
  let hi = Number.NEGATIVE_INFINITY;
  const take = (start: number, end: number) => {
    lo = Math.min(lo, start);
    hi = Math.max(hi, end);
  };
  for (const column of columns) {
    if (column.shift) take(column.shift.startMinutes, column.shift.endMinutes);
    for (const placed of column.bookings) take(placed.start, placed.end);
  }
  if (nowDayMinute !== null) take(nowDayMinute, nowDayMinute);
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) {
    lo = DEFAULT_RANGE_START;
    hi = DEFAULT_RANGE_END;
  }
  const start = Math.max(0, Math.min(DEFAULT_RANGE_START, Math.floor(lo / 60) * 60 - 60));
  const end = Math.min(DAY_MINUTES, Math.max(start + 8 * 60, Math.ceil(hi / 60) * 60 + 60));
  return { start, end };
}

/** Union of every working barber's hours, shown under the day title ("Open 09:00–19:00"). */
function getOpenLabel(columns: CalendarColumn[]): string | null {
  const known = columns.filter((column) => !column.unassigned && column.shift !== undefined);
  if (known.length === 0) return null;
  const working = known.filter((column) => column.shift);
  if (working.length === 0) return 'Closed';
  const start = Math.min(...working.map((column) => column.shift!.startMinutes));
  const end = Math.max(...working.map((column) => column.shift!.endMinutes));
  return `${formatDayMinute(start)} – ${formatDayMinute(end)}`;
}

type Segment = { start: number; end: number; label?: string };

/** Out-of-hours stretches for a column: before the shift, the break, after the shift. */
function getOffSegments(column: CalendarColumn, range: { start: number; end: number }): Segment[] {
  if (column.shift === undefined) return [];
  if (column.shift === null) return [{ start: range.start, end: range.end, label: column.offLabel ?? 'Off' }];
  const segments: Segment[] = [];
  const { startMinutes, endMinutes, breakStartMin, breakEndMin } = column.shift;
  if (startMinutes > range.start) segments.push({ start: range.start, end: startMinutes });
  if (breakStartMin != null && breakEndMin != null && breakEndMin > breakStartMin) {
    segments.push({ start: breakStartMin, end: breakEndMin, label: 'Break' });
  }
  if (endMinutes < range.end) segments.push({ start: endMinutes, end: range.end });
  return segments
    .map((segment) => ({ ...segment, start: Math.max(range.start, segment.start), end: Math.min(range.end, segment.end) }))
    .filter((segment) => segment.end > segment.start);
}

function yStyle(start: number, end: number, rangeStart: number): React.CSSProperties {
  return { '--tl-y': start - rangeStart, '--tl-h': Math.max(0, end - start) } as React.CSSProperties;
}

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia(query);
    const sync = () => setMatches(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, [query]);
  return matches;
}

// ─── Small icons used only by the calendar chrome ────────────────────────────

function IconChevron({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir === 'left' ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6'} />
    </svg>
  );
}

function IconFilter() {
  return (
    <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
      <path d="M3 6h18M7 12h10M10 18h4" />
    </svg>
  );
}

function IconMore() {
  return (
    <svg viewBox="0 0 24 24" width={18} height={18} fill="currentColor" aria-hidden="true">
      <circle cx="12" cy="5" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="12" cy="19" r="1.8" />
    </svg>
  );
}

// ─── Column header ────────────────────────────────────────────────────────────

const ColumnHead = memo(function ColumnHead({ column }: { column: CalendarColumn }) {
  const [imgError, setImgError] = useState(false);
  const { barber } = column;
  useEffect(() => setImgError(false), [barber.avatarUrl]);
  const hours = column.shift
    ? `${formatDayMinute(column.shift.startMinutes)}–${formatDayMinute(column.shift.endMinutes)}`
    : column.shift === null
      ? column.offLabel ?? 'Off'
      : column.unassigned
        ? 'No barber'
        : '';
  return (
    <div className={`tl-col-head${column.shift === null ? ' tl-col-head--off' : ''}`} role="columnheader">
      <span className="tl-col-ava" aria-hidden="true">
        {barber.avatarUrl && !imgError ? (
          <img src={barber.avatarUrl} alt="" width={32} height={32} loading="lazy" onError={() => setImgError(true)} />
        ) : (
          <span className="tl-col-ava-initials">{column.unassigned ? '?' : getInitials(barber.name)}</span>
        )}
      </span>
      <span className="tl-col-id">
        <span className="tl-col-name">{firstName(barber.name)}</span>
        {hours ? <span className="tl-col-hours">{hours}</span> : null}
      </span>
    </div>
  );
});

// ─── Appointment card ─────────────────────────────────────────────────────────

type CalendarCardProps = {
  placed: PlacedBooking;
  rangeStart: number;
  nowMs: number | null;
  statusOverride?: string;
  isActive: boolean;
  isSearchActive: boolean;
  onOpen: (booking: TimelineBooking, anchor: HTMLElement) => void;
};

const CalendarCard = memo(function CalendarCard({
  placed,
  rangeStart,
  nowMs,
  statusOverride,
  isActive,
  isSearchActive,
  onOpen,
}: CalendarCardProps) {
  const clock = useAdminClock();
  const { booking, start, end, lane, lanes } = placed;
  const status = statusOverride ?? booking.status;
  const effectiveStatus = getEffectiveBookingStatus({
    status,
    startAt: booking.startAt,
    endAt: booking.endAt,
    nowMs: clock.nowMs(),
  });
  const variant = getCardVariant(effectiveStatus, booking.rescheduledAt);
  const timeState = getTimeState(booking, nowMs);
  const statusLabel = getStatusLabel(effectiveStatus, booking.rescheduledAt);
  const isPaid =
    getBookingPaymentChipState({
      status: effectiveStatus,
      startAt: booking.startAt,
      endAt: booking.endAt,
      paymentStatus: booking.paymentStatus ?? null,
      nowMs: clock.nowMs(),
    }) === 'paid';
  const isDone = effectiveStatus === 'COMPLETED' || effectiveStatus === 'ARRIVED';
  const tags = (booking.clientTags ?? []).map((tag) => tag.trim()).filter(Boolean);
  const duration = end - start;
  const size = duration < 30 ? 'xs' : duration < 45 ? 'sm' : 'md';
  const colour = paletteIndexFor(booking.service.id || booking.service.name);
  const timeRange = `${formatDayMinute(start)} – ${formatDayMinute(end)}`;
  const slotKey = formatDayMinute(start);
  const style = {
    ...yStyle(start, end, rangeStart),
    '--tl-lane': lane,
    '--tl-lanes': lanes,
  } as React.CSSProperties;

  return (
    <button
      type="button"
      className={[
        'tl-card',
        'tl-row--booked',
        `tl-card--${variant}`,
        `tl-card--${timeState}`,
        `tl-card--${size}`,
        `tl-card--c${colour}`,
        isActive ? 'tl-card--active' : '',
        isSearchActive ? 'tl-card--match' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={style}
      data-booking-id={booking.id}
      data-vtl-slot={slotKey}
      aria-haspopup="dialog"
      aria-expanded={isActive}
      aria-label={`${timeRange}, ${booking.fullName}, ${booking.service.name}, with ${placed.barber.name}, ${statusLabel}${isPaid ? ', paid' : ''}`}
      onClick={(event) => {
        event.stopPropagation();
        onOpen(booking, event.currentTarget);
      }}
    >
      <span className="tl-card-top">
        <span className="tl-card-time">{timeRange}</span>
        <span className="tl-card-icons" aria-hidden="true">
          {tags.length > 0 ? (
            <span className="tl-card-icon tl-card-icon--tag" title={tags.join(', ')}>
              <Star width={10} height={10} />
            </span>
          ) : null}
          {isPaid ? <span className="tl-card-icon tl-card-icon--paid">£</span> : null}
          {isDone ? (
            <span className="tl-card-icon tl-card-icon--ok">
              <Check width={10} height={10} />
            </span>
          ) : null}
          {variant === 'cancelled' ? (
            <span className="tl-card-icon tl-card-icon--cancelled">
              <X width={10} height={10} />
            </span>
          ) : null}
        </span>
      </span>
      <span className="tl-card-title">
        <span className="tl-card-client">{booking.fullName}</span>
        <span className="tl-card-dot" aria-hidden="true">
          {' • '}
        </span>
        <span className="tl-card-service">{booking.service.name}</span>
      </span>
    </button>
  );
});

// ─── Now marker ("laser") ─────────────────────────────────────────────────────

const NowRow = memo(function NowRow({ timeLabel }: { timeLabel: string }) {
  return (
    <div className="admin-vtl-now-row tl-now" aria-hidden="true">
      <span className="tl-now-time">{timeLabel}</span>
      <span className="tl-now-line">
        <span className="tl-now-dot" />
      </span>
    </div>
  );
});

// ─── Header: day title, opening hours, filter, more, week strip ───────────────

type HeaderProps = {
  selectedDate: string;
  todayDate: string;
  openLabel: string | null;
  columns: CalendarColumn[];
  hiddenColumnKeys: Set<string>;
  onToggleColumn: (key: string) => void;
  onShowAllColumns: () => void;
  onSelectDate?: (date: string) => void;
  onGoToNextDay?: () => void;
  onJumpToNow?: () => void;
};

function useDismiss(open: boolean, close: () => void, ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      close();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open, close, ref]);
}

function CalendarHeader({
  selectedDate,
  todayDate,
  openLabel,
  columns,
  hiddenColumnKeys,
  onToggleColumn,
  onShowAllColumns,
  onSelectDate,
  onGoToNextDay,
  onJumpToNow,
}: HeaderProps) {
  const dateInputRef = useRef<HTMLInputElement>(null);
  const filterRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const closeFilter = useCallback(() => setFilterOpen(false), []);
  const closeMore = useCallback(() => setMoreOpen(false), []);
  useDismiss(filterOpen, closeFilter, filterRef);
  useDismiss(moreOpen, closeMore, moreRef);

  const week = useMemo(() => weekOf(selectedDate), [selectedDate]);
  const title = formatDayTitle(selectedDate, todayDate);
  const isToday = selectedDate === todayDate;
  const hiddenCount = columns.filter((column) => hiddenColumnKeys.has(column.key)).length;
  const goNext = onSelectDate ? () => onSelectDate(addDaysYmd(selectedDate, 1)) : onGoToNextDay;

  const openPicker = () => {
    const input = dateInputRef.current;
    if (!input) return;
    if (typeof input.showPicker === 'function') {
      try {
        input.showPicker();
        return;
      } catch {
        // Falls through to focus + click.
      }
    }
    input.focus();
    input.click();
  };

  const moreItems: Array<{ key: string; label: string; run: () => void }> = [];
  if (isToday && onJumpToNow) moreItems.push({ key: 'now', label: 'Jump to now', run: onJumpToNow });
  if (onSelectDate && !isToday) moreItems.push({ key: 'today', label: 'Go to today', run: () => onSelectDate(todayDate) });
  if (onSelectDate) {
    moreItems.push({ key: 'prev', label: 'Previous day', run: () => onSelectDate(addDaysYmd(selectedDate, -1)) });
  }
  if (goNext) moreItems.push({ key: 'next', label: 'Next day', run: goNext });

  return (
    <header className="tl-cal-header">
      <div className="tl-cal-bar">
        <div className="tl-cal-day">
          {onSelectDate ? (
            <div className="tl-cal-day-picker">
              <button
                type="button"
                className="tl-cal-day-btn"
                onClick={openPicker}
                aria-label={`${formatLongDate(selectedDate)}. Choose another date`}
              >
                <span className="tl-cal-day-title">{title}</span>
                <ChevronDown width={16} height={16} aria-hidden />
              </button>
              <input
                ref={dateInputRef}
                type="date"
                className="tl-cal-date-input"
                value={selectedDate}
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => {
                  if (event.target.value) onSelectDate(event.target.value);
                }}
              />
            </div>
          ) : (
            <p className="tl-cal-day-btn tl-cal-day-btn--static">
              <span className="tl-cal-day-title">{title}</span>
            </p>
          )}
          {openLabel ? (
            <p className="tl-cal-open">
              <span className={`tl-cal-open-dot${openLabel === 'Closed' ? ' is-closed' : ''}`} aria-hidden="true" />
              {openLabel}
            </p>
          ) : null}
        </div>

        <div className="tl-cal-tools">
          {columns.length > 1 ? (
            <div className="tl-cal-menu-wrap" ref={filterRef}>
              <button
                type="button"
                className={`tl-cal-icon-btn${hiddenCount > 0 ? ' is-filtered' : ''}`}
                aria-haspopup="true"
                aria-expanded={filterOpen}
                aria-label={hiddenCount > 0 ? `Filter barbers, ${hiddenCount} hidden` : 'Filter barbers'}
                onClick={() => {
                  setMoreOpen(false);
                  setFilterOpen((open) => !open);
                }}
              >
                <IconFilter />
                {hiddenCount > 0 ? <span className="tl-cal-badge" aria-hidden="true">{hiddenCount}</span> : null}
              </button>
              {filterOpen ? (
                <div className="tl-cal-menu" role="group" aria-label="Show barbers">
                  <p className="tl-cal-menu-title">Show barbers</p>
                  {columns.map((column) => {
                    const checked = !hiddenColumnKeys.has(column.key);
                    return (
                      <label key={column.key} className="tl-cal-menu-check">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={checked && hiddenCount === columns.length - 1}
                          onChange={() => onToggleColumn(column.key)}
                        />
                        <span>{column.barber.name}</span>
                      </label>
                    );
                  })}
                  {hiddenCount > 0 ? (
                    <button type="button" className="tl-cal-menu-item tl-cal-menu-item--reset" onClick={onShowAllColumns}>
                      Show everyone
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
          {moreItems.length > 0 ? (
            <div className="tl-cal-menu-wrap" ref={moreRef}>
              <button
                type="button"
                className="tl-cal-icon-btn"
                aria-haspopup="menu"
                aria-expanded={moreOpen}
                aria-label="More calendar options"
                onClick={() => {
                  setFilterOpen(false);
                  setMoreOpen((open) => !open);
                }}
              >
                <IconMore />
              </button>
              {moreOpen ? (
                <div className="tl-cal-menu" role="menu" aria-label="Calendar options">
                  {moreItems.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      role="menuitem"
                      className="tl-cal-menu-item"
                      onClick={() => {
                        setMoreOpen(false);
                        item.run();
                      }}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      <nav className="tl-week" aria-label="Choose a day this week">
        {onSelectDate ? (
          <button
            type="button"
            className="tl-week-arrow"
            aria-label="Previous week"
            onClick={() => onSelectDate(addDaysYmd(selectedDate, -7))}
          >
            <IconChevron dir="left" />
          </button>
        ) : null}
        <ol className="tl-week-days">
          {week.map((day, index) => {
            const isSelected = day === selectedDate;
            const isDayToday = day === todayDate;
            const className = [
              'tl-week-day',
              isSelected ? 'is-selected' : '',
              isDayToday ? 'is-today' : '',
              index >= 5 ? 'is-weekend' : '',
            ]
              .filter(Boolean)
              .join(' ');
            const content = (
              <>
                <span className="tl-week-name">{WEEKDAY_SHORT[index]}</span>
                <span className="tl-week-num">{Number(day.slice(8, 10))}</span>
              </>
            );
            return (
              <li key={day}>
                {onSelectDate ? (
                  <button
                    type="button"
                    className={className}
                    aria-pressed={isSelected}
                    aria-current={isDayToday ? 'date' : undefined}
                    aria-label={`${formatLongDate(day)}${isDayToday ? ', today' : ''}`}
                    onClick={() => onSelectDate(day)}
                  >
                    {content}
                  </button>
                ) : (
                  <span className={className} aria-current={isDayToday ? 'date' : undefined}>
                    {content}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
        {onSelectDate ? (
          <button
            type="button"
            className="tl-week-arrow"
            aria-label="Next week"
            onClick={() => onSelectDate(addDaysYmd(selectedDate, 7))}
          >
            <IconChevron dir="right" />
          </button>
        ) : null}
      </nav>
    </header>
  );
}

// ─── Appointment detail (desktop popover / mobile sheet) ─────────────────────

type DetailProps = {
  booking: TimelineBooking;
  barber: TimelineBarber;
  anchor: HTMLElement | null;
  isMobile: boolean;
  nowMs: number | null;
  onClose: () => void;
  onExpand: (booking: TimelineBooking) => void;
  onStatusChange: (bookingId: string, status: string) => void;
  onClientProfile: (booking: TimelineBooking) => void;
  isClientProfileLoading: boolean;
  isPreview: boolean;
  canMutateBooking: boolean;
  canChangeService: boolean;
  actionRoleScope: 'barber' | 'shop';
};

function BookingDetail({
  booking,
  barber,
  anchor,
  isMobile,
  nowMs,
  onClose,
  onExpand,
  onStatusChange,
  onClientProfile,
  isClientProfileLoading,
  isPreview,
  canMutateBooking,
  canChangeService,
  actionRoleScope,
}: DetailProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; maxHeight: number } | null>(null);

  const place = useCallback(() => {
    if (isMobile || !anchor) return;
    const rect = anchor.getBoundingClientRect();
    const margin = 12;
    const width = Math.min(380, window.innerWidth - margin * 2);
    const spaceRight = window.innerWidth - rect.right - margin;
    const left =
      spaceRight >= width + 8
        ? rect.right + 8
        : rect.left - width - 8 >= margin
          ? rect.left - width - 8
          : Math.max(margin, Math.min(rect.left, window.innerWidth - width - margin));
    const maxHeight = Math.min(window.innerHeight - margin * 2, 560);
    const top = Math.max(margin, Math.min(rect.top, window.innerHeight - maxHeight - margin));
    setPos({ top, left, maxHeight });
  }, [anchor, isMobile]);

  useEffect(() => {
    place();
    if (isMobile) return undefined;
    const onReposition = () => place();
    window.addEventListener('resize', onReposition);
    const scroller = anchor?.closest('.admin-vtl-scroll');
    scroller?.addEventListener('scroll', onReposition, { passive: true });
    return () => {
      window.removeEventListener('resize', onReposition);
      scroller?.removeEventListener('scroll', onReposition);
    };
  }, [place, isMobile, anchor]);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      dialogRef.current?.querySelector<HTMLElement>('button:not([disabled])')?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(id);
  }, [booking.id]);

  useEffect(() => {
    if (!isMobile) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isMobile]);

  const titleId = `tl-detail-title-${booking.id}`;
  const body = (
    <>
      <div className="tl-menu-header tl-detail-header">
        <div>
          <p id={titleId} className="tl-menu-title">Appointment</p>
          <p className="tl-menu-sub">{formatLongDate(formatInTimeZone(new Date(booking.startAt), ADMIN_TIMEZONE, 'yyyy-MM-dd'))}</p>
        </div>
        <button type="button" className="tl-icon-btn" onClick={onClose} aria-label="Close appointment">
          <X width={16} height={16} aria-hidden />
        </button>
      </div>
      <div className="tl-detail-body">
        <BookingTicket
          booking={booking}
          barber={barber}
          index={0}
          nowMs={nowMs}
          onExpand={() => onExpand(booking)}
          onStatusChange={onStatusChange}
          onClientProfile={onClientProfile}
          isClientProfileLoading={isClientProfileLoading}
          isPreview={isPreview}
          canMutateBooking={canMutateBooking}
          canChangeService={canChangeService}
          actionRoleScope={actionRoleScope}
        />
      </div>
    </>
  );

  if (isMobile) {
    return createPortal(
      <div className="admin-vtl-bottom-sheet-backdrop tl-sheet-backdrop tl-detail-backdrop" onClick={onClose}>
        <div
          ref={dialogRef}
          className="admin-vtl-bottom-sheet tl-sheet tl-detail tl-detail--sheet"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          onClick={(event) => event.stopPropagation()}
        >
          <span className="tl-sheet-grip" aria-hidden="true" />
          {body}
        </div>
      </div>,
      document.body,
    );
  }

  return createPortal(
    <>
      <div className="tl-detail-scrim" aria-hidden="true" onClick={onClose} />
      <div
        ref={dialogRef}
        className="tl-popover tl-detail tl-detail--popover"
        role="dialog"
        aria-labelledby={titleId}
        style={pos ? { top: pos.top, left: pos.left, maxHeight: pos.maxHeight } : { visibility: 'hidden' }}
        onClick={(event) => event.stopPropagation()}
      >
        {body}
      </div>
    </>,
    document.body,
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

function TodayTimeline({
  barbers,
  bookings,
  timeBlocks,
  selectedDate,
  isLoading = false,
  isSearchActive = false,
  allowInitialNowScroll = true,
  containInitialNowScroll = false,
  onInitialNowScroll,
  onBookingClick,
  scrollContainerRef,
  onGoToNextDay,
  onSelectDate,
  floatingTopRight,
  onClientProfileIntercept,
  previewSwipe = false,
  focusBookingId = null,
  containFocusScroll = false,
  onFocusBookingHandled,
  sessionBarberId = null,
  canManageBookings = true,
  showHeader = true,
}: TodayTimelineProps) {
  const localScrollRef = useRef<HTMLDivElement | null>(null);
  const activeScrollRef = scrollContainerRef ?? localScrollRef;
  const nowRowRef = useRef<HTMLDivElement | null>(null);
  const hasScrolledToNow = useRef(false);
  const scrollToNowRafRefs = useRef<{ first: number | null; second: number | null }>({ first: null, second: null });
  const containedNowScrollRef = useRef<(() => void) | null>(null);
  const handledFocusBookingIdRef = useRef<string | null>(null);
  const reduceMotion = usePrefersReducedMotion();
  const reduceMotionRef = useRef(reduceMotion);
  reduceMotionRef.current = reduceMotion;
  const onInitialNowScrollRef = useRef(onInitialNowScroll);
  onInitialNowScrollRef.current = onInitialNowScroll;
  const isMobile = useMediaQuery(MOBILE_QUERY);

  const [activeBookingId, setActiveBookingId] = useState<string | null>(null);
  const [detail, setDetail] = useState<{ bookingId: string; anchor: HTMLElement | null } | null>(null);
  const [statusOverrides, setStatusOverrides] = useState<Record<string, string>>({});
  const [hiddenColumnKeys, setHiddenColumnKeys] = useState<Set<string>>(() => new Set());
  const [clientPanelId, setClientPanelId] = useState<string | null>(null);
  const [clientProfileLoadingBookingId, setClientProfileLoadingBookingId] = useState<string | null>(null);

  // Fresh data from the server replaces optimistic status changes.
  useEffect(() => {
    setStatusOverrides({});
  }, [bookings]);

  const handleClientProfile = useCallback(async (booking: TimelineBooking) => {
    if (onClientProfileIntercept) {
      onClientProfileIntercept(booking);
      return;
    }
    setClientProfileLoadingBookingId(booking.id);
    try {
      const clientId = await resolveClientIdForBooking(booking);
      if (clientId) setClientPanelId(clientId);
    } finally {
      setClientProfileLoadingBookingId(null);
    }
  }, [onClientProfileIntercept]);

  const closeDetail = useCallback(() => {
    setDetail((current) => {
      if (current?.anchor && document.contains(current.anchor)) {
        current.anchor.focus({ preventScroll: true });
      }
      return null;
    });
    setActiveBookingId(null);
  }, []);

  const openDetail = useCallback((booking: TimelineBooking, anchor: HTMLElement) => {
    setActiveBookingId(booking.id);
    setDetail((current) => (current?.bookingId === booking.id ? null : { bookingId: booking.id, anchor }));
  }, []);

  const handleExpand = useCallback(
    (booking: TimelineBooking) => {
      onBookingClick(booking);
      setDetail(null);
      setActiveBookingId(null);
    },
    [onBookingClick],
  );

  const handleStatusChange = useCallback((bookingId: string, status: string) => {
    setStatusOverrides((current) => ({ ...current, [bookingId]: status }));
  }, []);

  // Close on ESC
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDetail();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [closeDetail]);

  const clock = useAdminClock();
  const todayLondon = formatInTimeZone(new Date(clock.nowMs()), ADMIN_TIMEZONE, 'yyyy-MM-dd');
  const isToday = selectedDate === todayLondon;

  const [nowDayMinute, setNowDayMinute] = useState<number | null>(() =>
    isToday ? getLondonMinuteOfDay(new Date(clock.nowMs())) : null,
  );
  const [nowTimeLabel, setNowTimeLabel] = useState<string>(() =>
    isToday ? getCurrentLondonTimeLabel(clock.nowMs()) : '',
  );

  useEffect(() => {
    if (!isToday) {
      setNowDayMinute(null);
      setNowTimeLabel('');
      return;
    }
    const tick = () => {
      setNowDayMinute(getLondonMinuteOfDay(new Date(clock.nowMs())));
      setNowTimeLabel(getCurrentLondonTimeLabel(clock.nowMs()));
    };
    tick();
    if (clock.frozen) return;
    const id = window.setInterval(tick, NOW_REFRESH_MS);
    return () => window.clearInterval(id);
  }, [clock, isToday, selectedDate]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const nowMs = useMemo(() => (isToday ? clock.nowMs() : null), [clock, nowDayMinute, isToday]);

  const allColumns = useMemo(
    () => buildColumns(barbers, bookings, timeBlocks, selectedDate),
    [barbers, bookings, timeBlocks, selectedDate],
  );
  const columns = useMemo(() => {
    const visible = allColumns.filter((column) => !hiddenColumnKeys.has(column.key));
    return visible.length > 0 ? visible : allColumns;
  }, [allColumns, hiddenColumnKeys]);
  const range = useMemo(() => computeRange(columns, nowDayMinute), [columns, nowDayMinute]);
  const openLabel = useMemo(() => getOpenLabel(allColumns), [allColumns]);

  const toggleColumn = useCallback((key: string) => {
    setHiddenColumnKeys((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);
  const showAllColumns = useCallback(() => setHiddenColumnKeys(new Set()), []);

  const nowInRange = nowDayMinute !== null && nowDayMinute >= range.start && nowDayMinute <= range.end;

  // Deep-link: scroll to the booking card and highlight it.
  useEffect(() => {
    if (!focusBookingId || isLoading) return;
    if (handledFocusBookingIdRef.current === focusBookingId) return;

    const booking = bookings.find((entry) => entry.id === focusBookingId);
    if (!booking) return;

    handledFocusBookingIdRef.current = focusBookingId;
    hasScrolledToNow.current = true;
    setActiveBookingId(focusBookingId);

    // Look inside this timeline first: a page can show more than one.
    const scope: ParentNode = activeScrollRef.current ?? document;
    const reveal = (el: HTMLElement) => {
      const container = activeScrollRef.current;
      if (containFocusScroll && container) {
        containedNowScrollRef.current?.();
        containedNowScrollRef.current = scrollContainerToRow(container, el, reduceMotionRef.current);
      } else {
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      }
    };

    let attempts = 0;
    const timeoutId = window.setTimeout(function revealFocusedCard() {
      const card = scope.querySelector(`.tl-card[data-booking-id="${focusBookingId}"]`) as HTMLElement | null;
      if (!card && attempts < 20) {
        attempts += 1;
        window.setTimeout(revealFocusedCard, 150);
        return;
      }
      if (card) {
        reveal(card);
        card.classList.add('admin-booking-hit-flash');
        window.setTimeout(() => card.classList.remove('admin-booking-hit-flash'), 2200);
        // Embeds keep keyboard focus where the visitor is (e.g. the booking phone).
        if (!containFocusScroll) {
          window.setTimeout(() => {
            card.focus?.({ preventScroll: true });
          }, 220);
        }
        onFocusBookingHandled?.(focusBookingId);
        return;
      }
      handledFocusBookingIdRef.current = null;
    }, 280);

    return () => window.clearTimeout(timeoutId);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookings, focusBookingId, isLoading, onFocusBookingHandled, containFocusScroll]);

  useEffect(() => {
    if (!focusBookingId) {
      handledFocusBookingIdRef.current = null;
    }
  }, [focusBookingId]);

  const jumpToNow = useCallback(() => {
    const el = nowRowRef.current;
    const container = activeScrollRef.current;
    if (!el || !container) return;
    containedNowScrollRef.current?.();
    containedNowScrollRef.current = scrollContainerToRow(container, el, reduceMotionRef.current);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isToday || !allowInitialNowScroll || hasScrolledToNow.current || focusBookingId) return;
    const el = nowRowRef.current;
    if (!el) return;
    hasScrolledToNow.current = true;
    if (containInitialNowScroll) {
      scrollToNowRafRefs.current.first = window.requestAnimationFrame(() => {
        scrollToNowRafRefs.current.first = null;
        scrollToNowRafRefs.current.second = window.requestAnimationFrame(() => {
          scrollToNowRafRefs.current.second = null;
          const container = activeScrollRef.current;
          if (!container) return;
          onInitialNowScrollRef.current?.();
          containedNowScrollRef.current?.();
          containedNowScrollRef.current = scrollContainerToRow(container, el, reduceMotionRef.current);
        });
      });
      return () => {
        const pending = scrollToNowRafRefs.current.first !== null || scrollToNowRafRefs.current.second !== null;
        if (scrollToNowRafRefs.current.first !== null) window.cancelAnimationFrame(scrollToNowRafRefs.current.first);
        if (scrollToNowRafRefs.current.second !== null) window.cancelAnimationFrame(scrollToNowRafRefs.current.second);
        scrollToNowRafRefs.current = { first: null, second: null };
        if (pending) hasScrolledToNow.current = false;
      };
    }
    scrollToNowRafRefs.current.first = window.requestAnimationFrame(() => {
      scrollToNowRafRefs.current.first = null;
      scrollToNowRafRefs.current.second = window.requestAnimationFrame(() => {
        scrollToNowRafRefs.current.second = null;
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });
    return () => {
      if (scrollToNowRafRefs.current.first !== null) {
        window.cancelAnimationFrame(scrollToNowRafRefs.current.first);
        scrollToNowRafRefs.current.first = null;
      }
      if (scrollToNowRafRefs.current.second !== null) {
        window.cancelAnimationFrame(scrollToNowRafRefs.current.second);
        scrollToNowRafRefs.current.second = null;
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowInitialNowScroll, containInitialNowScroll, focusBookingId, isToday, nowInRange]);

  useEffect(() => () => containedNowScrollRef.current?.(), []);

  useEffect(() => {
    hasScrolledToNow.current = false;
    setDetail(null);
    setActiveBookingId(null);
  }, [selectedDate]);

  const handleScrollClick = useCallback(() => {
    if (detail) closeDetail();
  }, [detail, closeDetail]);

  if (isLoading) {
    return <SkeletonVerticalTimeline />;
  }

  const hasAnyBookings = bookings.length > 0;
  const rangeMinutes = range.end - range.start;
  const ticks: number[] = [];
  for (let minute = range.start; minute < range.end; minute += GRID_STEP_MINUTES) ticks.push(minute);

  const detailBooking = detail ? bookings.find((booking) => booking.id === detail.bookingId) ?? null : null;
  const detailColumn = detailBooking
    ? allColumns.find((column) => column.bookings.some((placed) => placed.booking.id === detailBooking.id))
    : undefined;
  const detailCanMutate = detailBooking
    ? canManageBookings || Boolean(sessionBarberId && detailBooking.barberId === sessionBarberId)
    : false;

  const gridStyle = {
    '--tl-cols': columns.length,
    '--tl-range': rangeMinutes,
  } as React.CSSProperties;

  return (
    <section
      className={`admin-vtl tl tl-v2${isSearchActive ? ' tl-v2--filtered' : ''}`}
      aria-label={`Booking calendar for ${formatLongDate(selectedDate)}`}
      data-tl-motion={reduceMotion || clock.frozen ? undefined : 'on'}
      data-timeline-version="2"
    >
      {showHeader ? (
        <CalendarHeader
          selectedDate={selectedDate}
          todayDate={todayLondon}
          openLabel={openLabel}
          columns={allColumns}
          hiddenColumnKeys={hiddenColumnKeys}
          onToggleColumn={toggleColumn}
          onShowAllColumns={showAllColumns}
          onSelectDate={onSelectDate}
          onGoToNextDay={onGoToNextDay}
          onJumpToNow={nowInRange ? jumpToNow : undefined}
        />
      ) : null}
      {floatingTopRight ? <div className="admin-vtl-floating-slot">{floatingTopRight}</div> : null}
      <div className="admin-vtl-scroll tl-cal-scroll" ref={activeScrollRef} onClick={handleScrollClick}>
        <div className="tl-cal" style={gridStyle} role="grid" aria-label="Appointments by barber">
          <div className="tl-cal-head" role="row">
            <div className="tl-cal-corner" aria-hidden="true" />
            {columns.map((column) => (
              <ColumnHead key={column.key} column={column} />
            ))}
          </div>

          <div className="tl-cal-body">
            <div className="tl-cal-gutter" aria-hidden="true">
              {ticks.map((minute) => {
                const isHour = minute % 60 === 0;
                return (
                  <span
                    key={minute}
                    className={`tl-tick${isHour ? ' tl-tick--hour' : ''}${minute === range.start ? ' tl-tick--first' : ''}`}
                    style={yStyle(minute, minute, range.start)}
                  >
                    {isHour ? formatDayMinute(minute) : String(minute % 60)}
                  </span>
                );
              })}
            </div>

            {columns.map((column) => (
              <div
                key={column.key}
                className={`tl-col${column.shift === null ? ' tl-col--off' : ''}`}
                role="gridcell"
                aria-label={`${column.barber.name}: ${column.bookings.length} appointment${column.bookings.length === 1 ? '' : 's'}`}
              >
                {getOffSegments(column, range).map((segment) => (
                  <span
                    key={`off-${segment.start}`}
                    className="tl-off"
                    style={yStyle(segment.start, segment.end, range.start)}
                    aria-hidden="true"
                  >
                    {segment.label ? <span className="tl-off-label">{segment.label}</span> : null}
                  </span>
                ))}
                {column.blocks.map(({ block, start, end }) => {
                  const clippedStart = Math.max(range.start, start);
                  const clippedEnd = Math.min(range.end, end);
                  if (clippedEnd <= clippedStart) return null;
                  return (
                    <span
                      key={`${block.id}-${column.key}`}
                      className="tl-off tl-off--block"
                      style={yStyle(clippedStart, clippedEnd, range.start)}
                      title={`${block.title}, ${formatDayMinute(start)}–${formatDayMinute(end)}`}
                    >
                      <span className="tl-off-label">{block.title}</span>
                    </span>
                  );
                })}
                {column.bookings.map((placed) => (
                  <CalendarCard
                    key={placed.booking.id}
                    placed={placed}
                    rangeStart={range.start}
                    nowMs={nowMs}
                    statusOverride={statusOverrides[placed.booking.id]}
                    isActive={activeBookingId === placed.booking.id}
                    isSearchActive={isSearchActive}
                    onOpen={openDetail}
                  />
                ))}
              </div>
            ))}

            {nowInRange && nowDayMinute !== null ? (
              <div
                key="now-indicator"
                ref={nowRowRef}
                className="tl-now-anchor"
                style={yStyle(nowDayMinute, nowDayMinute, range.start)}
              >
                <NowRow timeLabel={nowTimeLabel || formatDayMinute(nowDayMinute)} />
              </div>
            ) : null}
          </div>
        </div>
        {!hasAnyBookings ? (
          <div className="admin-vtl-empty-overlay tl-cal-empty" aria-live="polite">
            <p>This day is completely free</p>
          </div>
        ) : null}
      </div>

      {detailBooking ? (
        <BookingDetail
          booking={statusOverrides[detailBooking.id] ? { ...detailBooking, status: statusOverrides[detailBooking.id] } : detailBooking}
          barber={detailColumn?.barber ?? { id: detailBooking.barberId ?? '', name: detailBooking.barber.name }}
          anchor={detail?.anchor ?? null}
          isMobile={isMobile}
          nowMs={nowMs}
          onClose={closeDetail}
          onExpand={handleExpand}
          onStatusChange={handleStatusChange}
          onClientProfile={handleClientProfile}
          isClientProfileLoading={clientProfileLoadingBookingId === detailBooking.id}
          isPreview={previewSwipe}
          canMutateBooking={detailCanMutate}
          canChangeService={canManageBookings && detailCanMutate}
          actionRoleScope={canManageBookings ? 'shop' : 'barber'}
        />
      ) : null}

      {clientPanelId && (
        <ClientProfilePanel
          clientId={clientPanelId}
          onClose={() => setClientPanelId(null)}
          onErased={() => setClientPanelId(null)}
        />
      )}
    </section>
  );
}

export default memo(TodayTimeline);
