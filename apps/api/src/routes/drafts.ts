import type { FastifyInstance } from 'fastify'
import { validateComponentPackagePayload } from '../../../../packages/contracts/src/components.js'
import { normalizeThemePayload, validateThemePayload } from '../../../../packages/contracts/src/theme.js'
import type { AssetPlatformDatabase } from '../db/schema.js'
import { publishDraft, validateDraftForPublish } from '../services/publish-service.js'

type DraftRow = {
  id: string
  asset_id: string
  asset_key: string
  asset_type: string
  base_payload_json: string
  base_version: string
  payload_json: string
  revision: number
  updated_at: string
}

export function registerDraftRoutes(server: FastifyInstance, db: AssetPlatformDatabase): void {
  server.get('/api/v1/drafts/:draftId', (request, reply) => {
    const { draftId } = request.params as { draftId: string }
    const draft = findDraft(db, draftId)

    if (!draft) {
      return reply.code(404).send({ code: 'DRAFT_NOT_FOUND', message: 'Draft not found.' })
    }

    return toDraftResponse(draft)
  })

  server.patch('/api/v1/drafts/:draftId', (request, reply) => {
    const { draftId } = request.params as { draftId: string }
    const body = (request.body ?? {}) as { payload?: Record<string, unknown>; revision?: number }
    const draft = findDraft(db, draftId)

    if (!draft) {
      return reply.code(404).send({ code: 'DRAFT_NOT_FOUND', message: 'Draft not found.' })
    }

    if (!Number.isInteger(body.revision) || !body.payload || Array.isArray(body.payload)) {
      return reply.code(isEducationLightTheme(draft) ? 400 : 422).send({
        code: 'DRAFT_PAYLOAD_INVALID',
        message: 'A draft payload and integer revision are required.',
      })
    }
    const validation = validateDraftPayload(draft, body.payload)
    if (validation.componentOverrideErrors) {
      return reply.code(400).send({
        code: 'COMPONENT_OVERRIDE_INVALID',
        message: 'Component overrides must use declared editable schema fields and ranges.',
        details: { errors: validation.componentOverrideErrors },
      })
    }
    if (!validation.valid) {
      return reply.code(isEducationLightTheme(draft) ? 400 : 422).send({
        code: 'DRAFT_PAYLOAD_INVALID',
        message: validation.message,
        details: { fields: validation.errors },
      })
    }

    const payload = draft.asset_key === '@org/ui-vue'
      ? { ...JSON.parse(draft.payload_json) as Record<string, unknown>, ...body.payload }
      : body.payload

    const saved = db.prepare(`
      UPDATE asset_drafts
      SET payload_json = ?, revision = revision + 1, updated_at = CURRENT_TIMESTAMP, updated_by = ?
      WHERE id = ? AND revision = ?
    `).run(
      JSON.stringify(payload),
      actorId(request.headers['x-actor-id']),
      draftId,
      body.revision,
    )

    if (saved.changes === 0) {
      const existing = findDraft(db, draftId)
      if (!existing) {
        return reply.code(404).send({ code: 'DRAFT_NOT_FOUND', message: 'Draft not found.' })
      }
      return reply.code(409).send({
        code: 'DRAFT_REVISION_CONFLICT',
        message: 'The draft has changed. Reload it before saving again.',
        details: { revision: existing.revision },
      })
    }

    return toDraftResponse(findDraft(db, draftId)!)
  })

  server.post('/api/v1/drafts/:draftId/validate', (request, reply) => {
    const { draftId } = request.params as { draftId: string }
    const result = validateDraftForPublish(db, draftId)
    if (!result.valid) return reply.code(result.error.statusCode).send(toErrorResponse(result.error))
    return { valid: true }
  })

  server.post('/api/v1/drafts/:draftId/publish', (request, reply) => {
    const { draftId } = request.params as { draftId: string }
    const body = (request.body ?? {}) as { version?: unknown }
    const result = publishDraft(db, draftId, body.version, actorId(request.headers['x-actor-id']))
    if ('error' in result) return reply.code(result.error.statusCode).send(toErrorResponse(result.error))
    return reply.code(201).send(result.published)
  })
}

function findDraft(db: AssetPlatformDatabase, draftId: string): DraftRow | undefined {
  return db.prepare(`
    SELECT asset_drafts.id, asset_drafts.asset_id, assets.asset_key, assets.type AS asset_type,
      asset_versions.version AS base_version, asset_versions.payload_json AS base_payload_json,
      asset_drafts.payload_json,
      asset_drafts.revision, asset_drafts.updated_at
    FROM asset_drafts
    JOIN assets ON assets.id = asset_drafts.asset_id
    JOIN asset_versions ON asset_versions.id = asset_drafts.base_version_id
    WHERE asset_drafts.id = ?
  `).get(draftId) as DraftRow | undefined
}

type DraftPayloadValidation = {
  componentOverrideErrors?: string[]
  errors: Record<string, string>
  message: string
  valid: boolean
}

function validateDraftPayload(draft: DraftRow, payload: Record<string, unknown>): DraftPayloadValidation {
  if (draft.asset_key === '@org/ui-vue' && draft.asset_type === 'base_component') {
    const errors = validateComponentPackagePayload(payload)
    return {
      componentOverrideErrors: errors.length > 0 ? errors : undefined,
      errors: {},
      message: 'Component overrides must use declared editable schema fields and ranges.',
      valid: errors.length === 0,
    }
  }

  const validation = validateThemePayload(payload)
  return {
    errors: validation.errors,
    message: 'Draft payload contains unsupported or invalid Theme values.',
    valid: validation.valid,
  }
}

function toDraftResponse(draft: DraftRow) {
  return {
    assetId: draft.asset_id,
    assetKey: draft.asset_key,
    basePayload: JSON.parse(draft.base_payload_json) as Record<string, unknown>,
    baseVersion: draft.base_version,
    draftId: draft.id,
    payload: isEducationLightTheme(draft)
      ? normalizeThemePayload(JSON.parse(draft.payload_json) as unknown)
      : JSON.parse(draft.payload_json) as Record<string, unknown>,
    revision: draft.revision,
    updatedAt: draft.updated_at,
  }
}

function isEducationLightTheme(draft: { asset_key: string; asset_type: string }): boolean {
  return draft.asset_key === 'education-light' && draft.asset_type === 'theme'
}

function actorId(actorHeader: string | string[] | undefined): string {
  return typeof actorHeader === 'string' && actorHeader.trim() ? actorHeader : 'demo-admin'
}

function toErrorResponse(error: { code: string; details?: Record<string, unknown>; message: string }) {
  return error.details ? { code: error.code, message: error.message, details: error.details } : {
    code: error.code,
    message: error.message,
  }
}
