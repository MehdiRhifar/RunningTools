import './App.css'
import { Navigate, Route, Routes } from 'react-router-dom'
import { InstallPrompt } from './component/InstallPrompt.tsx'
import { NavBar } from './component/NavBar/NavBar.tsx'
import { MillisecondsProvider } from './contexts/MillisecondsContext.tsx'
import { AllInOnePacePage } from './page/AllInOnePage/AllInOnePacePage.tsx'
import { restoreCalculation } from './page/AllInOnePage/calculator.ts'
import { BaremePage } from './page/BaremePage/BaremePage.tsx'
import { EquivalentPage } from './page/EquivalentPage/EquivalentPage.tsx'
import PageNotFound from './page/PageNotFound.tsx'
import { useSaved } from './Utils/useSaved.ts'

function App() {
  const [calculation, setCalculation] = useSaved(
    'calculation',
    restoreCalculation
  )
  return (
    <MillisecondsProvider>
      <NavBar />
      <Routes>
        <Route
          path="/"
          element={
            <AllInOnePacePage
              calculation={calculation}
              onChange={setCalculation}
            />
          }
        />
        <Route path="/PaceToTime" element={<Navigate to="/" replace />} />
        <Route path="/distance" element={<Navigate to="/" replace />} />
        <Route
          path="/equivalent"
          element={
            <EquivalentPage
              run={calculation.run}
              onChange={(run) => setCalculation({ run, target: 'pace' })}
            />
          }
        />
        <Route path="/bareme" element={<BaremePage />} />
        <Route path="*" element={<PageNotFound />} />
      </Routes>
      <InstallPrompt />
    </MillisecondsProvider>
  )
}

export default App
