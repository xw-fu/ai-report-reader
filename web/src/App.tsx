import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { BrowserRouter, Routes, Route, useNavigate, useLocation } from "react-router-dom";
import { AppShell } from "./shell/AppShell";
import { HomeView } from "./views/HomeView";
import { BrowseView } from "./views/BrowseView";
import { FocusView } from "./views/FocusView";
import { SettingsView } from "./views/SettingsView";
import { CommandPalette } from "./palette/CommandPalette";
import { useReports } from "./hooks/useReports";

interface SourceContextType {
  selectedSourceId: string | null;
  setSelectedSourceId: (id: string | null) => void;
}

const SourceContext = createContext<SourceContextType>({
  selectedSourceId: null,
  setSelectedSourceId: () => {},
});

export function useSelectedSource() {
  return useContext(SourceContext);
}

function SourceProvider({ children }: { children: ReactNode }) {
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(() => {
    return localStorage.getItem("selectedSourceId");
  });

  const setSource = (id: string | null) => {
    setSelectedSourceId(id);
    if (id) {
      localStorage.setItem("selectedSourceId", id);
    } else {
      localStorage.removeItem("selectedSourceId");
    }
  };

  return (
    <SourceContext.Provider value={{ selectedSourceId, setSelectedSourceId: setSource }}>
      {children}
    </SourceContext.Provider>
  );
}

function ShellWithHotkeys() {
  const navigate = useNavigate();
  const location = useLocation();
  const { selectedSourceId } = useSelectedSource();
  const { reports } = useReports(selectedSourceId);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey;
      if (meta && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
        return;
      }
      if (meta && e.key === "\\") {
        e.preventDefault();
        const m = location.pathname.match(/^\/r\/([^/]+)/);
        if (m) {
          // Focus → Browse: use ?from or default
          const params = new URLSearchParams(location.search);
          const back = params.get("from") ?? "/all";
          navigate(decodeURIComponent(back));
        } else {
          // Browse (or anywhere with a selected report) → Focus
          const browseMatch = location.pathname.match(/^\/(?:all|pinned|recent|folder\/[^/]+)\/([^/]+)$/);
          if (browseMatch) {
            const id = browseMatch[1];
            const from = encodeURIComponent(location.pathname.replace(/\/[^/]+$/, "") + location.search);
            navigate(`/r/${id}?from=${from}`);
          }
        }
        return;
      }
      if (e.key === "Escape" && !paletteOpen && location.pathname.startsWith("/r/")) {
        e.preventDefault();
        const params = new URLSearchParams(location.search);
        const back = params.get("from") ?? "/all";
        navigate(decodeURIComponent(back));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate, location.pathname, location.search, paletteOpen]);

  return (
    <>
      <AppShell onOpenPalette={() => setPaletteOpen(true)} />
      <CommandPalette
        open={paletteOpen}
        reports={reports}
        onClose={() => setPaletteOpen(false)}
        onSelect={(r) => {
          setPaletteOpen(false);
          // Stay in Focus when already focused; otherwise open the picked report
          // in Browse, scoped to its own folder so it's actually visible in the
          // sidebar list. Reports in the root folder go to /all.
          if (location.pathname.startsWith("/r/")) {
            navigate(`/r/${r.id}`);
          } else if (r.folder) {
            navigate(`/folder/${encodeURIComponent(r.folder)}/${r.id}`);
          } else {
            navigate(`/all/${r.id}`);
          }
        }}
      />
    </>
  );
}

export default function App() {
  return (
    <SourceProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<ShellWithHotkeys />}>
            <Route path="/" element={<HomeView />} />
            <Route path="/all" element={<BrowseView scope="all" />} />
            <Route path="/all/:id" element={<BrowseView scope="all" />} />
            <Route path="/folder/:name" element={<BrowseView scope="folder" />} />
            <Route path="/folder/:name/:id" element={<BrowseView scope="folder" />} />
            <Route path="/pinned" element={<BrowseView scope="pinned" />} />
            <Route path="/pinned/:id" element={<BrowseView scope="pinned" />} />
            <Route path="/recent" element={<BrowseView scope="recent" />} />
            <Route path="/recent/:id" element={<BrowseView scope="recent" />} />
            <Route path="/r/:id" element={<FocusView />} />
            <Route path="/settings" element={<SettingsView />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </SourceProvider>
  );
}
