import { Time } from '../interface/Time.tsx'

export function totalMillisecondsToTime(totalMilliseconds: number): Time {
  if (!Number.isFinite(totalMilliseconds) || totalMilliseconds < 0)
    totalMilliseconds = 0
  if (totalMilliseconds >= 360_000_000) {
    // inf ou sup au min/max (converti en ms)
    return {
      hours: 99,
      minutes: 59,
      seconds: 59,
      milliseconds: 999, // Correction: 999 ms max (pas 99)
    }
  }

  const hours = Math.floor(totalMilliseconds / 3_600_000)
  const remainderAfterHours = totalMilliseconds % 3_600_000
  const minutes = Math.floor(remainderAfterHours / 60_000)
  const remainderAfterMinutes = remainderAfterHours % 60_000
  const seconds = Math.floor(remainderAfterMinutes / 1_000)
  const milliseconds = remainderAfterMinutes % 1_000

  return {
    hours: hours,
    minutes: minutes,
    seconds: seconds,
    milliseconds: milliseconds,
  }
}
