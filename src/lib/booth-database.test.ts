// @vitest-environment node
import { PGlite } from '@electric-sql/pglite'
import { readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { expect, it } from 'vitest'
import { boothPlanLimit, handleBooth } from '../../netlify/lib/booth-handler'
import {
  boothPresets,
  emptyBooth,
  type BoothDocument,
  type BoothDraft,
  type BoothLink,
  type BoothPlan,
} from './booth-layout'

type Result = {
  status: number
  body: {
    id?: string
    plans: BoothPlan[]
    links: BoothLink[]
    draft: BoothDraft | null
    document: BoothDocument
    revision: number
    conflict?: boolean
    library: unknown[]
  }
}

it('persists private floor plans, enforces event and role boundaries, and isolates snapshot copies', async () => {
  const db = new PGlite()
  const org = randomUUID(),
    foreignOrg = randomUUID()
  const actor = 'fixture-owner'
  const id = randomUUID(),
    copy = randomUUID(),
    third = randomUUID()
  try {
    await db.exec(`CREATE TABLE businesses(id uuid PRIMARY KEY);
      CREATE TABLE events (business_id uuid, id text, data jsonb, UNIQUE(business_id,id));
      CREATE TABLE products (business_id uuid, id text);
      CREATE TABLE ingredients (business_id uuid, id text);
      CREATE TABLE settings (business_id uuid, data jsonb);`)
    await db.query('INSERT INTO businesses VALUES ($1), ($2)', [
      org,
      foreignOrg,
    ])
    await db.query(
      `INSERT INTO events VALUES ($1,'market-a','{}'),($1,'market-b','{}'),($1,'market-c','{}'),($2,'other-oven','{}')`,
      [org, foreignOrg],
    )
    await db.exec(
      await readFile(
        new URL(
          '../../netlify/database/migrations/20261223010000_add_booth_layouts/migration.sql',
          import.meta.url,
        ),
        'utf8',
      ),
    )
    await db.exec(
      `CREATE ROLE fixture_member; GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO fixture_member; SET ROLE fixture_member;`,
    )
    const query = async (
      body?: object,
      plan?: string,
      accessPlan: Parameters<typeof boothPlanLimit>[0] = 'free',
      account = org,
      user = actor,
      role = 'Owner',
    ): Promise<Result> => {
      await db.exec('BEGIN')
      try {
        await db.query(
          "SELECT set_config('app.business_id',$1,true), set_config('app.identity_id',$2,true)",
          [account, user],
        )
        const response = await handleBooth(
          new Request(
            `https://fixture.invalid/api/workspace?boothLayouts=1${plan ? `&plan=${plan}` : ''}`,
            body
              ? {
                  method: 'POST',
                  body: JSON.stringify(body),
                }
              : {},
          ),
          db,
          account,
          user,
          role,
          { plan: accessPlan, suspended: false, activated: true },
        )
        await db.exec('COMMIT')
        return { status: response.status, body: await response.json() }
      } catch (error) {
        await db.exec('ROLLBACK')
        throw error
      }
    }

    expect((await query({ action: 'create', id })).status).toBe(200)
    expect((await query()).body.links).toEqual([])
    const item = {
      ...boothPresets[0],
      id: randomUUID(),
      x: 45,
      y: 54,
      rotation: 37,
      group: null,
      locked: false,
      reference: null,
      count: 7,
      notes: '',
    }
    const document = {
      ...emptyBooth(),
      name: 'Synthetic booth',
      items: [item, { ...item, id: randomUUID(), rotation: 45 }],
    }
    expect(
      (await query({ action: 'save', id, base: 1, token: null, document })).body
        .revision,
    ).toBe(2)
    expect((await query(undefined, id)).body.document).toEqual(document)
    expect(
      (
        await query({
          action: 'library',
          id: randomUUID(),
          preset: boothPresets[0],
        })
      ).status,
    ).toBe(200)
    expect((await query()).body.library).toHaveLength(1)
    expect(
      (await query(undefined, undefined, 'free', org, 'fixture-staff')).body
        .library,
    ).toHaveLength(0)
    expect(
      (
        await query({
          action: 'link',
          id,
          target: { eventId: 'other-oven', role: 'primary' },
        })
      ).status,
    ).toBe(404)
    for (const eventId of ['market-a', 'market-b'])
      expect(
        (
          await query({
            action: 'link',
            id,
            target: { eventId, role: 'primary' },
          })
        ).status,
      ).toBe(200)
    expect(
      (
        await query({
          action: 'copy',
          id: copy,
          source: id,
          target: { eventId: 'market-c', role: 'primary' },
        })
      ).status,
    ).toBe(200)
    expect((await query()).body.links).toHaveLength(3)
    const changed = {
      ...document,
      items: [{ ...item, width: 65, rotation: 45 }],
    }
    const saved = await query({
      action: 'save',
      id,
      base: 2,
      token: null,
      document: changed,
      acknowledged: ['market-a'],
    })
    expect(saved.body.draft?.document).toEqual(changed)
    expect(
      (await query(undefined, id, 'free', org, 'other-editor')).body.draft,
    ).toBeUndefined()
    expect((await query(undefined, id)).body.document).toEqual(document)
    expect(
      (
        await query({
          action: 'save',
          id,
          base: 2,
          token: saved.body.draft?.token,
          document: changed,
          acknowledged: ['market-b', 'market-a'],
        })
      ).body.revision,
    ).toBe(3)
    const copied = (await query(undefined, copy)).body.document
    expect(copied.items[0]).toMatchObject({ rotation: 37, width: item.width })
    expect(copied.items[0].id).not.toBe(item.id)
    const setup = {
      ...copied,
      items: Array.from({ length: 200 }, (_, index) => ({
        ...copied.items[0],
        id: randomUUID(),
        label: `Fixture ${index + 1}`,
      })),
    }
    expect(
      (
        await query({
          action: 'save',
          id: copy,
          base: 1,
          token: null,
          document: setup,
        })
      ).body.revision,
    ).toBe(2)
    expect((await query(undefined, copy)).body.document).toEqual(setup)
    expect((await query(undefined, id)).body.document.items).toEqual(
      changed.items,
    )
    expect((await query(undefined, id, 'free', foreignOrg)).status).toBe(404)
    expect(
      (
        await query(
          { action: 'archive', id },
          undefined,
          'free',
          org,
          actor,
          'Production Staff',
        )
      ).status,
    ).toBe(403)
    expect((await query({ action: 'create', id: third })).status).toBe(200)
    expect((await query({ action: 'create', id: randomUUID() })).status).toBe(
      409,
    )
    expect(
      (
        await query(
          { action: 'create', id: randomUUID() },
          undefined,
          'bakers-bench',
        )
      ).status,
    ).toBe(200)
    expect((await query({ action: 'archive', id })).status).toBe(200)
    expect(
      (await query()).body.links.filter((link) => link.planId === id),
    ).toHaveLength(2)
    expect((await db.query('SELECT * FROM events')).rows).toHaveLength(4)
    expect(boothPlanLimit('free', false)).toBeNull()
    expect(boothPlanLimit('free', true)).toBe(3)
    await db.exec('RESET ROLE')
    await db.query(
      "SELECT set_config('app.business_id',$1,false), set_config('app.identity_id',$2,false)",
      [foreignOrg, actor],
    )
    await db.exec('SET ROLE fixture_member')
    expect((await db.query('SELECT * FROM booth_plans')).rows).toHaveLength(0)
  } finally {
    await db.close()
  }
}, 20_000)
