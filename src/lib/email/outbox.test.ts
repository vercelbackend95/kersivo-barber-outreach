import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EmailOutboundPurpose, EmailOutboundStatus, Prisma } from '@prisma/client';

const createOutbound = vi.fn();
const findUniqueOutbound = vi.fn();
const findManyOutbound = vi.fn();
const updateOutbound = vi.fn();
const updateManyOutbound = vi.fn();
const sendRenderedEmail = vi.fn();
const captureOpsException = vi.fn();
const isEmailDeliveryConfigured = vi.fn(() => true);

vi.mock('../db/client', () => ({
  prisma: {
    emailOutbound: {
      create: (...args: unknown[]) => createOutbound(...args),
      findUnique: (...args: unknown[]) => findUniqueOutbound(...args),
      findMany: (...args: unknown[]) => findManyOutbound(...args),
      update: (...args: unknown[]) => updateOutbound(...args),
      updateMany: (...args: unknown[]) => updateManyOutbound(...args),
    },
  },
}));

vi.mock('./sender', async () => {
  const actual = await vi.importActual<typeof import('./sender')>('./sender');
  return {
    EmailDeliveryError: actual.EmailDeliveryError,
    isPermanentEmailDeliveryError: actual.isPermanentEmailDeliveryError,
    isEmailProviderAuthError: actual.isEmailProviderAuthError,
    sendRenderedEmail: (...args: unknown[]) => sendRenderedEmail(...args),
    isEmailDeliveryConfigured: () => isEmailDeliveryConfigured(),
  };
});

vi.mock('../ops/sentry', () => ({
  captureOpsException: (...args: unknown[]) => captureOpsException(...args),
}));

import { EmailDeliveryError } from './sender';
import {
  deliverOutboxEmail,
  enqueueEmail,
  enqueueEmailOnce,
  EMAIL_OUTBOX_IN_FLIGHT_ERROR,
  processDueEmailOutbox,
  retryOutboxEmailForOperator,
  tryDeliverOutboxEmail,
} from './outbox';

function queuedRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'out_1',
    shopId: 'shop_1',
    bookingId: 'book_1',
    toEmail: 'client@barber-client.co.uk',
    subject: 'Your booking is confirmed',
    purpose: EmailOutboundPurpose.BOOKING_CONFIRMATION,
    provider: 'resend',
    providerMessageId: null,
    status: EmailOutboundStatus.QUEUED,
    error: null,
    payload: {
      to: 'client@barber-client.co.uk',
      subject: 'Your booking is confirmed',
      html: '<p>confirmed</p><a href="https://kersivo.co.uk/book/cancel?token=secret">cancel</a>',
    },
    attempts: 0,
    maxAttempts: 6,
    nextAttemptAt: new Date(0),
    lastAttemptAt: null,
    sentAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('enqueueEmail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates a QUEUED row with payload and nextAttemptAt inside the tx client', async () => {
    const created = queuedRow();
    createOutbound.mockResolvedValue(created);
    const tx = {
      emailOutbound: { create: (...args: unknown[]) => createOutbound(...args) },
    };

    const row = await enqueueEmail(tx as never, {
      shopId: 'shop_1',
      bookingId: 'book_1',
      purpose: EmailOutboundPurpose.BOOKING_CONFIRMATION,
      to: 'Client@Barber-Client.co.uk',
      subject: 'Your booking is confirmed',
      html: '<p>ok</p>',
    });

    expect(row.id).toBe('out_1');
    expect(createOutbound).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          shopId: 'shop_1',
          bookingId: 'book_1',
          toEmail: 'client@barber-client.co.uk',
          status: EmailOutboundStatus.QUEUED,
          attempts: 0,
          payload: expect.objectContaining({
            to: 'client@barber-client.co.uk',
            subject: 'Your booking is confirmed',
            html: '<p>ok</p>',
          }),
          nextAttemptAt: expect.any(Date),
        }),
      }),
    );
  });

  it('upserts by dedupeKey and returns the same row on repeat', async () => {
    const existing = queuedRow({
      id: 'out_existing',
      dedupeKey: 'client-onboarding:internal:onb_1:2026-08-07T12:00:00.000Z',
    });
    const upsertOutbound = vi.fn(async () => existing);
    const tx = {
      emailOutbound: {
        upsert: (...args: unknown[]) =>
          (upsertOutbound as (...a: unknown[]) => unknown)(...args),
        create: (...args: unknown[]) => createOutbound(...args),
      },
    };

    const first = await enqueueEmail(tx as never, {
      shopId: 'shop_1',
      purpose: EmailOutboundPurpose.CLIENT_ONBOARDING_INTERNAL,
      to: 'ops@kersivo.co.uk',
      subject: 'Onboarding',
      html: '<p>x</p>',
      dedupeKey: 'client-onboarding:internal:onb_1:2026-08-07T12:00:00.000Z',
    });
    const second = await enqueueEmail(tx as never, {
      shopId: 'shop_1',
      purpose: EmailOutboundPurpose.CLIENT_ONBOARDING_INTERNAL,
      to: 'ops@kersivo.co.uk',
      subject: 'Onboarding',
      html: '<p>x</p>',
      dedupeKey: 'client-onboarding:internal:onb_1:2026-08-07T12:00:00.000Z',
    });

    expect(first.id).toBe('out_existing');
    expect(second.id).toBe('out_existing');
    expect(upsertOutbound).toHaveBeenCalledTimes(2);
    expect(createOutbound).not.toHaveBeenCalled();
    expect(upsertOutbound).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { dedupeKey: 'client-onboarding:internal:onb_1:2026-08-07T12:00:00.000Z' },
        update: {},
      }),
    );
  });

  it('creates a new row for a different submission dedupeKey', async () => {
    const upsertOutbound = vi
      .fn()
      .mockResolvedValueOnce(queuedRow({ id: 'out_a', dedupeKey: 'k:a' }))
      .mockResolvedValueOnce(queuedRow({ id: 'out_b', dedupeKey: 'k:b' }));
    const tx = {
      emailOutbound: {
        upsert: (...args: unknown[]) =>
          (upsertOutbound as (...a: unknown[]) => unknown)(...args),
      },
    };

    const a = await enqueueEmail(tx as never, {
      shopId: 'shop_1',
      purpose: EmailOutboundPurpose.CLIENT_ONBOARDING_INTERNAL,
      to: 'ops@kersivo.co.uk',
      subject: 'One',
      html: '<p>1</p>',
      dedupeKey: 'client-onboarding:internal:onb_1:t1',
    });
    const b = await enqueueEmail(tx as never, {
      shopId: 'shop_1',
      purpose: EmailOutboundPurpose.CLIENT_ONBOARDING_INTERNAL,
      to: 'ops@kersivo.co.uk',
      subject: 'Two',
      html: '<p>2</p>',
      dedupeKey: 'client-onboarding:internal:onb_1:t2',
    });

    expect(a.id).not.toBe(b.id);
    expect(upsertOutbound).toHaveBeenCalledTimes(2);
  });
});

describe('enqueueEmail — internal notifications', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('accepts a null shopId for notifications not tied to a shop', async () => {
    createOutbound.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({ id: 'out_n', ...data }));
    const tx = { emailOutbound: { create: (...args: unknown[]) => createOutbound(...args) } };

    await enqueueEmail(tx as never, {
      shopId: null,
      purpose: EmailOutboundPurpose.USER_REGISTRATION_INTERNAL,
      to: 'hello@kersivo.co.uk',
      subject: 'New KERSIVO registration — a@b.com',
      html: '<p>x</p>',
    });

    expect(createOutbound).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ shopId: null, status: EmailOutboundStatus.QUEUED }) }),
    );
  });

  it('suppressed rows carry no payload, no nextAttemptAt and are never SENT', async () => {
    createOutbound.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({ id: 'out_s', ...data }));
    const tx = { emailOutbound: { create: (...args: unknown[]) => createOutbound(...args) } };

    await enqueueEmail(tx as never, {
      shopId: null,
      purpose: EmailOutboundPurpose.USER_REGISTRATION_INTERNAL,
      to: 'hello@kersivo.co.uk',
      subject: 's',
      html: '<p>x</p>',
      suppressed: true,
    });

    expect(createOutbound).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: EmailOutboundStatus.SUPPRESSED,
          payload: Prisma.DbNull,
          nextAttemptAt: null,
          provider: 'suppressed',
        }),
      }),
    );
  });
});

describe('enqueueEmail — reserved recipient domains', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    'local-domain-search@example.com',
    'QA@Example.org',
    'a@example.net',
    'owner@shop.test',
    'x@nowhere.invalid',
    'y@demo.example',
    'z@app.localhost',
  ])('records %s as SUPPRESSED with no payload', async (to) => {
    createOutbound.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({ id: 'out_r', ...data }));
    const tx = { emailOutbound: { create: (...args: unknown[]) => createOutbound(...args) } };

    await enqueueEmail(tx as never, {
      shopId: null,
      purpose: EmailOutboundPurpose.FREE_PREVIEW_FOLLOWUP,
      to,
      subject: 's',
      html: '<p>x</p>',
    });

    expect(createOutbound).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: EmailOutboundStatus.SUPPRESSED,
          payload: Prisma.DbNull,
          nextAttemptAt: null,
        }),
      }),
    );
  });

  it('does not suppress real domains that merely contain a reserved label', async () => {
    createOutbound.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({ id: 'out_q', ...data }));
    const tx = { emailOutbound: { create: (...args: unknown[]) => createOutbound(...args) } };

    await enqueueEmail(tx as never, {
      shopId: null,
      purpose: EmailOutboundPurpose.FREE_PREVIEW_FOLLOWUP,
      to: 'owner@example.com.barbers.co.uk',
      subject: 's',
      html: '<p>x</p>',
    });

    expect(createOutbound).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: EmailOutboundStatus.QUEUED }) }),
    );
  });
});

describe('enqueueEmailOnce', () => {
  const input = {
    shopId: 'shop_1',
    purpose: EmailOutboundPurpose.STARTER_ACTIVATION_INTERNAL,
    to: 'hello@kersivo.co.uk',
    subject: 'New KERSIVO Starter activation — Fade Lab',
    html: '<p>x</p>',
    dedupeKey: 'internal:starter-activation:shop_1',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns the existing row without creating', async () => {
    const existing = queuedRow({ id: 'out_existing' });
    const db = {
      emailOutbound: {
        findUnique: vi.fn(async () => existing),
        create: vi.fn(),
      },
    };
    const result = await enqueueEmailOnce(input, db as never);
    expect(result).toEqual({ row: existing, created: false });
    expect(db.emailOutbound.create).not.toHaveBeenCalled();
  });

  it('a concurrent loser (P2002) resolves to the winning row', async () => {
    const winner = queuedRow({ id: 'out_winner' });
    const db = {
      emailOutbound: {
        findUnique: vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(winner),
        create: vi.fn(async () => {
          throw new Prisma.PrismaClientKnownRequestError('Unique', { code: 'P2002', clientVersion: '5.22.0' });
        }),
      },
    };
    const result = await enqueueEmailOnce(input, db as never);
    expect(result).toEqual({ row: winner, created: false });
  });

  it('non-unique errors propagate to the caller', async () => {
    const db = {
      emailOutbound: {
        findUnique: vi.fn(async () => null),
        create: vi.fn(async () => {
          throw new Error('invalid input value for enum');
        }),
      },
    };
    await expect(enqueueEmailOnce(input, db as never)).rejects.toThrow('invalid input value for enum');
  });
});

describe('deliverOutboxEmail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isEmailDeliveryConfigured.mockReturnValue(true);
  });

  it('operator retry never revives a SUPPRESSED row', async () => {
    findUniqueOutbound.mockResolvedValue(
      queuedRow({ status: EmailOutboundStatus.SUPPRESSED, payload: null, nextAttemptAt: null }),
    );
    const result = await retryOutboxEmailForOperator('out_1');
    expect(result.status).toBe('skipped');
    expect(updateOutbound).not.toHaveBeenCalled();
    expect(sendRenderedEmail).not.toHaveBeenCalled();
  });

  it('never sends a SUPPRESSED row', async () => {
    findUniqueOutbound.mockResolvedValueOnce(
      queuedRow({ status: EmailOutboundStatus.SUPPRESSED, payload: null, nextAttemptAt: null }),
    );
    const result = await deliverOutboxEmail('out_1');
    expect(result.status).toBe('skipped');
    expect(updateManyOutbound).not.toHaveBeenCalled();
    expect(sendRenderedEmail).not.toHaveBeenCalled();
  });

  it('alerts without a shop tag when a shopless row exhausts its attempts', async () => {
    const row = queuedRow({ shopId: null, bookingId: null, attempts: 5, purpose: EmailOutboundPurpose.USER_REGISTRATION_INTERNAL });
    findUniqueOutbound
      .mockResolvedValueOnce(row)
      .mockResolvedValueOnce({ ...row, error: EMAIL_OUTBOX_IN_FLIGHT_ERROR });
    updateManyOutbound.mockResolvedValue({ count: 1 });
    sendRenderedEmail.mockRejectedValue(new Error('timeout'));
    updateOutbound.mockResolvedValue({ ...row, status: EmailOutboundStatus.FAILED, attempts: 6 });

    const result = await deliverOutboxEmail('out_1');

    expect(result.status).toBe('failed');
    expect(captureOpsException).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({ shopId: undefined }),
    );
  });

  it('marks SENT and clears payload on successful Resend send', async () => {
    const row = queuedRow();
    const claimed = queuedRow({ error: EMAIL_OUTBOX_IN_FLIGHT_ERROR });
    findUniqueOutbound.mockResolvedValueOnce(row).mockResolvedValueOnce(claimed);
    updateManyOutbound.mockResolvedValue({ count: 1 });
    sendRenderedEmail.mockResolvedValue({ messageId: 'msg_1' });
    updateOutbound.mockResolvedValue({
      ...row,
      status: EmailOutboundStatus.SENT,
      providerMessageId: 'msg_1',
      attempts: 1,
      payload: null,
      sentAt: new Date(),
      nextAttemptAt: null,
      error: null,
    });

    const result = await deliverOutboxEmail('out_1');

    expect(result.status).toBe('sent');
    expect(updateManyOutbound).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          error: EMAIL_OUTBOX_IN_FLIGHT_ERROR,
          status: EmailOutboundStatus.QUEUED,
        }),
      }),
    );
    expect(sendRenderedEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'client@barber-client.co.uk',
        subject: 'Your booking is confirmed',
        html: expect.stringContaining('token=secret'),
      }),
    );
    expect(updateOutbound).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'out_1' },
        data: expect.objectContaining({
          status: EmailOutboundStatus.SENT,
          providerMessageId: 'msg_1',
          payload: Prisma.DbNull,
          nextAttemptAt: null,
          error: null,
        }),
      }),
    );
  });

  it('keeps QUEUED with backoff when Resend throws', async () => {
    const row = queuedRow();
    const claimed = queuedRow({ error: EMAIL_OUTBOX_IN_FLIGHT_ERROR });
    findUniqueOutbound.mockResolvedValueOnce(row).mockResolvedValueOnce(claimed);
    updateManyOutbound.mockResolvedValue({ count: 1 });
    sendRenderedEmail.mockRejectedValue(new Error('Resend returned an error response.'));
    updateOutbound.mockResolvedValue({
      ...row,
      status: EmailOutboundStatus.QUEUED,
      attempts: 1,
      error: 'Resend returned an error response.',
    });

    const result = await deliverOutboxEmail('out_1');

    expect(result.status).toBe('queued');
    expect(captureOpsException).not.toHaveBeenCalled();
    expect(updateOutbound).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: EmailOutboundStatus.QUEUED,
          attempts: 1,
          nextAttemptAt: expect.any(Date),
          error: 'Resend returned an error response.',
        }),
      }),
    );
  });

  it('marks FAILED and alerts when attempts are exhausted', async () => {
    const row = queuedRow({ attempts: 5, maxAttempts: 6 });
    const claimed = queuedRow({ attempts: 5, maxAttempts: 6, error: EMAIL_OUTBOX_IN_FLIGHT_ERROR });
    findUniqueOutbound.mockResolvedValueOnce(row).mockResolvedValueOnce(claimed);
    updateManyOutbound.mockResolvedValue({ count: 1 });
    sendRenderedEmail.mockRejectedValue(new Error('timeout'));
    updateOutbound.mockResolvedValue({
      ...row,
      status: EmailOutboundStatus.FAILED,
      attempts: 6,
      nextAttemptAt: null,
      error: 'timeout',
    });

    const result = await deliverOutboxEmail('out_1');

    expect(result.status).toBe('failed');
    expect(captureOpsException).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({
        opsAlert: true,
        route: 'email.outbox.deliverOutboxEmail',
        shopId: 'shop_1',
        tags: expect.objectContaining({
          emailOutboundId: 'out_1',
          purpose: EmailOutboundPurpose.BOOKING_CONFIRMATION,
        }),
      }),
    );
    expect(updateOutbound).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: EmailOutboundStatus.FAILED,
          attempts: 6,
          nextAttemptAt: null,
        }),
      }),
    );
  });

  it('marks a Resend 422 validation error FAILED after one attempt and alerts once', async () => {
    const row = queuedRow();
    const claimed = queuedRow({ error: EMAIL_OUTBOX_IN_FLIGHT_ERROR });
    findUniqueOutbound.mockResolvedValueOnce(row).mockResolvedValueOnce(claimed);
    updateManyOutbound.mockResolvedValue({ count: 1 });
    sendRenderedEmail.mockRejectedValue(
      new EmailDeliveryError('Resend returned an error response.', {
        statusCode: 422,
        name: 'validation_error',
        message: 'Invalid `to` field.',
      }),
    );
    updateOutbound.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({ ...row, ...data }));

    const result = await deliverOutboxEmail('out_1');

    expect(result.status).toBe('failed');
    expect(updateOutbound).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: EmailOutboundStatus.FAILED,
          attempts: 1,
          nextAttemptAt: null,
          error: expect.stringContaining('Invalid `to` field.'),
        }),
      }),
    );
    expect(captureOpsException).toHaveBeenCalledTimes(1);
  });

  it.each([400, 403])('treats Resend %i as permanent', async (statusCode) => {
    const row = queuedRow();
    findUniqueOutbound
      .mockResolvedValueOnce(row)
      .mockResolvedValueOnce(queuedRow({ error: EMAIL_OUTBOX_IN_FLIGHT_ERROR }));
    updateManyOutbound.mockResolvedValue({ count: 1 });
    sendRenderedEmail.mockRejectedValue(
      new EmailDeliveryError('Resend returned an error response.', { statusCode, message: 'nope' }),
    );
    updateOutbound.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({ ...row, ...data }));

    const result = await deliverOutboxEmail('out_1');

    expect(result.status).toBe('failed');
    expect(updateOutbound).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: EmailOutboundStatus.FAILED, attempts: 1 }) }),
    );
  });

  it.each([429, 500, 503])('keeps Resend %i retryable (QUEUED with backoff, no alert)', async (statusCode) => {
    const row = queuedRow();
    findUniqueOutbound
      .mockResolvedValueOnce(row)
      .mockResolvedValueOnce(queuedRow({ error: EMAIL_OUTBOX_IN_FLIGHT_ERROR }));
    updateManyOutbound.mockResolvedValue({ count: 1 });
    sendRenderedEmail.mockRejectedValue(
      new EmailDeliveryError('Resend returned an error response.', { statusCode, message: 'try later' }),
    );
    updateOutbound.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({ ...row, ...data }));

    const result = await deliverOutboxEmail('out_1');

    expect(result.status).toBe('queued');
    expect(captureOpsException).not.toHaveBeenCalled();
    expect(updateOutbound).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: EmailOutboundStatus.QUEUED,
          attempts: 1,
          nextAttemptAt: expect.any(Date),
        }),
      }),
    );
  });

  describe('rejected Resend API key', () => {
    const invalidKey = () =>
      new EmailDeliveryError('Resend returned an error response.', {
        statusCode: 401,
        name: 'validation_error',
        message: 'API key is invalid',
      });

    function arrange(overrides: Record<string, unknown> = {}) {
      const row = queuedRow(overrides);
      findUniqueOutbound
        .mockResolvedValueOnce(row)
        .mockResolvedValueOnce(queuedRow({ ...overrides, error: EMAIL_OUTBOX_IN_FLIGHT_ERROR }));
      updateManyOutbound.mockResolvedValue({ count: 1 });
      updateOutbound.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({ ...row, ...data }));
      return row;
    }

    it('keeps the row QUEUED with backoff and does not alert on early attempts', async () => {
      arrange();
      sendRenderedEmail.mockRejectedValue(invalidKey());

      const result = await deliverOutboxEmail('out_1');

      expect(result.status).toBe('queued');
      expect(captureOpsException).not.toHaveBeenCalled();
      expect(updateOutbound).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: EmailOutboundStatus.QUEUED,
            attempts: 1,
            nextAttemptAt: expect.any(Date),
            error: expect.stringContaining('API key is invalid'),
          }),
        }),
      );
    });

    it('stays QUEUED past maxAttempts and alerts once when it reaches maxAttempts', async () => {
      arrange({ attempts: 5, maxAttempts: 6 });
      sendRenderedEmail.mockRejectedValue(invalidKey());

      const result = await deliverOutboxEmail('out_1');

      expect(result.status).toBe('queued');
      expect(captureOpsException).toHaveBeenCalledTimes(1);
      expect(captureOpsException.mock.calls[0][0].message).toContain('RESEND_API_KEY rejected');
      expect(updateOutbound).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: EmailOutboundStatus.QUEUED, attempts: 6 }),
        }),
      );
    });

    it('does not alert again on later hourly retries', async () => {
      arrange({ attempts: 9, maxAttempts: 6 });
      sendRenderedEmail.mockRejectedValue(invalidKey());

      const result = await deliverOutboxEmail('out_1');

      expect(result.status).toBe('queued');
      expect(captureOpsException).not.toHaveBeenCalled();
    });

    it('marks FAILED once the row is older than the retry window', async () => {
      arrange({ attempts: 40, createdAt: new Date(Date.now() - 73 * 60 * 60 * 1000) });
      sendRenderedEmail.mockRejectedValue(invalidKey());

      const result = await deliverOutboxEmail('out_1');

      expect(result.status).toBe('failed');
      expect(captureOpsException).toHaveBeenCalledTimes(1);
      expect(updateOutbound).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: EmailOutboundStatus.FAILED, nextAttemptAt: null }),
        }),
      );
    });

    it('treats a 403 "API key is invalid" as retryable, not permanent', async () => {
      arrange();
      sendRenderedEmail.mockRejectedValue(
        new EmailDeliveryError('Resend returned an error response.', {
          statusCode: 403,
          name: 'validation_error',
          message: 'API key is invalid',
        }),
      );

      const result = await deliverOutboxEmail('out_1');

      expect(result.status).toBe('queued');
      expect(captureOpsException).not.toHaveBeenCalled();
    });
  });

  it('suppresses a legacy queued row to example.com without calling Resend or alerting', async () => {
    const legacy = {
      payload: { to: 'local-domain-search@example.com', subject: 's', html: '<p>x</p>' },
      toEmail: 'local-domain-search@example.com',
      purpose: EmailOutboundPurpose.FREE_PREVIEW_FOLLOWUP,
    };
    findUniqueOutbound
      .mockResolvedValueOnce(queuedRow(legacy))
      .mockResolvedValueOnce(queuedRow({ ...legacy, error: EMAIL_OUTBOX_IN_FLIGHT_ERROR }));
    updateManyOutbound.mockResolvedValue({ count: 1 });
    updateOutbound.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      ...queuedRow(legacy),
      ...data,
    }));

    const result = await deliverOutboxEmail('out_1');

    expect(result.status).toBe('skipped');
    expect(sendRenderedEmail).not.toHaveBeenCalled();
    expect(captureOpsException).not.toHaveBeenCalled();
    expect(updateOutbound).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: EmailOutboundStatus.SUPPRESSED,
          payload: Prisma.DbNull,
          nextAttemptAt: null,
        }),
      }),
    );
  });

  it('operator retry clears stuckAlertedAt so a re-stuck row alerts again', async () => {
    const failed = queuedRow({ status: EmailOutboundStatus.FAILED, attempts: 6, stuckAlertedAt: new Date() });
    findUniqueOutbound.mockResolvedValueOnce(failed).mockResolvedValueOnce(null);
    updateOutbound.mockResolvedValue({ ...failed, status: EmailOutboundStatus.QUEUED });

    await retryOutboxEmailForOperator('out_1');

    expect(updateOutbound).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ stuckAlertedAt: null, attempts: 0 }) }),
    );
  });

  it('skips double-claim when another worker already claimed the row — NO PROVIDER CALL', async () => {
    const row = queuedRow();
    findUniqueOutbound
      .mockResolvedValueOnce(row)
      .mockResolvedValueOnce({ ...row, status: EmailOutboundStatus.QUEUED, attempts: 1 });
    updateManyOutbound.mockResolvedValue({ count: 0 });

    const result = await deliverOutboxEmail('out_1');

    expect(result.status).toBe('queued');
    expect(sendRenderedEmail).not.toHaveBeenCalled();
  });

  it('does not send when claimed row disappears before provider call', async () => {
    const row = queuedRow();
    findUniqueOutbound.mockResolvedValueOnce(row).mockResolvedValueOnce(null);
    updateManyOutbound.mockResolvedValue({ count: 1 });

    const result = await deliverOutboxEmail('out_1');

    expect(result.status).toBe('skipped');
    expect(sendRenderedEmail).not.toHaveBeenCalled();
  });

  it('tryDeliverOutboxEmail never throws when deliver fails hard', async () => {
    findUniqueOutbound.mockRejectedValue(new Error('db down'));
    await expect(tryDeliverOutboxEmail('out_1')).resolves.toBeUndefined();
  });
});

describe('processDueEmailOutbox', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('drains due rows and aggregates statuses', async () => {
    findManyOutbound.mockResolvedValue([{ id: 'out_1' }, { id: 'out_2' }]);

    const sentRow = queuedRow({ id: 'out_1' });
    const failRow = queuedRow({ id: 'out_2', attempts: 5 });

    findUniqueOutbound.mockImplementation(async ({ where }: { where: { id: string } }) => {
      if (where.id === 'out_1') {
        return { ...sentRow, error: EMAIL_OUTBOX_IN_FLIGHT_ERROR };
      }
      return { ...failRow, error: EMAIL_OUTBOX_IN_FLIGHT_ERROR };
    });
    updateManyOutbound.mockResolvedValue({ count: 1 });
    sendRenderedEmail
      .mockResolvedValueOnce({ messageId: 'm1' })
      .mockRejectedValueOnce(new Error('boom'));
    updateOutbound
      .mockResolvedValueOnce({
        ...sentRow,
        status: EmailOutboundStatus.SENT,
        attempts: 1,
        payload: null,
      })
      .mockResolvedValueOnce({
        ...failRow,
        status: EmailOutboundStatus.FAILED,
        attempts: 6,
        nextAttemptAt: null,
      });

    const summary = await processDueEmailOutbox(new Date());

    expect(summary).toEqual({
      scanned: 2,
      sent: 1,
      queued: 0,
      failed: 1,
      skipped: 0,
    });
    expect(findManyOutbound).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: { in: [EmailOutboundStatus.QUEUED, EmailOutboundStatus.FAILED] },
          payload: { not: Prisma.DbNull },
        }),
        take: 25,
      }),
    );
  });

  it('requeues recent rows that went FAILED because Resend rejected the API key', async () => {
    findManyOutbound.mockResolvedValue([]);
    updateManyOutbound.mockResolvedValue({ count: 4 });
    const now = new Date('2026-12-13T02:00:00Z');

    await processDueEmailOutbox(now);

    expect(updateManyOutbound).toHaveBeenCalledWith({
      where: expect.objectContaining({
        status: EmailOutboundStatus.FAILED,
        nextAttemptAt: null,
        payload: { not: Prisma.DbNull },
        createdAt: { gte: new Date('2026-12-10T02:00:00Z') },
        OR: [{ error: { contains: 'API key' } }, { error: { contains: 'RESEND_API_KEY' } }],
      }),
      data: { status: EmailOutboundStatus.QUEUED, nextAttemptAt: now },
    });
  });

  it('a failing requeue never blocks the drain', async () => {
    updateManyOutbound.mockRejectedValueOnce(new Error('db down'));
    findManyOutbound.mockResolvedValue([]);

    const summary = await processDueEmailOutbox(new Date());

    expect(summary.scanned).toBe(0);
  });

  it('one row that throws does not block the rest of the drain', async () => {
    findManyOutbound.mockResolvedValue([{ id: 'bad' }, { id: 'out_ok' }]);
    const okRow = queuedRow({ id: 'out_ok' });
    findUniqueOutbound.mockImplementation(async ({ where }: { where: { id: string } }) => {
      if (where.id === 'bad') throw new Error('Value not found in enum');
      return { ...okRow, error: EMAIL_OUTBOX_IN_FLIGHT_ERROR };
    });
    updateManyOutbound.mockResolvedValue({ count: 1 });
    sendRenderedEmail.mockResolvedValue({ messageId: 'm_ok' });
    updateOutbound.mockResolvedValue({ ...okRow, status: EmailOutboundStatus.SENT });

    const summary = await processDueEmailOutbox(new Date());

    expect(summary).toEqual({ scanned: 2, sent: 1, queued: 0, failed: 0, skipped: 1 });
  });
});
