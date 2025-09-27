import { TypewriterText } from './TypewriterText'

interface DialogueBoxProps {
  speaker?: string
  text: string
  instant?: boolean
  onComplete?: () => void
  hint?: string
  speed?: number
  textClassName?: string
}

export const DialogueBox = ({ speaker, text, instant, onComplete, hint, speed, textClassName }: DialogueBoxProps) => (
  <div className="dialogue-box" aria-live="polite">
    {speaker && <div className="dialogue-speaker">{speaker}</div>}
    <TypewriterText text={text} instant={instant} onComplete={onComplete} speed={speed} className={textClassName} />
    {hint && <div className="hint-banner" style={{ marginTop: '0.75rem' }}>{hint}</div>}
  </div>
)
