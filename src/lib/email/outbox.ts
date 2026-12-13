import {
  EmailOutboundPurpose,
  EmailOutboundStatus,
  Prisma,
  type EmailOutbound,
} from '@prisma/client';
import { prisma } from '../db/client';
import { captureOpsException } from '../ops/sentry';
import { isReservedRecipient, logReservedRecipientSuppressed } from './reservedRecipients';
import {
  isEmailDeliveryConfigured,
  isEmailProviderAuthError,
  isPermanentEmailDeliveryError,
  sendRenderedEmail,
} from './sender';

const DEFAULT_MAX_ATTEMPTS = 6;
const BASE_BACKOFF_MS = 60_000;
const MAX_BACKOFF_MS = 60 * 60 * 1000;
/**
 * While Resend rejects our API key, rows stay QUEUED and retry hourly instead of failing after
 * maxAttempts. Past this age they are marked FAILED: a days-old booking email is worse than none.
 */
const AUTH_FAILURE_RETRY_WINDOW_MS = 72 * 60 * 60 * 1000;

/** Written on successful CAS claim; cleared when send finishes. Erasure treats this as in-flight. */
export const EMAIL_OUTBOX_IN_FLIGHT_ERROR = '__IN_FLIGHT__';

export type EmailOutboxPayload = {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
};

function backoffMs(attempts: number): number {
  return Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * 2 ** Math.max(0, attempts - 1));
}

function nextAttemptAt(attempts: number, now = new Date()): Date {
  return new Date(now.getTime() + backoffMs(attempts));
}

function parsePayload(raw: unknown): EmailOutboxPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const to = typeof obj.to === 'string' ? obj.to.trim() : '';
  const subject = typeof obj.subject === 'string' ? obj.subject : '';
  const html = typeof obj.html === 'string' ? obj.html : '';
  if (!to || !subject || !html) return null;
  const replyTo = typeof obj.replyTo === 'string' && obj.replyTo.trim() ? obj.replyTo.trim() : undefined;
  return { to, subject, html, replyTo };
}

/** Include the provider's own message (e.g. Resend's validation reason) when it has one. */
function describeDeliveryError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  const response = (error as { response?: unknown } | null)?.response;
  const providerMessage =
    response && typeof response === 'object' && typeof (response as { message?: unknown }).message === 'string'
      ? (response as { message: string }).message.trim()
      : '';
  return providerMessage && providerMessage !== message ? `${message} ${providerMessage}` : message;
}

async function alertEmailFailed(row: EmailOutbound, errorMessage: string): Promise<void> {
  captureOpsException(new Error(errorMessage), {
    route: 'email.outbox.deliverOutboxEmail',
    shopId: row.shopId ?? undefined,
    opsAlert: true,
    tags: { emailOutboundId: row.id, purpose: row.purpose },
  });
}

export type EnqueueEmailInput = {
  /** Null only for internal notifications that are not tied to a shop. */
  shopId: string | null;
  bookingId?: string | null;
  purpose: EmailOutboundPurpose;
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
  dedupeKey?: string | null;
  /**
   * Record the dedupe row without ever sending it (status SUPPRESSED, no payload).
   * Never drained, never counted as sent. Forced for reserved recipient domains (example.com, .test…).
   */
  suppressed?: boolean;
};

function buildOutboxRowData(input: EnqueueEmailInput) {
  const now = new Date();
  const to = input.to.trim().toLowerCase();
  const reservedRecipient = isReservedRecipient(to);
  if (reservedRecipient) logReservedRecipientSuppressed(`outbox:${input.purpose}`, to);
  const dedupeKey = input.dedupeKey?.trim() || null;
  const payload: EmailOutboxPayload = {
    to,
    subject: input.subject,
    html: input.html,
    ...(input.replyTo?.trim() ? { replyTo: input.replyTo.trim() } : {}),
  };

  const base = {
    shopId: input.shopId,
    bookingId: input.bookingId ?? null,
    toEmail: to,
    subject: input.subject,
    purpose: input.purpose,
    dedupeKey,
    attempts: 0,
    maxAttempts: DEFAULT_MAX_ATTEMPTS,
  };
  const data = input.suppressed || reservedRecipient
    ? {
        ...base,
        provider: 'suppressed',
        status: EmailOutboundStatus.SUPPRESSED,
        payload: Prisma.DbNull,
        nextAttemptAt: null,
        error: null,
      }
    : {
        ...base,
        provider: isEmailDeliveryConfigured() ? 'resend' : 'dev-log',
        status: EmailOutboundStatus.QUEUED,
        payload,
        nextAttemptAt: now,
        error: null,
      };
  return { dedupeKey, data };
}

/**
 * Write-ahead: enqueue a transactional email inside an existing Prisma transaction.
 * Caller must commit the transaction before calling deliverOutboxEmail.
 * Optional dedupeKey makes concurrent/retry enqueues idempotent via upsert (no P2002-in-tx).
 */
export async function enqueueEmail(
  tx: Prisma.TransactionClient,
  input: EnqueueEmailInput,
): Promise<EmailOutbound> {
  const { dedupeKey, data } = buildOutboxRowData(input);

  if (dedupeKey) {
    return tx.emailOutbound.upsert({
      where: { dedupeKey },
      create: data,
      update: {},
    });
  }

  return tx.emailOutbound.create({ data });
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

/**
 * Idempotent enqueue outside an interactive transaction (after the business commit).
 * Concurrent creators racing on the same dedupeKey resolve to the single winning row.
 */
export async function enqueueEmailOnce(
  input: EnqueueEmailInput & { dedupeKey: string },
  db: Prisma.TransactionClient = prisma,
): Promise<{ row: EmailOutbound; created: boolean }> {
  const { dedupeKey, data } = buildOutboxRowData(input);
  if (!dedupeKey) throw new Error('enqueueEmailOnce requires a dedupeKey');
  const existing = await db.emailOutbound.findUnique({ where: { dedupeKey } });
  if (existing) return { row: existing, created: false };
  try {
    // Plain create (not upsert) so only the single winning creator reports created=true.
    const row = await db.emailOutbound.create({ data });
    return { row, created: true };
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const winner = await db.emailOutbound.findUnique({ where: { dedupeKey } });
    if (!winner) throw error;
    return { row: winner, created: false };
  }
}

export type DeliverOutboxResult = {
  status: 'sent' | 'queued' | 'failed' | 'skipped';
  row: EmailOutbound | null;
};

/**
 * CAS-claim + send one outbox row. Never throws for delivery failures —
 * updates ledger state instead.
 */
export async function deliverOutboxEmail(id: string): Promise<DeliverOutboxResult> {
  const row = await prisma.emailOutbound.findUnique({ where: { id } });
  if (!row) return { status: 'skipped', row: null };

  if (row.status === EmailOutboundStatus.SENT) {
    return { status: 'sent', row };
  }

  if (row.status === EmailOutboundStatus.SUPPRESSED) {
    return { status: 'skipped', row };
  }

  if (row.status === EmailOutboundStatus.FAILED && row.attempts >= row.maxAttempts) {
    return { status: 'failed', row };
  }

  const now = new Date();
  const claimed = await prisma.emailOutbound.updateMany({
    where: {
      id: row.id,
      status: { in: [EmailOutboundStatus.QUEUED, EmailOutboundStatus.FAILED] },
      nextAttemptAt: { lte: now },
    },
    data: {
      lastAttemptAt: now,
      // Push nextAttemptAt forward to reduce double-claim races until we finish.
      nextAttemptAt: nextAttemptAt(row.attempts + 1, now),
      status: EmailOutboundStatus.QUEUED,
      // Distinguish claimed/sending from idle QUEUED so Client erasure can FOR UPDATE + block.
      error: EMAIL_OUTBOX_IN_FLIGHT_ERROR,
    },
  });

  if (claimed.count === 0) {
    const fresh = await prisma.emailOutbound.findUnique({ where: { id } });
    if (fresh?.status === EmailOutboundStatus.SENT) {
      return { status: 'sent', row: fresh };
    }
    return { status: 'queued', row: fresh };
  }

  // Re-read after claim: erasure may have deleted the row while we waited on the row lock.
  const claimedRow = await prisma.emailOutbound.findUnique({ where: { id: row.id } });
  if (!claimedRow || claimedRow.error !== EMAIL_OUTBOX_IN_FLIGHT_ERROR) {
    return { status: 'skipped', row: claimedRow };
  }

  const payload = parsePayload(claimedRow.payload);
  if (payload && isReservedRecipient(payload.to)) {
    // Rows enqueued before reserved-domain suppression existed: record, never send, never alert.
    logReservedRecipientSuppressed(`outbox:${claimedRow.purpose}`, payload.to);
    const updated = await prisma.emailOutbound.update({
      where: { id: row.id },
      data: {
        status: EmailOutboundStatus.SUPPRESSED,
        provider: 'suppressed',
        payload: Prisma.DbNull,
        nextAttemptAt: null,
        error: null,
      },
    });
    return { status: 'skipped', row: updated };
  }

  if (!payload) {
    const updated = await prisma.emailOutbound.update({
      where: { id: row.id },
      data: {
        status: EmailOutboundStatus.FAILED,
        attempts: row.attempts + 1,
        nextAttemptAt: null,
        error: 'Missing or invalid outbox payload; cannot replay.',
      },
    });
    await alertEmailFailed(updated, 'Missing or invalid outbox payload; cannot replay.');
    return { status: 'failed', row: updated };
  }

  try {
    const result = await sendRenderedEmail({
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
      replyTo: payload.replyTo,
      devLogLabel: `[DEV EMAIL] Outbox ${claimedRow.purpose}`,
    });

    const sentAt = new Date();
    const updated = await prisma.emailOutbound.update({
      where: { id: row.id },
      data: {
        status: EmailOutboundStatus.SENT,
        provider: isEmailDeliveryConfigured() ? 'resend' : 'dev-log',
        providerMessageId: result.messageId,
        attempts: row.attempts + 1,
        error: null,
        nextAttemptAt: null,
        sentAt,
        payload: Prisma.DbNull,
      },
    });
    return { status: 'sent', row: updated };
  } catch (error) {
    // Resend 4xx validation errors (400/403/422) will fail the same way on every retry.
    // A rejected API key is not about this email: keep retrying until the key is fixed (or the window ends).
    const authFailure = isEmailProviderAuthError(error);
    const permanent = !authFailure && isPermanentEmailDeliveryError(error);
    const message = describeDeliveryError(error);
    const attempts = row.attempts + 1;
    const createdAt = claimedRow.createdAt instanceof Date ? claimedRow.createdAt : now;
    const exhausted = authFailure
      ? now.getTime() - createdAt.getTime() >= AUTH_FAILURE_RETRY_WINDOW_MS
      : permanent || attempts >= row.maxAttempts;

    console.error('[EMAIL] Outbox delivery failed', {
      emailOutboundId: row.id,
      purpose: claimedRow.purpose,
      bookingId: claimedRow.bookingId,
      attempts,
      permanent,
      authFailure,
      error: message,
    });

    const updated = await prisma.emailOutbound.update({
      where: { id: row.id },
      data: {
        status: exhausted ? EmailOutboundStatus.FAILED : EmailOutboundStatus.QUEUED,
        attempts,
        error: message.slice(0, 1000),
        nextAttemptAt: exhausted ? null : nextAttemptAt(attempts, now),
        provider: isEmailDeliveryConfigured() ? 'resend' : 'dev-log',
      },
    });

    if (exhausted) {
      await alertEmailFailed(updated, message);
      return { status: 'failed', row: updated };
    }

    if (authFailure && attempts === row.maxAttempts) {
      // Alert once per row, at the point it would previously have been dropped.
      await alertEmailFailed(
        updated,
        `${message} (RESEND_API_KEY rejected; email stays queued and retries hourly until the key is fixed)`,
      );
    }

    return { status: 'queued', row: updated };
  }
}

/**
 * Best-effort immediate delivery after commit. Never throws.
 */
export async function tryDeliverOutboxEmail(id: string | null | undefined): Promise<void> {
  if (!id) return;
  try {
    await deliverOutboxEmail(id);
  } catch (error) {
    console.warn('[EMAIL] Outbox best-effort deliver threw', {
      emailOutboundId: id,
      error: error instanceof Error ? error.message : error,
    });
  }
}

export type ProcessEmailOutboxResult = {
  scanned: number;
  sent: number;
  queued: number;
  failed: number;
  skipped: number;
};

/**
 * Before rejected API keys stayed retryable, such rows went terminal FAILED after maxAttempts and
 * were never picked up again. Put recent ones back in the queue so they go out once the key works.
 * New auth failures never reach FAILED inside the window, so this does not loop.
 */
async function requeueRowsDroppedByApiKeyFailure(now: Date): Promise<void> {
  try {
    const result = await prisma.emailOutbound.updateMany({
      where: {
        status: EmailOutboundStatus.FAILED,
        nextAttemptAt: null,
        payload: { not: Prisma.DbNull },
        createdAt: { gte: new Date(now.getTime() - AUTH_FAILURE_RETRY_WINDOW_MS) },
        OR: [{ error: { contains: 'API key' } }, { error: { contains: 'RESEND_API_KEY' } }],
      },
      data: { status: EmailOutboundStatus.QUEUED, nextAttemptAt: now },
    });
    if (result?.count) {
      console.info('[EMAIL] Requeued outbox rows dropped by an API key failure', { count: result.count });
    }
  } catch (error) {
    console.error('[EMAIL] Requeue of API-key-failed outbox rows failed', {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

/** Cron drain: process due QUEUED/FAILED rows with nextAttemptAt <= now. */
export async function processDueEmailOutbox(
  now: Date = new Date(),
  options?: { limit?: number },
): Promise<ProcessEmailOutboxResult> {
  const limit = Math.max(1, Math.min(options?.limit ?? 25, 100));
  await requeueRowsDroppedByApiKeyFailure(now);
  const due = await prisma.emailOutbound.findMany({
    where: {
      status: { in: [EmailOutboundStatus.QUEUED, EmailOutboundStatus.FAILED] },
      nextAttemptAt: { lte: now },
      // Only rows with a replayable payload (reminder log rows without nextAttemptAt are skipped).
      payload: { not: Prisma.DbNull },
    },
    orderBy: { nextAttemptAt: 'asc' },
    take: limit,
    select: { id: true },
  });

  const summary: ProcessEmailOutboxResult = {
    scanned: due.length,
    sent: 0,
    queued: 0,
    failed: 0,
    skipped: 0,
  };

  for (const item of due) {
    // One unreadable/erroring row must not block the rest of the drain.
    let result: DeliverOutboxResult;
    try {
      result = await deliverOutboxEmail(item.id);
    } catch (error) {
      console.error('[EMAIL] Outbox drain row threw', {
        emailOutboundId: item.id,
        error: error instanceof Error ? error.message : String(error),
      });
      summary.skipped += 1;
      continue;
    }
    if (result.status === 'sent') summary.sent += 1;
    else if (result.status === 'queued') summary.queued += 1;
    else if (result.status === 'failed') summary.failed += 1;
    else summary.skipped += 1;
  }

  return summary;
}

/** Operator / ops: reset a terminal FAILED row and attempt immediately. */
export async function retryOutboxEmailForOperator(id: string): Promise<DeliverOutboxResult> {
  const row = await prisma.emailOutbound.findUnique({ where: { id } });
  if (!row) return { status: 'skipped', row: null };
  if (row.status === EmailOutboundStatus.SENT) return { status: 'sent', row };
  if (row.status === EmailOutboundStatus.SUPPRESSED) return { status: 'skipped', row };
  if (!parsePayload(row.payload)) {
    return { status: 'failed', row };
  }

  await prisma.emailOutbound.update({
    where: { id: row.id },
    data: {
      status: EmailOutboundStatus.QUEUED,
      attempts: 0,
      nextAttemptAt: new Date(),
      error: null,
      // A retried row that gets stuck again should alert again.
      stuckAlertedAt: null,
    },
  });

  return deliverOutboxEmail(id);
}
