import { useEffect, useMemo, useState } from 'react'

interface TypewriterTextProps {
  text: string
  speed?: number
  instant?: boolean
  onComplete?: () => void
  className?: string
}

const DEFAULT_SPEED = 18

export const TypewriterText = ({
  text,
  speed = DEFAULT_SPEED,
  instant = false,
  onComplete,
  className,
}: TypewriterTextProps) => {
  const [visibleLength, setVisibleLength] = useState(instant ? text.length : 0)

  useEffect(() => {
    if (instant) {
      setVisibleLength(text.length)
      onComplete?.()
      return
    }
    setVisibleLength(0)
    if (!text.length) {
      onComplete?.()
      return
    }
    let frame: number
    let current = 0
    const interval = () => {
      current += 1
      setVisibleLength(current)
      if (current >= text.length) {
        onComplete?.()
      } else {
        frame = window.setTimeout(interval, Math.max(10, speed))
      }
    }
    frame = window.setTimeout(interval, Math.max(10, speed))
    return () => window.clearTimeout(frame)
  }, [text, speed, instant, onComplete])

  const rendered = useMemo(() => text.slice(0, visibleLength), [text, visibleLength])

  return (
    <p className={className} style={{ whiteSpace: 'pre-wrap', margin: 0 }}>
      {rendered}
    </p>
  )
}

