import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { InstrumentProvider } from "@/lib/instrumentContext";
import { QuotesProvider } from "@/lib/quotesContext";
import LandingPage from "@/pages/LandingPage";
import LiquidityZonesPage from "@/pages/LiquidityZonesPage";

function App() {
  return (
    <BrowserRouter>
      <InstrumentProvider>
        <QuotesProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/liquidity-zones" element={<LiquidityZonesPage />} />
          </Routes>
        </QuotesProvider>
      </InstrumentProvider>
    </BrowserRouter>
  );
}

export default App;
