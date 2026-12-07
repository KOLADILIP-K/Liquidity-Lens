import "@/App.css";
import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider } from "@/lib/authContext";
import { AuthModal } from "@/components/auth/AuthModal";
import { InstrumentProvider } from "@/lib/instrumentContext";
import { QuotesProvider } from "@/lib/quotesContext";
import LandingPage from "@/pages/LandingPage";
import LiquidityZonesPage from "@/pages/LiquidityZonesPage";
import UsersDbPage from "@/pages/UsersDbPage";

function App() {
  return (
    <HashRouter>
      <AuthProvider>
        <InstrumentProvider>
          <QuotesProvider>
            <Toaster theme="dark" position="bottom-right" />
            <AuthModal />
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/liquidity-zones" element={<LiquidityZonesPage />} />
              <Route path="/users" element={<UsersDbPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </QuotesProvider>
        </InstrumentProvider>
      </AuthProvider>
    </HashRouter>
  );
}

export default App;
