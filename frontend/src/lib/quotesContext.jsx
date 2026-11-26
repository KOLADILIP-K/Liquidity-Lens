import { createContext, useContext, useEffect, useState, useCallback } from "react";

const API = process.env.REACT_APP_BACKEND_URL;

const QuotesContext = createContext({
  quotes: {},
  categories: {},
  updatedAt: null,
});

export const QuotesProvider = ({ children }) => {
  const [quotes, setQuotes] = useState({});
  const [categories, setCategories] = useState({});
  const [updatedAt, setUpdatedAt] = useState(null);

  const load = useCallback(async () => {
    try {
      const [qRes, sRes] = await Promise.all([
        fetch(`${API}/api/market/quotes`),
        fetch(`${API}/api/market/status`),
      ]);
      if (qRes.ok) {
        const q = await qRes.json();
        setQuotes(q.quotes || {});
        setUpdatedAt(q.updatedAt || null);
      }
      if (sRes.ok) {
        const s = await sRes.json();
        setCategories(s.categories || {});
      }
    } catch {
      /* backend unreachable — surfaces stay in simulated mode */
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, 30000);
    return () => clearInterval(id);
  }, [load]);

  return (
    <QuotesContext.Provider value={{ quotes, categories, updatedAt }}>
      {children}
    </QuotesContext.Provider>
  );
};

export const useQuotes = () => useContext(QuotesContext);

export const signedPct = (v) => `${v >= 0 ? "+" : ""}${Number(v).toFixed(2)}%`;

// Merge a live quote into a card/detail shape when one exists.
export const applyLiveQuote = (detail, quote, formatFn) => {
  if (!detail) return detail;
  if (!quote || quote.price == null) return detail;
  return {
    ...detail,
    price: formatFn(quote.price),
    change: quote.changePct != null ? signedPct(quote.changePct) : detail.change,
    positive: quote.changePct != null ? quote.changePct >= 0 : detail.positive,
    state: quote.state || "live",
  };
};
