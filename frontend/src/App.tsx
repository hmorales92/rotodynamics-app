import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { UnitSystemProvider } from "./context/UnitSystemContext";
import AppLayout from "./components/layout/AppLayout";
import VibrationVectorPage from "./components/vibration-vector/VibrationVectorPage";

export default function App() {
  return (
    <UnitSystemProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/vibration-vector" element={<VibrationVectorPage />} />
            <Route path="*" element={<Navigate to="/vibration-vector" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </UnitSystemProvider>
  );
}
