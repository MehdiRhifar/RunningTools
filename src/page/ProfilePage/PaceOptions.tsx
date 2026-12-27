import { decimal, paceLabel } from '../AllInOnePage/calculator.ts'
import { Paces, savedPaces } from './paces.ts'

type OptionsProps = { paces: Paces; speed?: boolean }

// The runner's paces, as the choices of a list.
export function PaceOptions({ paces, speed }: OptionsProps) {
  return savedPaces(paces).map(({ id, label, pace }) => (
    <option key={id} value={id}>
      {label} : {speed ? decimal(3600 / pace, 1) : paceLabel(pace, false)}
    </option>
  ))
}
