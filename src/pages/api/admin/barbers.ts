export const prerender = false;

import type { APIRoute } from 'astro';
import { z } from 'zod';
import { requireAdminContext, requireAdminPermission } from '../../../lib/admin/auth';
import { requireAnyPermission } from '../../../lib/admin/rbac/can';
import { ensureBarberHasAvailabilityRules } from '../../../lib/admin/defaultAvailability';
import { getTodayInLondon, getTodayScheduleForBarber, getTodayShiftWindowForBarber, getWeekShiftWindowsForBarber, isHolidayBlockTitle, withHolidayTodayLabel } from '../../../lib/admin/todayWorkingHours';
import { prisma } from '../../../lib/db/client';
import { getTimeBlockDelegate } from '../../../lib/db/timeBlocks';
import { storeAdminAvatar } from '../../../lib/storage/storeAdminAvatar';
import {
  assertUserSuppliedPublicMediaUrlAllowed,
  compensateFreshPublicBlobUpload,
  isUserSuppliedPublicMediaUrlRejectedError,
} from '@/lib/storage/publicBlobSafety';
import {
  assertShopAllowsPublicMediaMutation,
  isShopMediaMutationBlockedError,
  lockShopForPublicMediaAssociation,
} from '@/lib/storage/shopPublicMediaGate';
import { toUtcFromLondon, addMinutes } from '../../../lib/booking/time';
import {
  checkFreeBookableBarberActivation,
  freeBookableBarberLimitResponse,
  isFreeBookableBarberLimitError,
  lockShopForBookableBarberChange,
} from '../../../lib/shop/freeBookableBarbers';
import { formatInTimeZone } from 'date-fns-tz';
import { teamMemberPublicFieldsSchema } from '@/lib/shopData/schema';
import type { Prisma } from '@prisma/client';

const jsonSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, 'Name is required.').optional(),
  email: z.string().email().optional().or(z.literal('')),
  avatarUrl: z.string().trim().url().optional().or(z.literal('')),
  active: z.boolean().optional(),
  isActive: z.boolean().optional(),
  serviceIds: z.array(z.string()).optional()
}).merge(teamMemberPublicFieldsSchema);

/** Multipart forms send title/bio/showOnWebsite only when the screen has those fields. */
function publicFieldsFromForm(form: FormData) {
  const raw: Record<string, unknown> = {};
  if (form.has('title')) raw.title = String(form.get('title') ?? '');
  if (form.has('bio')) raw.bio = String(form.get('bio') ?? '');
  if (form.has('showOnWebsite')) raw.showOnWebsite = String(form.get('showOnWebsite')).toLowerCase() !== 'false';
  return teamMemberPublicFieldsSchema.safeParse(raw);
}

function definedPublicFields(fields: { title?: string | null; bio?: string | null; showOnWebsite?: boolean }) {
  return {
    ...(fields.title !== undefined ? { title: fields.title } : {}),
    ...(fields.bio !== undefined ? { bio: fields.bio } : {}),
    ...(fields.showOnWebsite !== undefined ? { showOnWebsite: fields.showOnWebsite } : {}),
  };
}

function parseServiceIds(rawValue: FormDataEntryValue | null): string[] {
  if (!rawValue) return [];
  const rawText = String(rawValue).trim();
  if (!rawText) return [];

  try {
    const parsed = JSON.parse(rawText);
    if (Array.isArray(parsed)) {
      return parsed.map((value) => String(value).trim()).filter(Boolean);
    }
  } catch {
    return rawText.split(',').map((value) => value.trim()).filter(Boolean);
  }

  return [];
}

async function ensureSelectedServices(tx: Prisma.TransactionClient, selectedServiceIds: string[], shopId: string) {
  if (selectedServiceIds.length === 0) return [];

  const uniqueRequestedIds = Array.from(new Set(selectedServiceIds));
  const existingServices = await tx.service.findMany({
    where: { id: { in: uniqueRequestedIds }, shopId },
    select: { id: true }
  });
  const existingIds = new Set(existingServices.map((service) => service.id));
  return uniqueRequestedIds.filter((serviceId) => existingIds.has(serviceId));
}

export const GET: APIRoute = async (ctx) => {
  const access = await requireAdminContext(ctx);
  if (access instanceof Response) return access;
  const denied = requireAnyPermission(access, ['catalog.manage', 'team.read']);
  if (denied) return denied;
  const shopId = access.shopId;

  type BarberListItem = {
    id: string;
    name: string;
    email: string | null;
    avatarUrl: string | null;
    active: boolean;
    sortOrder: number;
    createdAt: Date;
    /** Public website fields (site data contract); read by the hub setup flow. */
    title: string | null;
    showOnWebsite: boolean;
  };

  let barbers: BarberListItem[];




  try {
    barbers = await prisma.barber.findMany({
      where: { shopId },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }, { createdAt: 'asc' }],
      select: { id: true, name: true, email: true, avatarUrl: true, active: true, sortOrder: true, createdAt: true, title: true, showOnWebsite: true }
    });
  } catch (error) {
    const isMissingSortOrderColumn = error instanceof Error
      && 'code' in error
      && (error as { code?: string }).code === 'P2022'
      && 'meta' in error
      && String((error as { meta?: { column?: string } }).meta?.column ?? '').includes('Barber.sortOrder');


    if (!isMissingSortOrderColumn) {
      throw error;
    }

    const fallbackBarbers = await prisma.barber.findMany({
      where: { shopId },
      orderBy: [{ name: 'asc' }, { createdAt: 'asc' }],
      select: { id: true, name: true, email: true, avatarUrl: true, active: true, createdAt: true, title: true, showOnWebsite: true }
    });

    barbers = fallbackBarbers.map((barber, index) => ({ ...barber, sortOrder: index }));
  }
  const links = await prisma.barberService.findMany({
    where: { barberId: { in: barbers.map((b) => b.id) } },
    select: { barberId: true, serviceId: true }
  });
  const todayInLondon = getTodayInLondon();
  // Every weekday's rules: today's drive the roster, the whole week drives the booking
  // calendar's working hours for whichever day the owner is looking at.
  const weekRules = await prisma.availabilityRule.findMany({
    where: {
      barberId: { in: barbers.map((barber) => barber.id) }
    },
    orderBy: [{ barberId: 'asc' }, { dayOfWeek: 'asc' }, { startMinutes: 'asc' }],
    select: {
      barberId: true,
      dayOfWeek: true,
      active: true,
      startMinutes: true,
      endMinutes: true,
      breakStartMin: true,
      breakEndMin: true
    }
  });
  const todayRules = todayInLondon == null ? [] : weekRules.filter((rule) => rule.dayOfWeek === todayInLondon);
  const weekRulesByBarberId = new Map<string, typeof weekRules>();
  for (const rule of weekRules) {
    const existing = weekRulesByBarberId.get(rule.barberId);
    if (existing) existing.push(rule);
    else weekRulesByBarberId.set(rule.barberId, [rule]);
  }


  const serviceIdsByBarber = new Map<string, string[]>();

  for (const link of links) {
    const existing = serviceIdsByBarber.get(link.barberId);
    if (existing) {
      existing.push(link.serviceId);
    } else {
      serviceIdsByBarber.set(link.barberId, [link.serviceId]);
    }
  }
  const rulesByBarberId = new Map<string, typeof todayRules>();
  for (const rule of todayRules) {
    const existingRules = rulesByBarberId.get(rule.barberId);
    if (existingRules) {
      existingRules.push(rule);
    } else {
      rulesByBarberId.set(rule.barberId, [rule]);
    }
  }

  const holidayBarberIds = new Set<string>();
  if (barbers.length > 0) {
    const dayIso = formatInTimeZone(new Date(), 'Europe/London', 'yyyy-MM-dd');
    const dayStart = toUtcFromLondon(dayIso, 0);
    const nextDayStart = addMinutes(dayStart, 24 * 60);
    const timeBlockDelegate = getTimeBlockDelegate();
    if (timeBlockDelegate) {
      const todayBlocks = await timeBlockDelegate.findMany({
        where: {
          shopId,
          barberId: { in: barbers.map((barber) => barber.id) },
          startAt: { lt: nextDayStart },
          endAt: { gt: dayStart },
        },
        select: { barberId: true, title: true },
      });
      for (const block of todayBlocks) {
        if (block.barberId && isHolidayBlockTitle(block.title)) {
          holidayBarberIds.add(block.barberId);
        }
      }
    }
  }

  return new Response(JSON.stringify({
    barbers: barbers.map((barber) => {
      const rules = rulesByBarberId.get(barber.id);
      const hasHoliday = holidayBarberIds.has(barber.id);
      const todaySchedule = withHolidayTodayLabel(getTodayScheduleForBarber(rules), hasHoliday);
      const todayShiftWindow = hasHoliday ? null : getTodayShiftWindowForBarber(rules);
      return {
        ...barber,
        serviceIds: serviceIdsByBarber.get(barber.id) ?? [],
        isActive: barber.active,
        todayLabel: todaySchedule.todayLabel,
        todayIsOnShift: todaySchedule.todayIsOnShift,
        todayShiftWindow,
        weekShiftWindows: getWeekShiftWindowsForBarber(weekRulesByBarberId.get(barber.id))
      };
    })

  }));

};

export const POST: APIRoute = async (ctx) => {
  const access = await requireAdminPermission(ctx, 'catalog.manage');
  if (access instanceof Response) return access;
  const shopId = access.shopId;

  const contentType = ctx.request.headers.get('content-type') ?? '';

  if (contentType.includes('multipart/form-data')) {
    const form = await ctx.request.formData();
    const id = String(form.get('id') ?? '').trim() || undefined;
    const name = String(form.get('name') ?? '').trim();
    const isActiveRaw = String(form.get('isActive') ?? 'true').trim().toLowerCase();
    const isActive = isActiveRaw !== 'false';
        const selectedServiceIds = parseServiceIds(form.get('serviceIds'));
    const avatar = form.get('avatar');

    if (!name) {
      return new Response(JSON.stringify({ error: 'Name is required.' }), { status: 400 });
    }
    if (selectedServiceIds.length === 0) {
      return new Response(JSON.stringify({ error: 'Select at least one service.' }), { status: 400 });
    }


    let avatarUrl: string | undefined;
    if (avatar instanceof File && avatar.size > 0) {
      try {
        await assertShopAllowsPublicMediaMutation(shopId);
        avatarUrl = await storeAdminAvatar(avatar, 'barbers', id);
      } catch (error) {
        if (isShopMediaMutationBlockedError(error)) {
          return new Response(JSON.stringify({ error: error.message, code: error.code }), {
            status: 409,
          });
        }
        return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Could not upload avatar.' }), { status: 400 });
      }
    }

    const publicFields = publicFieldsFromForm(form);
    if (!publicFields.success) {
      return new Response(JSON.stringify({ error: publicFields.error.issues[0]?.message ?? 'Invalid request.' }), { status: 400 });
    }

    const payload = {
      name,
      active: isActive,
      ...(avatarUrl ? { avatarUrl } : {}),
      ...definedPublicFields(publicFields.data),
    };

    let barber;
    try {
      barber = id
      ? await prisma.$transaction(async (tx) => {
          await lockShopForPublicMediaAssociation(tx, shopId);
          const existing = await tx.barber.findFirst({ where: { id, shopId }, select: { id: true, active: true } });
          if (!existing) throw new Error('Barber not found.');
          if (payload.active && !existing.active) {
            const limitError = await checkFreeBookableBarberActivation(tx, { shopId, barberId: id });
            if (limitError) throw limitError;
          }
          const updatedBarber = await tx.barber.update({ where: { id }, data: payload });
          const validServiceIds = await ensureSelectedServices(tx, selectedServiceIds, shopId);
          await tx.barberService.deleteMany({ where: { barberId: updatedBarber.id } });
          if (validServiceIds.length > 0) {
            await tx.barberService.createMany({
              data: validServiceIds.map((serviceId) => ({ barberId: updatedBarber.id, serviceId })),
              skipDuplicates: true
            });
          }
          return updatedBarber;
        })

      : await prisma.$transaction(async (tx) => {
          await lockShopForPublicMediaAssociation(tx, shopId);
          if (payload.active) {
            const limitError = await checkFreeBookableBarberActivation(tx, { shopId });
            if (limitError) throw limitError;
          }
          const maxSort = await tx.barber.aggregate({ where: { shopId }, _max: { sortOrder: true } });
          const createdBarber = await tx.barber.create({
            data: { ...payload, shopId, sortOrder: (maxSort._max.sortOrder ?? -1) + 1 }
          });
          const validServiceIds = await ensureSelectedServices(tx, selectedServiceIds, shopId);
          if (validServiceIds.length > 0) {

            await tx.barberService.createMany({
              data: validServiceIds.map((serviceId) => ({ barberId: createdBarber.id, serviceId })),
              skipDuplicates: true
            });
          }

          return createdBarber;

        });
    } catch (error) {
      if (avatarUrl) {
        await compensateFreshPublicBlobUpload(avatarUrl, { shopId, expectedPathPrefix: 'barbers/' });
      }
      if (isFreeBookableBarberLimitError(error)) return freeBookableBarberLimitResponse();
      if (isShopMediaMutationBlockedError(error)) {
        return new Response(JSON.stringify({ error: error.message, code: error.code }), {
          status: 409,
        });
      }
      throw error;
    }

    if (barber.active) {
      await ensureBarberHasAvailabilityRules(barber.id);
    }


    return new Response(JSON.stringify({ barber: { ...barber, isActive: barber.active } }));
  }

  const parsed = jsonSchema.safeParse(await ctx.request.json());
  if (!parsed.success) {
    return new Response(JSON.stringify({ error: parsed.error.flatten() }), { status: 400 });
  }

  const { id, email, name, avatarUrl, active, isActive, serviceIds = [], title, bio, showOnWebsite } = parsed.data;
  const data = {
    ...definedPublicFields({ title, bio, showOnWebsite }),
    ...(name ? { name } : {}),
    ...(typeof active === 'boolean' ? { active } : {}),
    ...(typeof isActive === 'boolean' ? { active: isActive } : {}),
    ...(typeof avatarUrl === 'string' ? { avatarUrl: avatarUrl || null } : {}),
    ...(email !== undefined ? { email: email || null } : {}),
  };

  try {
    if (typeof avatarUrl === 'string' && avatarUrl.trim()) {
      let existingAvatarUrl: string | null | undefined;
      if (id) {
        const existing = await prisma.barber.findFirst({
          where: { id, shopId },
          select: { avatarUrl: true },
        });
        existingAvatarUrl = existing?.avatarUrl;
      }
      assertUserSuppliedPublicMediaUrlAllowed({
        shopId,
        proposedUrl: avatarUrl.trim(),
        existingUrl: existingAvatarUrl,
      });
    }

  const barber = id
    ? await prisma.$transaction(async (tx) => {
        if (typeof avatarUrl === 'string') {
          await lockShopForPublicMediaAssociation(tx, shopId);
        }
        const existing = await tx.barber.findFirst({ where: { id, shopId }, select: { id: true, active: true } });
        if (!existing) throw new Error('Barber not found.');
        if (data.active === true && !existing.active) {
          await lockShopForBookableBarberChange(tx, shopId);
          const limitError = await checkFreeBookableBarberActivation(tx, { shopId, barberId: id });
          if (limitError) throw limitError;
        }
        const updatedBarber = await tx.barber.update({ where: { id }, data });
        if (serviceIds.length > 0) {
          const validServiceIds = await ensureSelectedServices(tx, serviceIds, shopId);
          await tx.barberService.deleteMany({ where: { barberId: updatedBarber.id } });
          await tx.barberService.createMany({
            data: validServiceIds.map((serviceId) => ({ barberId: updatedBarber.id, serviceId })),
            skipDuplicates: true
          });
        }
        return updatedBarber;
      })

    : await prisma.$transaction(async (tx) => {
        await lockShopForPublicMediaAssociation(tx, shopId);
        const createActive = typeof isActive === 'boolean' ? isActive : true;
        if (createActive) {
          const limitError = await checkFreeBookableBarberActivation(tx, { shopId });
          if (limitError) throw limitError;
        }
        const maxSort = await tx.barber.aggregate({ where: { shopId }, _max: { sortOrder: true } });
        const createdBarber = await tx.barber.create({
          data: {
            shopId,
            name: name ?? 'Barber',
            email: email || null,
            avatarUrl: avatarUrl || null,
            active: createActive,
            ...definedPublicFields({ title, bio, showOnWebsite }),
            sortOrder: (maxSort._max.sortOrder ?? -1) + 1
          }
        });
        const validServiceIds = await ensureSelectedServices(tx, serviceIds, shopId);
        if (validServiceIds.length > 0) {

          await tx.barberService.createMany({
            data: validServiceIds.map((serviceId) => ({ barberId: createdBarber.id, serviceId })),
            skipDuplicates: true
          });
        }

        return createdBarber;

      });

  if (barber.active) {
    await ensureBarberHasAvailabilityRules(barber.id);

  }


  return new Response(JSON.stringify({ barber: { ...barber, isActive: barber.active } }));
  } catch (error) {
    if (isFreeBookableBarberLimitError(error)) return freeBookableBarberLimitResponse();
    if (isShopMediaMutationBlockedError(error)) {
      return new Response(JSON.stringify({ error: error.message, code: error.code }), { status: 409 });
    }
    if (isUserSuppliedPublicMediaUrlRejectedError(error)) {
      return new Response(JSON.stringify({ error: error.message, code: error.code }), { status: 400 });
    }
    throw error;
  }

};
