import { randomUUID } from 'node:crypto'
import { and, asc, desc, eq, inArray, notInArray, sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/pg-proxy'
import { z } from 'zod'
import {
  boothDrafts,
  boothEventLinks,
  boothItems,
  boothLibrary,
  boothPlans,
  events,
  ingredients,
  products,
  settings,
} from '../../db/schema'
import { launchPricing, type PlanId } from '../../src/lib/launch-plans'
import {
  boothDocumentSchema,
  boothId,
  boothIsShared,
  boothPresetSchema,
  boothRef,
  emptyBooth,
  type BoothDocument,
  type BoothDraft,
  type BoothItem,
  type BoothLink,
  type BoothPlan,
} from '../../src/lib/booth-layout'

type QueryClient = {
  query: (
    statement: string,
    params?: unknown[],
  ) => Promise<{ rows: Record<string, unknown>[] }>
}
const destination = z.object({
  eventId: boothRef,
  role: z.enum(['primary', 'alternate']),
})
const identity = z.object({ id: boothId })
const input = z.discriminatedUnion('action', [
  identity.extend({
    action: z.literal('create'),
    target: destination.optional(),
  }),
  identity.extend({
    action: z.literal('copy'),
    source: boothId,
    target: destination.optional(),
    draftToken: boothId.optional(),
  }),
  identity.extend({
    action: z.literal('save'),
    document: boothDocumentSchema,
    base: z.number().int().positive(),
    token: boothId.nullable(),
    acknowledged: z.array(boothRef).max(1000).optional(),
  }),
  identity.extend({ action: z.literal('discard'), token: boothId }),
  identity.extend({ action: z.literal('archive') }),
  identity.extend({ action: z.literal('link'), target: destination }),
  identity.extend({ action: z.literal('unlink'), eventId: boothRef }),
  identity.extend({ action: z.literal('library'), preset: boothPresetSchema }),
])

export function boothPlanLimit(
  plan: PlanId | null,
  enabled: boolean = launchPricing.boothPlanLimitsEnabled,
) {
  return enabled
    ? (launchPricing.plans.find((entry) => entry.id === plan)?.boothPlanLimit ??
        null)
    : null
}

export async function handleBooth(
  request: Request,
  client: QueryClient,
  org: string,
  actor: string,
  role: string,
  access: { plan: PlanId | null; suspended: boolean; activated: boolean },
) {
  const db = drizzle(async (statement, params, method) => {
    const { rows } = await client.query(statement, params)
    return {
      rows: method === 'all' ? rows.map((row) => Object.values(row)) : rows,
    }
  })
  const response = (data: object, status = 200) =>
    Response.json(data, {
      status,
      headers: { 'Cache-Control': 'private, no-store' },
    })
  const failure = (error: string, status = 400) => response({ error }, status)
  const editable =
    !access.suspended && access.activated && ['Owner', 'Manager'].includes(role)
  const limit = boothPlanLimit(access.plan)
  const plans = eq(boothPlans.businessId, org)
  const links = eq(boothEventLinks.businessId, org)
  const library = and(
    eq(boothLibrary.businessId, org),
    eq(boothLibrary.actor, actor),
  )
  const drafts = and(
    eq(boothDrafts.businessId, org),
    eq(boothDrafts.actor, actor),
  )
  const listLinks = async (planId?: string) =>
    (
      await db
        .select({
          planId: boothEventLinks.planId,
          eventId: boothEventLinks.eventId,
          role: boothEventLinks.role,
          data: boothEventLinks.data,
        })
        .from(boothEventLinks)
        .where(
          and(links, planId ? eq(boothEventLinks.planId, planId) : undefined),
        )
    ).map(({ data, ...link }) => ({ ...link, mode: data.mode }) as BoothLink)
  const readPlan = async (id: string) =>
    (
      await db
        .select()
        .from(boothPlans)
        .where(and(plans, eq(boothPlans.id, id)))
    )[0]
  const readDraft = async (id: string) =>
    (
      await db
        .select({ data: boothDrafts.data })
        .from(boothDrafts)
        .where(and(drafts, eq(boothDrafts.id, id)))
    )[0]?.data as BoothDraft | undefined
  const readItems = async (id: string) =>
    (
      await db
        .select({ data: boothItems.data })
        .from(boothItems)
        .where(and(eq(boothItems.businessId, org), eq(boothItems.planId, id)))
        .orderBy(asc(sql`${boothItems.data}->>'order'`))
    ).map(({ data }) => boothDocumentSchema.shape.items.element.parse(data))
  const summary = (row: typeof boothPlans.$inferSelect) =>
    ({
      ...row.data,
      id: row.id,
      revision: row.revision,
      archived: row.archived,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }) as unknown as BoothPlan
  const readDocument = async (row: typeof boothPlans.$inferSelect) =>
    boothDocumentSchema.parse({ ...row.data, items: await readItems(row.id) })
  const count = async () =>
    await db.$count(boothPlans, and(plans, eq(boothPlans.archived, false)))
  const lockKey = `booth:${org}`
  if (request.method === 'GET') {
    await db.execute(
      sql`select pg_advisory_xact_lock_shared(hashtextextended(${lockKey}, 0))`,
    )
    const id = new URL(request.url).searchParams.get('plan')
    if (id) {
      if (!boothId.safeParse(id).success) return failure('Invalid plan.')
      const row = await readPlan(id)
      if (!row) return failure('Floor plan not found.', 404)
      return response({
        plan: summary(row),
        document: await readDocument(row),
        links: await listLinks(id),
        draft: editable ? await readDraft(id) : null,
        editable,
      })
    }
    return response({
      plans: (
        await db
          .select()
          .from(boothPlans)
          .where(plans)
          .orderBy(desc(boothPlans.updatedAt))
      ).map(summary),
      links: await listLinks(),
      limit,
      editable,
      drafts: editable
        ? (
            await db
              .select({ id: boothDrafts.id })
              .from(boothDrafts)
              .where(drafts)
          ).map(({ id }) => id)
        : [],
      library: await db
        .select({ id: boothLibrary.id, preset: boothLibrary.data })
        .from(boothLibrary)
        .where(library)
        .orderBy(desc(boothLibrary.createdAt)),
    })
  }
  if (request.method !== 'POST') return failure('Unsupported method.', 405)
  if (!editable)
    return failure(
      'Only an active oven Owner or Manager can change floor plans.',
      403,
    )
  const raw = await request.text()
  if (raw.length > 2_000_000) return failure('Floor plan is too large.', 413)
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return failure('Invalid floor plan request.')
  }
  const result = input.safeParse(parsed)
  if (!result.success)
    return failure(
      'Check the floor plan name, item details and dimensions before saving.',
    )
  const operation = result.data

  await db.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`,
  )
  const now = new Date()
  const row = await readPlan(operation.id)
  const values = { businessId: org, createdBy: actor, updatedBy: actor }
  const draftWhere = and(drafts, eq(boothDrafts.id, operation.id))
  const attach = async (
    planId: string,
    target: z.infer<typeof destination>,
    mode: BoothLink['mode'],
  ) => {
    if (target.role === 'primary')
      await db
        .update(boothEventLinks)
        .set({ role: 'alternate', updatedAt: now, updatedBy: actor })
        .where(
          and(
            links,
            eq(boothEventLinks.eventId, target.eventId),
            eq(boothEventLinks.role, 'primary'),
          ),
        )
    await db
      .insert(boothEventLinks)
      .values({
        ...values,
        id: randomUUID(),
        planId,
        ...target,
        data: { mode },
      })
      .onConflictDoUpdate({
        target: [
          boothEventLinks.businessId,
          boothEventLinks.eventId,
          boothEventLinks.planId,
        ],
        set: { role: target.role, updatedAt: now, updatedBy: actor },
      })
  }
  const store = async (
    document: BoothDocument,
    previous?: typeof boothPlans.$inferSelect,
  ) => {
    const { items, ...fields } = document
    const thumbnail = items
      .slice(-24)
      .map(({ x, y, width, depth, color, shape, rotation }) => ({
        x,
        y,
        width,
        depth,
        color,
        shape,
        rotation,
      }))
    const data = { ...fields, thumbnail }
    const revision = (previous?.revision || 0) + 1
    if (previous)
      await db
        .update(boothPlans)
        .set({ data, revision, updatedAt: now, updatedBy: actor })
        .where(and(plans, eq(boothPlans.id, operation.id)))
    else
      await db
        .insert(boothPlans)
        .values({ ...values, id: operation.id, data, revision })
    const belongs = and(
      eq(boothItems.businessId, org),
      eq(boothItems.planId, operation.id),
    )
    await db.delete(boothItems).where(
      items.length
        ? and(
            belongs,
            notInArray(
              boothItems.id,
              items.map((item) => item.id),
            ),
          )
        : belongs,
    )
    if (items.length)
      await db
        .insert(boothItems)
        .values(
          items.map((item, order) => ({
            ...values,
            id: item.id,
            planId: operation.id,
            data: { ...item, order: String(order).padStart(4, '0') },
          })),
        )
        .onConflictDoUpdate({
          target: [boothItems.businessId, boothItems.planId, boothItems.id],
          set: { data: sql`excluded.data`, updatedAt: now, updatedBy: actor },
        })
    return revision
  }
  const eventExists = async (eventId: string) =>
    !!(
      await db
        .select({ id: events.id })
        .from(events)
        .where(and(eq(events.businessId, org), eq(events.id, eventId)))
    )[0]
  const referenceKey = (item: BoothItem) =>
    item.reference && `${item.reference.kind}:${item.reference.id}`
  const validReferences = async (
    document: BoothDocument,
    previous: BoothItem[],
  ) => {
    const known = new Set(previous.map(referenceKey))
    const fresh = document.items.flatMap((item) =>
      item.reference && !known.has(referenceKey(item)) ? [item.reference] : [],
    )
    for (const [kind, table] of [
      ['product', products],
      ['inventory', ingredients],
    ] as const) {
      const ids = [
        ...new Set(
          fresh.filter((entry) => entry.kind === kind).map((entry) => entry.id),
        ),
      ]
      if (
        ids.length &&
        (
          await db
            .select({ id: table.id })
            .from(table)
            .where(and(eq(table.businessId, org), inArray(table.id, ids)))
        ).length !== ids.length
      )
        return false
    }
    const categories = fresh.filter((entry) => entry.kind === 'category')
    if (!categories.length) return true
    const rows = await db
      .select({ data: settings.data })
      .from(settings)
      .where(eq(settings.businessId, org))
    return categories.every(({ id }) =>
      rows.some(
        ({ data }) =>
          Array.isArray(data.productCategories) &&
          data.productCategories.some((category) => category.id === id),
      ),
    )
  }

  if (operation.action === 'library') {
    await db
      .insert(boothLibrary)
      .values({ ...values, actor, id: operation.id, data: operation.preset })
      .onConflictDoNothing()
    return response({ id: operation.id })
  }
  if (operation.action === 'create' || operation.action === 'copy') {
    if (row) return response({ id: row.id })
    if (limit !== null && (await count()) >= limit)
      return failure(
        'This oven has reached its active floor plan limit. Keep editing existing plans, archive an unused plan, or upgrade for more room.',
        409,
      )
    const target = operation.target
    if (target && !(await eventExists(target.eventId)))
      return failure('Choose an event in this oven.', 404)
    let document = emptyBooth()
    if (operation.action === 'copy') {
      const source = await readPlan(operation.source)
      if (!source) return failure('Original floor plan not found.', 404)
      const original = await readDocument(source)
      document = original
      if (operation.draftToken) {
        const draft = await readDraft(source.id)
        if (draft?.token !== operation.draftToken)
          return failure(
            'The recovery draft changed. Reopen the plan before copying.',
            409,
          )
        if (!(await validReferences(draft.document, original.items)))
          return failure('A linked catalog record is no longer available.', 409)
        document = draft.document
      }
      const groups = new Map<string, string>()
      document = {
        ...document,
        name: `${document.name.slice(0, 112)} (copy)`,
        items: document.items.map((item) => {
          if (item.group && !groups.has(item.group))
            groups.set(item.group, randomUUID())
          return {
            ...item,
            id: randomUUID(),
            group: item.group ? groups.get(item.group)! : null,
          }
        }),
      }
    }
    await store(document)
    if (target)
      await attach(
        operation.id,
        target,
        operation.action === 'copy' ? 'copy' : 'event',
      )
    if (operation.action === 'copy' && operation.draftToken)
      await db
        .delete(boothDrafts)
        .where(and(drafts, eq(boothDrafts.id, operation.source)))
    return response({ id: operation.id })
  }
  if (!row) return failure('Floor plan not found.', 404)
  if (operation.action === 'discard') {
    if ((await readDraft(row.id))?.token !== operation.token)
      return failure('The draft changed. Reopen the plan.', 409)
    await db.delete(boothDrafts).where(draftWhere)
    return response({ id: row.id })
  }
  if (operation.action === 'archive') {
    await db
      .update(boothPlans)
      .set({ archived: true, updatedAt: now, updatedBy: actor })
      .where(and(plans, eq(boothPlans.id, row.id)))
    return response({ id: row.id })
  }
  if (operation.action === 'unlink') {
    await db
      .delete(boothEventLinks)
      .where(
        and(
          links,
          eq(boothEventLinks.planId, row.id),
          eq(boothEventLinks.eventId, operation.eventId),
        ),
      )
    return response({ id: row.id })
  }
  if (operation.action === 'link') {
    if (row.archived)
      return failure('Archived plans cannot be linked to another event.')
    if (!(await eventExists(operation.target.eventId)))
      return failure('Choose an event in this oven.', 404)
    await attach(row.id, operation.target, 'shared')
    return response({ id: row.id })
  }

  const prior = await readDraft(row.id)
  if ((prior?.token ?? null) !== operation.token)
    return failure(
      'A recovery draft is newer in another tab. Keep this tab open and open the latest draft before replacing it.',
      409,
    )
  const token = randomUUID()
  const checkpoint = {
    document: operation.document,
    token,
    base: operation.base,
  }
  await db
    .insert(boothDrafts)
    .values({ ...values, id: row.id, actor, data: checkpoint })
    .onConflictDoUpdate({
      target: [boothDrafts.businessId, boothDrafts.actor, boothDrafts.id],
      set: { data: checkpoint, updatedAt: now },
    })
  const usedBy = await listLinks(row.id)
  const signature = (list: string[]) => JSON.stringify([...list].sort())
  const requiresReview =
    boothIsShared(usedBy) &&
    (!operation.acknowledged ||
      signature(operation.acknowledged) !==
        signature(usedBy.map((link) => link.eventId)))
  if (row.archived || row.revision !== operation.base || requiresReview)
    return response({
      draft: checkpoint,
      links: usedBy,
      conflict: row.archived || row.revision !== operation.base,
    })
  if (!(await validReferences(operation.document, await readItems(row.id))))
    return response({
      draft: checkpoint,
      links: usedBy,
      issue:
        'A linked catalog record is no longer available. Remove or update the attachment.',
    })
  const revision = await store(operation.document, row)
  await db.delete(boothDrafts).where(draftWhere)
  return response({ revision, links: usedBy })
}
