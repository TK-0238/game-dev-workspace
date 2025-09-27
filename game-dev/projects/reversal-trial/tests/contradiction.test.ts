import { describe, expect, it } from 'vitest'
import type { TestimonyDefinition } from '@core'
import { evaluateContradiction } from '@core'
import { createCourtRuntime } from '@game'

const testimony: TestimonyDefinition = {
  id: 'testimony',
  witnessId: 'w1',
  lines: [
    { id: 'l1', text: '時計はまだ動いていました。' },
    { id: 'l2', text: 'すぐに通報したのです。' },
  ],
  contradictions: [
    {
      lineId: 'l1',
      evidenceId: 'e_watch',
      hint: '時計の状態に注目。',
      onSuccess: {
        addLine: {
          after: 'l1',
          text: '……たぶん止まっていたかもしれません。',
        },
      },
      onFailPenalty: 1,
    },
  ],
}

describe('evaluateContradiction', () => {
  it('adds a follow-up line on successful contradiction', () => {
    const runtime = createCourtRuntime(testimony)
    const result = evaluateContradiction({
      runtime,
      lineId: 'l1',
      evidenceId: 'e_watch',
      contradictions: testimony.contradictions,
    })

    expect(result.status).toBe('success')
    expect(result.runtime.lines).toHaveLength(3)
    expect(result.runtime.lines[1].text).toContain('たぶん止まっていた')
    expect(result.runtime.revealedContradictions).toEqual([{ lineId: 'l1', evidenceId: 'e_watch' }])
  })

  it('returns failure when evidence is incorrect', () => {
    const runtime = createCourtRuntime(testimony)
    const result = evaluateContradiction({
      runtime,
      lineId: 'l1',
      evidenceId: 'e_wrong',
      contradictions: testimony.contradictions,
    })

    expect(result.status).toBe('failure')
    expect(result.penaltyCost).toBe(1)
    expect(result.hint).toBe('時計の状態に注目。')
  })
})

