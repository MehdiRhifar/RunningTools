import { useState } from 'react'

function load(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

// State kept on this device between visits. Stored data may be missing or
// altered, so each caller says how to turn it back into a valid value.
export function useSaved<T>(key: string, restore: (saved: unknown) => T) {
  const [value, setValue] = useState(() => restore(load(key)))
  function save(next: T) {
    setValue(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      // Storage unavailable (private browsing): only this visit remembers.
    }
  }
  return [value, save] as const
}
