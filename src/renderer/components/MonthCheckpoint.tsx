import { formatMonthLabel } from '@shared/perimeter'
import { Icon } from './Icon'

interface Props {
  completed: boolean
  onToggle: () => void
  disabled?: boolean
}

export function MonthCheckpoint({ completed, onToggle, disabled }: Props): JSX.Element {
  const label = formatMonthLabel()

  return (
    <label className={`checkpoint ${completed ? 'checkpoint--done' : ''}`}>
      <input
        type="checkbox"
        checked={completed}
        onChange={onToggle}
        disabled={disabled}
      />
      <Icon name="check" size={18} className="icon--ui" alt="" />
      <span>{completed ? `Выполнено в ${label}` : `Сделать в ${label}`}</span>
    </label>
  )
}