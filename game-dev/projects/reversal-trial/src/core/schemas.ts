import { z } from 'zod'
import type {
  CaseDefinition,
  CaseSection,
  CharacterDefinition,
  ContradictionDefinition,
  EvidenceDefinition,
  LocalizationBundle,
  PressResponse,
  TestimonyDefinition,
  TestimonyLine,
} from './types'

const sectionTypeValues = ['investigation', 'court'] as const

export const zCaseSection: z.ZodType<CaseSection> = z.object({
  id: z.string().min(1),
  type: z.enum(sectionTypeValues),
  locations: z.array(z.string().min(1)).optional(),
  testimonies: z.array(z.string().min(1)).optional(),
})

export const zCaseDefinition: z.ZodType<CaseDefinition> = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  sections: z.array(zCaseSection).min(1),
  initialEvidence: z.array(z.string().min(1)).default([]),
})

export const zEvidenceDefinition: z.ZodType<EvidenceDefinition> = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  desc: z.string().min(1),
  image: z.string().min(1),
  tags: z.array(z.string().min(1)).default([]),
  hiddenUntil: z.string().optional(),
})

export const zPressResponse: z.ZodType<PressResponse> = z.object({
  text: z.string().min(1),
  givesHint: z.string().optional(),
  unlocksEvidenceId: z.string().optional(),
})

export const zTestimonyLine: z.ZodType<TestimonyLine> = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
})

export const zContradiction: z.ZodType<ContradictionDefinition> = z.object({
  lineId: z.string().min(1),
  evidenceId: z.string().min(1),
  hint: z.string().optional(),
  onSuccess: z
    .object({
      addLine: z
        .object({
          after: z.string().min(1),
          text: z.string().min(1),
          id: z.string().optional(),
        })
        .optional(),
      updateEvidence: z
        .array(
          z.object({
            evidenceId: z.string().min(1),
            changes: z
              .object({
                name: z.string().optional(),
                desc: z.string().optional(),
                image: z.string().optional(),
                tags: z.array(z.string().min(1)).optional(),
                hiddenUntil: z.string().optional(),
              })
              .refine((val) => Object.keys(val).length > 0, {
                message: 'changes must not be empty',
              }),
          }),
        )
        .optional(),
      setFlag: z
        .array(
          z.object({
            flag: z.string().min(1),
            value: z.boolean(),
          }),
        )
        .optional(),
    })
    .refine((val) => Object.keys(val).some((key) => Boolean((val as Record<string, unknown>)[key])), {
      message: 'onSuccess must include at least one action',
    }),
  onFailPenalty: z.number().int().min(0).max(5).optional(),
})

export const zTestimonyDefinition: z.ZodType<TestimonyDefinition> = z.object({
  id: z.string().min(1),
  witnessId: z.string().min(1),
  lines: z.array(zTestimonyLine).min(1),
  press: z.record(z.string(), zPressResponse).optional(),
  contradictions: z.array(zContradiction).optional(),
})

export const zCharacterDefinition: z.ZodType<CharacterDefinition> = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  portrait: z.string().min(1),
  profile: z.string().min(1),
  attitude: z.enum(['friendly', 'neutral', 'hostile']).optional(),
})

export const zLocalizationBundle: z.ZodType<LocalizationBundle> = z.record(z.string(), z.string())

export const zLocalizationDatabase = z.record(z.string(), zLocalizationBundle)

export const zCaseArray = z.array(zCaseDefinition)
export const zEvidenceArray = z.array(zEvidenceDefinition)
export const zTestimonyArray = z.array(zTestimonyDefinition)
export const zCharacterArray = z.array(zCharacterDefinition)

export type CaseArray = z.infer<typeof zCaseArray>
export type EvidenceArray = z.infer<typeof zEvidenceArray>
export type TestimonyArray = z.infer<typeof zTestimonyArray>
export type CharacterArray = z.infer<typeof zCharacterArray>

