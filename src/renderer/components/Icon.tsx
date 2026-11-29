import type { ImgHTMLAttributes } from 'react'

import appCalendar from '../assets/icons/app-calendar-reminder.svg'
import calendarCheck from '../assets/icons/calendar-check-thin.svg'
import calendarMark from '../assets/icons/calendar-mark-date.svg'
import calendarNote from '../assets/icons/calendar-note-date.svg'
import gear from '../assets/icons/gear-thin.svg'
import plus from '../assets/icons/plus-thin.svg'
import archive from '../assets/icons/archive-thin.svg'
import alarm from '../assets/icons/alarm-thin.svg'

const icons = {
  app: appCalendar,
  check: calendarCheck,
  mark: calendarMark,
  note: calendarNote,
  settings: gear,
  plus,
  archive,
  alarm
} as const

export type IconName = keyof typeof icons

interface Props extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt'> {
  name: IconName
  alt?: string
  size?: number
}

export function Icon({ name, alt = '', size = 20, className = '', style, ...rest }: Props): JSX.Element {
  return (
    <img
      src={icons[name]}
      alt={alt}
      className={`icon ${className}`.trim()}
      width={size}
      height={size}
      draggable={false}
      style={style}
      {...rest}
    />
  )
}