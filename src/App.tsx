import { useEffect, useState } from "react";
import type { AppState, AssistantMode, Block, NoteView, Page } from "./types";
import { createPage, emptyBlock, loadState, saveState, uid } from "./storage";
import Sidebar from "./components/Sidebar";
import Editor from "./components/Editor";
import Home from "./components/Home";
import AssistantPanel from "./components/AssistantPanel";
import Icon from "./components/Icon";
import type { AssistantAction, BlockInput } from "./ai/assistant";
import {
  type DirHandle,
  listFiles,
  pickDirectory,
  readFile,
  writeFile,
} from "./fs/fileSystem";
import "./App.css";

export interface ActionResult {
  ok: boolean;
  detail: string;
  fileContent?: string;
}

function toBlocks(inputs?: BlockInput[]): Block[] {
  if (!inputs || inputs.length === 0) return [emptyBlock()];
  return inputs.map((b) => ({
    id: uid(),
    type: b.type,
    content: b.content ?? "",
    checked: b.type === "todo" ? !!b.checked : undefined,
  }));
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [dirHandle, setDirHandle] = useState<DirHandle | null>(null);
  const [files, setFiles] = useState<string[] | null>(null);
  const [route, setRoute] = useState<"home" | "editor">("home");
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    document.documentElement.dataset.theme = state.theme;
  }, [state.theme]);

  const activePage =
    state.pages.find((p) => p.id === state.activePageId) ??
    state.pages[0] ??
    null;

  const updatePage = (updater: (page: Page) => Page) => {
    if (!activePage) return;
    setState((s) => ({
      ...s,
      pages: s.pages.map((p) => (p.id === activePage.id ? updater(p) : p)),
    }));
  };

  const createNewPage = () => {
    const page = createPage();
    setState((s) => ({ ...s, pages: [page, ...s.pages], activePageId: page.id }));
    setRoute("editor");
    setNavOpen(false);
  };

  const openPage = (id: string) => {
    setState((s) => ({ ...s, activePageId: id }));
    setRoute("editor");
    setNavOpen(false);
  };

  const goHome = () => {
    setRoute("home");
    setNavOpen(false);
  };

  const deletePage = (id: string) => {
    setState((s) => {
      const pages = s.pages.filter((p) => p.id !== id);
      const finalPages = pages.length ? pages : [createPage()];
      return {
        ...s,
        pages: finalPages,
        activePageId:
          s.activePageId === id ? finalPages[0].id : s.activePageId,
      };
    });
  };

  const connectFolder = async () => {
    try {
      const handle = await pickDirectory();
      if (!handle) return;
      setDirHandle(handle);
      setFiles(await listFiles(handle));
    } catch {
      /* user cancelled the picker */
    }
  };

  const refreshFiles = async (handle: DirHandle) => {
    try {
      setFiles(await listFiles(handle));
    } catch {
      /* ignore */
    }
  };

  const executeAction = async (
    action: AssistantAction
  ): Promise<ActionResult> => {
    switch (action.type) {
      case "create_page": {
        const page = createPage({
          title: action.title ?? "",
          icon: action.icon || "📄",
          blocks: toBlocks(action.blocks),
        });
        setState((s) => ({
          ...s,
          pages: [page, ...s.pages],
          activePageId: page.id,
        }));
        return { ok: true, detail: `Створено сторінку «${page.title}»` };
      }
      case "update_page_title": {
        setState((s) => ({
          ...s,
          pages: s.pages.map((p) =>
            p.id === action.pageId ? { ...p, title: action.title } : p
          ),
        }));
        return { ok: true, detail: `Перейменовано на «${action.title}»` };
      }
      case "set_page_icon": {
        setState((s) => ({
          ...s,
          pages: s.pages.map((p) =>
            p.id === action.pageId ? { ...p, icon: action.icon } : p
          ),
        }));
        return { ok: true, detail: `Іконку змінено на ${action.icon}` };
      }
      case "append_blocks": {
        const newBlocks = toBlocks(action.blocks);
        setState((s) => ({
          ...s,
          pages: s.pages.map((p) =>
            p.id === action.pageId
              ? { ...p, blocks: [...p.blocks, ...newBlocks], updatedAt: Date.now() }
              : p
          ),
        }));
        return { ok: true, detail: `Додано ${newBlocks.length} блок(и)` };
      }
      case "replace_blocks": {
        const newBlocks = toBlocks(action.blocks);
        setState((s) => ({
          ...s,
          pages: s.pages.map((p) =>
            p.id === action.pageId
              ? { ...p, blocks: newBlocks, updatedAt: Date.now() }
              : p
          ),
        }));
        return { ok: true, detail: `Оновлено вміст сторінки` };
      }
      case "delete_page": {
        deletePage(action.pageId);
        return { ok: true, detail: `Сторінку видалено` };
      }
      case "create_code_note": {
        const blocks: Block[] = [];
        if (action.language) {
          blocks.push({
            id: uid(),
            type: "text",
            content: `Мова: ${action.language}`,
          });
        }
        blocks.push({ id: uid(), type: "code", content: action.code });
        const page = createPage({
          title: action.title || "Згенерований код",
          icon: "💻",
          blocks,
        });
        setState((s) => ({
          ...s,
          pages: [page, ...s.pages],
          activePageId: page.id,
        }));
        return { ok: true, detail: `Створено код-нотатку «${page.title}»` };
      }
      case "read_file": {
        if (!dirHandle) return { ok: false, detail: "Папку не підключено" };
        try {
          const content = await readFile(dirHandle, action.path);
          return { ok: true, detail: `Прочитано ${action.path}`, fileContent: content };
        } catch (e) {
          return { ok: false, detail: `Помилка читання ${action.path}: ${String(e)}` };
        }
      }
      case "write_file": {
        if (!dirHandle) return { ok: false, detail: "Папку не підключено" };
        try {
          await writeFile(dirHandle, action.path, action.content);
          await refreshFiles(dirHandle);
          return { ok: true, detail: `Записано ${action.path}` };
        } catch (e) {
          return { ok: false, detail: `Помилка запису ${action.path}: ${String(e)}` };
        }
      }
      default:
        return { ok: false, detail: "Невідома дія" };
    }
  };

  const setNoteView = (view: NoteView) =>
    setState((s) => ({ ...s, noteView: view }));

  const setAssistantMode = (mode: AssistantMode) =>
    setState((s) => ({ ...s, assistantMode: mode }));

  return (
    <div className={"app" + (navOpen ? " nav-open" : "")}>
      <div className="topbar">
        <button
          className="nav-toggle"
          onClick={() => setNavOpen((v) => !v)}
          title="Меню"
        >
          <Icon name="menu" size={20} />
        </button>
        <span className="topbar-title">
          {route === "home" ? "Усі нотатки" : activePage?.title || "Без назви"}
        </span>
        <button
          className="topbar-ai"
          onClick={() => setAssistantOpen(true)}
          title="ШІ-асистент"
        >
          <Icon name="sparkles" size={18} />
        </button>
      </div>

      <div
        className="nav-scrim"
        onClick={() => setNavOpen(false)}
        aria-hidden="true"
      />

      <Sidebar
        pages={state.pages}
        activeId={route === "editor" ? activePage?.id ?? null : null}
        isHome={route === "home"}
        theme={state.theme}
        onGoHome={goHome}
        onSelect={openPage}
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
        {route === "home" ? (
          <Home
            pages={state.pages}
            view={state.noteView}
            onChangeView={setNoteView}
            onOpen={openPage}
            onCreate={createNewPage}
            onDelete={deletePage}
            onOpenAssistant={() => setAssistantOpen(true)}
          />
        ) : activePage ? (
          <Editor key={activePage.id} page={activePage} onUpdate={updatePage} />
        ) : (
          <div className="empty-state">Створи свою першу сторінку</div>
        )}
      </main>

      {!assistantOpen && (
        <button
          className="assistant-fab"
          onClick={() => setAssistantOpen(true)}
          title="ШІ-асистент"
        >
          <Icon name="sparkles" size={22} />
        </button>
      )}

      <AssistantPanel
        open={assistantOpen}
        mode={state.assistantMode}
        onChangeMode={setAssistantMode}
        activePage={route === "editor" ? activePage : null}
        onClose={() => setAssistantOpen(false)}
        pages={state.pages}
        files={files}
        folderConnected={!!dirHandle}
        folderName={dirHandle?.name ?? null}
        onConnectFolder={connectFolder}
        executeAction={executeAction}
      />
    </div>
  );
}
