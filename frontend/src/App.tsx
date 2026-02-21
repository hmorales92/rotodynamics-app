import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { UnitSystemProvider } from "./context/UnitSystemContext";
import AppLayout from "./components/layout/AppLayout";
import VibrationVectorPage from "./components/vibration-vector/VibrationVectorPage";
import BalancingPage from "./components/balancing/BalancingPage";
import CouplingPage from "./components/coupling/CouplingPage";

export default function App() {
  return (
    <UnitSystemProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/vibration-vector" element={<VibrationVectorPage />} />
            <Route path="/balancing" element={<BalancingPage />} />
            <Route path="/coupling" element={<CouplingPage />} />
            <Route path="*" element={<Navigate to="/vibration-vector" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </UnitSystemProvider>
  );
}
