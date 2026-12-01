import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ApiStatusProvider } from './context/ApiStatusContext';
import { MainLayout } from './layouts/MainLayout';
import { Comparison } from './pages/Comparison';
import { Dashboard } from './pages/Dashboard';
import { Fleet } from './pages/Fleet';
import { MathematicalModel } from './pages/MathematicalModel';
import { Optimization } from './pages/Optimization';
import { RoutesPage } from './pages/Routes';
import { Simulator } from './pages/Simulator';
import { StudyInfo } from './pages/StudyInfo';

export function App() {
  return (
    <ApiStatusProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<MainLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="/modelo-matematico" element={<MathematicalModel />} />
            <Route path="/optimizacion" element={<Optimization />} />
            <Route path="/simulador" element={<Simulator />} />
            <Route path="/comparacion" element={<Comparison />} />
            <Route path="/rutas-franjas" element={<RoutesPage />} />
            <Route path="/flota" element={<Fleet />} />
            <Route path="/informacion-estudio" element={<StudyInfo />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ApiStatusProvider>
  );
}

export default App;
