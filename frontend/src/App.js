import "@/App.css";
import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { InstrumentProvider } from "@/lib/instrumentContext";
import { QuotesProvider } from "@/lib/quotesContext";
import LandingPage from "@/pages/LandingPage";
import LiquidityZonesPage from "@/pages/LiquidityZonesPage";

function App() {
  return (
    <HashRouter>
      <InstrumentProvider>
        <QuotesProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/liquidity-zones" element={<LiquidityZonesPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </QuotesProvider>
      </InstrumentProvider>
    </HashRouter>
  );
}

export default App;
