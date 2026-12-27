export interface Time {
  hours: number
  minutes: number
  seconds: number
  milliseconds: number
}

export function timeToTotalMilliseconds(time: Time) {
  return (
    time.hours * 3_600_000 +
    time.minutes * 60_000 +
    time.seconds * 1000 +
    time.milliseconds
  )
}
