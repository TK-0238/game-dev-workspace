import type { CourtRuntime, TestimonyDefinition } from '@core'

export const createCourtRuntime = (testimony: TestimonyDefinition): CourtRuntime => ({
  testimonyId: testimony.id,
  lines: testimony.lines.map((line) => ({ ...line })),
  currentLineIndex: 0,
  pressedLines: {},
  revealedContradictions: [],
  dynamicLineCounter: 0,
})

export const setCurrentLineById = (runtime: CourtRuntime, lineId: string): CourtRuntime => {
  const index = runtime.lines.findIndex((line) => line.id === lineId)
  if (index < 0) return runtime
  return {
    ...runtime,
    currentLineIndex: index,
  }
}

export const moveLineIndex = (runtime: CourtRuntime, delta: number): CourtRuntime => {
  const nextIndex = Math.min(Math.max(runtime.currentLineIndex + delta, 0), runtime.lines.length - 1)
  if (nextIndex === runtime.currentLineIndex) return runtime
  return {
    ...runtime,
    currentLineIndex: nextIndex,
  }
}

export const markPressed = (runtime: CourtRuntime, lineId: string): CourtRuntime => ({
  ...runtime,
  pressedLines: {
    ...runtime.pressedLines,
    [lineId]: true,
  },
})

