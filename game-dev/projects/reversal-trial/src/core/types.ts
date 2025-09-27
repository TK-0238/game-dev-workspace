export type SectionType = 'investigation' | 'court'

export interface CaseSection {
  id: string
  type: SectionType
  locations?: string[]
  testimonies?: string[]
}

export interface CaseDefinition {
  id: string
  title: string
  sections: CaseSection[]
  initialEvidence: string[]
}

export interface EvidenceDefinition {
  id: string
  name: string
  desc: string
  image: string
  tags: string[]
  hiddenUntil?: string
}

export interface PressResponse {
  text: string
  givesHint?: string
  unlocksEvidenceId?: string
}

export interface TestimonyLine {
  id: string
  text: string
}

export interface ContradictionSuccess {
  addLine?: {
    after: string
    text: string
    id?: string
  }
  updateEvidence?: {
    evidenceId: string
    changes: Partial<EvidenceDefinition>
  }[]
  setFlag?: {
    flag: string
    value: boolean
  }[]
}

export interface ContradictionDefinition {
  lineId: string
  evidenceId: string
  hint?: string
  onSuccess: ContradictionSuccess
  onFailPenalty?: number
}

export interface TestimonyDefinition {
  id: string
  witnessId: string
  lines: TestimonyLine[]
  press?: Record<string, PressResponse>
  contradictions?: ContradictionDefinition[]
}

export interface CharacterDefinition {
  id: string
  name: string
  portrait: string
  profile: string
  attitude?: 'friendly' | 'neutral' | 'hostile'
}

export interface LocalizationBundle {
  [key: string]: string
}

export interface GameDatabase {
  cases: Record<string, CaseDefinition>
  evidence: Record<string, EvidenceDefinition>
  testimonies: Record<string, TestimonyDefinition>
  characters: Record<string, CharacterDefinition>
  localization: Record<string, LocalizationBundle>
}

export interface CourtRuntimeLine extends TestimonyLine {
  dynamic?: boolean
}

export interface CourtRuntime {
  testimonyId: string
  lines: CourtRuntimeLine[]
  currentLineIndex: number
  pressedLines: Record<string, boolean>
  revealedContradictions: {
    lineId: string
    evidenceId: string
  }[]
  dynamicLineCounter: number
}

export interface GameFlags {
  [key: string]: boolean
}

export interface SaveSnapshot {
  caseId: string
  sectionIndex: number
  penalty: number
  flags: GameFlags
  discoveredEvidence: string[]
  language?: string
}

export interface SaveFile {
  version: number
  snapshot: SaveSnapshot
  timestamp: string
}

export interface GameSettings {
  maxPenalty: number
  language: string
  autoAdvance: boolean
  textSpeed: 'normal' | 'fast'
}
