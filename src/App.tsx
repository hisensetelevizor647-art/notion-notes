import { useEffect, useState } from "react";
import type { AppState, Page } from "./types";
import { createPage, loadState, saveState } from "./storage";
import Sidebar from "./components/Sidebar";
import Editor from "./components/Editor";
import "./App.css";

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    document.documentElement.dataset.theme = state.theme;
  }, [state.theme]);

  const activePage =
    state.pages.find((p) => p.id === state.activePageId) ?? state.pages[0] ?? null;

  const updatePage = (updater: (page: Page) => Page) => {
    if (!activePage) return;
    setState((s) => ({
      ...s,
      pages: s.pages.map((p) => (p.id === activePage.id ? updater(p) : p)),
    }));
  };

  const createNewPage = () => {
    const page = createPage();
    setState((s) => ({
      ...s,
      pages: [page, ...s.pages],
      activePageId: page.id,
    }));
  };

  const deletePage = (id: string) => {
    setState((s) => {
      const pages = s.pages.filter((p) => p.id !== id);
      const fallback = pages.length ? pages[0] : createPage();
      const finalPages = pages.length ? pages : [fallback];
      return {
        ...s,
        pages: finalPages,
        activePageId:
          s.activePageId === id ? finalPages[0].id : s.activePageId,
      };
    });
  };

  return (
    <div className="app">
      <Sidebar
        pages={state.pages}
        activeId={activePage?.id ?? null}
        theme={state.theme}
        onSelect={(id) => setState((s) => ({ ...s, activePageId: id }))}
        onCreate={createNewPage}
        onDelete={deletePage}
        onToggleTheme={() =>
          setState((s) => ({
            ...s,
            theme: s.theme === "light" ? "dark" : "light",
          }))
        }
      />
      <main className="main">
        {activePage ? (
          <Editor key={activePage.id} page={activePage} onUpdate={updatePage} />
        ) : (
          <div className="empty-state">Створи свою першу сторінку</div>
        )}
      </main>
    </div>
  );
}
