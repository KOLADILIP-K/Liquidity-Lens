import { createContext, useContext, useState, useCallback } from "react";

const InstrumentContext = createContext(null);

const FAV_KEY = "ll-favorites";
const RECENT_KEY = "ll-recents";

const readList = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key) || "[]");
  } catch {
    return [];
  }
};

export const InstrumentProvider = ({ children }) => {
  const [symbol, setSymbolState] = useState("NIFTY 50");
  const [favorites, setFavorites] = useState(() => readList(FAV_KEY));
  const [recents, setRecents] = useState(() => readList(RECENT_KEY));

  const setSymbol = useCallback((s) => {
    setSymbolState(s);
    setRecents((r) => {
      const next = [s, ...r.filter((x) => x !== s)].slice(0, 8);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  }, []);

  const toggleFavorite = useCallback((s) => {
    setFavorites((f) => {
      const next = f.includes(s) ? f.filter((x) => x !== s) : [...f, s];
      try {
        localStorage.setItem(FAV_KEY, JSON.stringify(next));
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  }, []);

  return (
    <InstrumentContext.Provider
      value={{ symbol, setSymbol, favorites, toggleFavorite, recents }}
    >
      {children}
    </InstrumentContext.Provider>
  );
};

export const useInstrument = () => useContext(InstrumentContext);
