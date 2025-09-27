interface PenaltyMeterProps {
  current: number
  max: number
}

export const PenaltyMeter = ({ current, max }: PenaltyMeterProps) => {
  const segments = Array.from({ length: max })
  return (
    <div className="penalty-meter" aria-label={`残りチャンス ${current} / ${max}`}>
      {segments.map((_, index) => {
        const filled = index < current
        return (
          <span
            key={index}
            className={`penalty-segment ${filled ? 'filled' : 'empty'}`}
            role="presentation"
          />
        )
      })}
    </div>
  )
}

