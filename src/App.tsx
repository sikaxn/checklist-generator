import { useEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent, ReactNode } from "react";
import {
  FileCode2,
  FileJson,
  FilePlus2,
  Info,
  Printer,
  RotateCcw,
  Upload,
  X,
} from "lucide-react";
import { ChecklistPreview, PrintableChecklist } from "./components/ChecklistPreview";
import { EditorPanel } from "./components/EditorPanel";
import { SmallScreenDeviceModal } from "./components/SmallScreenDeviceModal";
import { createBlankChecklist } from "./data/blankChecklist";
import templatesJson from "./generated/templates.json";
import {
  buildChecklistHtml,
  cloneChecklist,
  downloadTextFile,
  isChecklistDocument,
  normalizeChecklist,
  readJsonFile,
  slugifyFilename,
  summarizeTemplate,
} from "./lib/checklistOps";
import type { ChecklistBlock, ChecklistDocument, ChecklistDropTarget, ChecklistSelection } from "./types";

const STORAGE_KEY = "checklist-generator:draft:v1";
const importedTemplates = (templatesJson as ChecklistDocument[]).map(normalizeChecklist);

interface BlockContextMenuState {
  x: number;
  y: number;
  selection: ChecklistSelection;
}

function getInitialSelection(checklist: ChecklistDocument): ChecklistSelection {
  const page = checklist.pages[0];
  const column = page.columns[0];
  return { pageId: page.id, columnId: column.id, blockId: column.blocks[0]?.id ?? null };
}

function readStoredChecklist(): ChecklistDocument | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);

    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw);
    return isChecklistDocument(parsed) ? normalizeChecklist(parsed) : null;
  } catch {
    return null;
  }
}

function getStartingChecklist(): ChecklistDocument {
  if (typeof window !== "undefined") {
    const stored = readStoredChecklist();

    if (stored) {
      return stored;
    }
  }

  return importedTemplates[0] ? cloneChecklist(importedTemplates[0]) : normalizeChecklist(createBlankChecklist());
}

function createBlockId(): string {
  return `block-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function cloneBlockWithNewIds(block: ChecklistBlock): ChecklistBlock {
  const copy = structuredClone(block);
  const applyNewIds = (candidate: ChecklistBlock) => {
    candidate.id = createBlockId();

    if (candidate.kind === "container") {
      candidate.blocks.forEach(applyNewIds);
    }
  };

  applyNewIds(copy);
  return copy;
}

function findBlockContext(checklist: ChecklistDocument, selection: ChecklistSelection) {
  const page = checklist.pages.find((candidate) => candidate.id === selection.pageId);

  if (!page) {
    return null;
  }

  const column = page.columns.find((candidate) => candidate.id === selection.columnId);

  if (!column || !selection.blockId) {
    return null;
  }

  const blockIndex = column.blocks.findIndex((candidate) => candidate.id === selection.blockId);

  if (blockIndex < 0) {
    return null;
  }

  return { page, column, block: column.blocks[blockIndex], blockIndex };
}

function Button(props: {
  label: string;
  icon: ReactNode;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" className="action-button" title={props.label} onClick={props.onClick}>
      {props.icon}
      <span>{props.children}</span>
    </button>
  );
}

function AboutDialog(props: {
  templateCount: number;
  onClose: () => void;
}) {
  return (
    <div className="modal-backdrop" role="presentation" onClick={props.onClose}>
      <section
        className="about-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="about-dialog-header">
          <h2 id="about-title">About Checklist Generator</h2>
          <button type="button" className="icon-button" aria-label="Close about dialog" onClick={props.onClose}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="about-dialog-body">
          <p>
            Checklist Generator turns structured checklist data into printable aviation checklist pages with live preview,
            data file import/export, standalone web page export, and browser Print / Save as PDF output.
          </p>
          <p>
            Template data is imported from the open source{" "}
            <a href="https://github.com/dpwiese/checklists" target="_blank" rel="noreferrer">
              dpwiese/checklists
            </a>{" "}
            repository. Thanks to that project for the checklist templates and print-oriented layout approach.
          </p>
          <p>
            Imported templates available in this build: <strong>{props.templateCount}</strong>.
          </p>
          <p className="about-disclaimer">
            Use only approved POH/AFM/supplements and current operating documents when flying.
          </p>
        </div>
      </section>
    </div>
  );
}

export default function App() {
  const [initialChecklist] = useState<ChecklistDocument>(() => getStartingChecklist());
  const [checklist, setChecklist] = useState<ChecklistDocument>(() => initialChecklist);
  const [selection, setSelection] = useState<ChecklistSelection>(() => getInitialSelection(initialChecklist));
  const [status, setStatus] = useState("Ready");
  const [showAbout, setShowAbout] = useState(false);
  const [contextMenu, setContextMenu] = useState<BlockContextMenuState | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const templateSummaries = useMemo(() => importedTemplates.map(summarizeTemplate), []);
  const contextBlock = contextMenu ? findBlockContext(checklist, contextMenu.selection) : null;

  useEffect(() => {
    const page = checklist.pages.find((candidate) => candidate.id === selection.pageId) ?? checklist.pages[0];
    const column = page.columns.find((candidate) => candidate.id === selection.columnId) ?? page.columns[0];
    const hasBlock = selection.blockId ? column.blocks.some((block) => block.id === selection.blockId) : true;

    if (page.id !== selection.pageId || column.id !== selection.columnId || !hasBlock) {
      setSelection({ pageId: page.id, columnId: column.id, blockId: column.blocks[0]?.id ?? null });
    }
  }, [checklist, selection]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(checklist));
      setStatus(`Autosaved ${new Date().toLocaleTimeString()}`);
    } catch {
      setStatus("Autosave unavailable");
    }
  }, [checklist]);

  useEffect(() => {
    if (!contextMenu) {
      return;
    }

    const closeMenu = () => setContextMenu(null);
    const closeMenuOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeMenu();
      }
    };

    window.addEventListener("click", closeMenu);
    window.addEventListener("resize", closeMenu);
    window.addEventListener("keydown", closeMenuOnEscape);

    return () => {
      window.removeEventListener("click", closeMenu);
      window.removeEventListener("resize", closeMenu);
      window.removeEventListener("keydown", closeMenuOnEscape);
    };
  }, [contextMenu]);

  function updateChecklist(mutate: (draft: ChecklistDocument) => void) {
    setChecklist((current) => {
      const draft = cloneChecklist(current);
      mutate(draft);
      return draft;
    });
  }

  function loadChecklist(next: ChecklistDocument, message: string) {
    const copy = normalizeChecklist(next);
    setChecklist(copy);
    setSelection(getInitialSelection(copy));
    setStatus(message);
  }

  function handleTemplateChange(templateId: string) {
    const template = importedTemplates.find((candidate) => candidate.id === templateId);

    if (!template) {
      return;
    }

    if (!window.confirm("Load this template and replace the current checklist?")) {
      return;
    }

    loadChecklist(template, `Loaded ${template.name}`);
  }

  function handleNewChecklist() {
    if (!window.confirm("Start a new blank checklist and replace the current draft?")) {
      return;
    }

    loadChecklist(createBlankChecklist(), "Started a blank checklist");
  }

  async function handleImportJson(file: File | undefined) {
    if (!file) {
      return;
    }

    try {
      const imported = await readJsonFile(file);

      if (!isChecklistDocument(imported)) {
        setStatus("Import failed: file is not a checklist JSON document");
        return;
      }

      loadChecklist(imported, `Imported ${file.name}`);
    } catch {
      setStatus("Import failed");
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  function exportJson() {
    const filename = `${slugifyFilename(checklist.name)}.json`;
    downloadTextFile(filename, `${JSON.stringify(checklist, null, 2)}\n`, "application/json");
    setStatus(`Exported ${filename}`);
  }

  function exportHtml() {
    const filename = `${slugifyFilename(checklist.name)}.html`;
    downloadTextFile(filename, buildChecklistHtml(checklist), "text/html");
    setStatus(`Exported ${filename}`);
  }

  function printChecklist() {
    window.print();
  }

  function openBlockMenu(event: MouseEvent, nextSelection: ChecklistSelection) {
    const menuWidth = 220;
    const menuHeight = 260;
    const x = Math.max(8, Math.min(event.clientX, window.innerWidth - menuWidth));
    const y = Math.max(8, Math.min(event.clientY, window.innerHeight - menuHeight));

    setContextMenu({ x, y, selection: nextSelection });
  }

  function moveBlockByDrag(source: ChecklistSelection, target: ChecklistDropTarget) {
    if (!source.blockId) {
      return;
    }

    let nextSelection: ChecklistSelection | null = null;

    setChecklist((current) => {
      const draft = cloneChecklist(current);
      const sourcePage = draft.pages.find((page) => page.id === source.pageId);
      const targetPage = draft.pages.find((page) => page.id === target.pageId);

      if (!sourcePage || !targetPage) {
        return current;
      }

      const sourceColumn = sourcePage.columns.find((column) => column.id === source.columnId);
      const targetColumn = targetPage.columns.find((column) => column.id === target.columnId);

      if (!sourceColumn || !targetColumn) {
        return current;
      }

      const sourceIndex = sourceColumn.blocks.findIndex((block) => block.id === source.blockId);

      if (sourceIndex < 0 || source.blockId === target.blockId) {
        return current;
      }

      const targetBlockIndex = target.blockId
        ? targetColumn.blocks.findIndex((block) => block.id === target.blockId)
        : targetColumn.blocks.length;
      let targetIndex = target.blockId && target.position === "after" ? targetBlockIndex + 1 : targetBlockIndex;

      if (targetIndex < 0) {
        targetIndex = targetColumn.blocks.length;
      }

      const [movedBlock] = sourceColumn.blocks.splice(sourceIndex, 1);

      if (sourceColumn === targetColumn && sourceIndex < targetIndex) {
        targetIndex -= 1;
      }

      targetColumn.blocks.splice(targetIndex, 0, movedBlock);
      nextSelection = { pageId: target.pageId, columnId: target.columnId, blockId: movedBlock.id };
      return draft;
    });

    if (nextSelection) {
      setSelection(nextSelection);
      setStatus("Moved block");
    }
  }

  function duplicateContextBlock() {
    if (!contextMenu) {
      return;
    }

    let nextSelection: ChecklistSelection | null = null;

    setChecklist((current) => {
      const draft = cloneChecklist(current);
      const context = findBlockContext(draft, contextMenu.selection);

      if (!context) {
        return current;
      }

      const copy = cloneBlockWithNewIds(context.block);
      context.column.blocks.splice(context.blockIndex + 1, 0, copy);
      nextSelection = { ...contextMenu.selection, blockId: copy.id };
      return draft;
    });

    if (nextSelection) {
      setSelection(nextSelection);
      setStatus("Duplicated block");
    }

    setContextMenu(null);
  }

  function moveContextBlock(direction: -1 | 1) {
    if (!contextMenu) {
      return;
    }

    let nextSelection: ChecklistSelection | null = null;

    setChecklist((current) => {
      const draft = cloneChecklist(current);
      const context = findBlockContext(draft, contextMenu.selection);
      const targetIndex = context ? context.blockIndex + direction : -1;

      if (!context || targetIndex < 0 || targetIndex >= context.column.blocks.length) {
        return current;
      }

      const [movedBlock] = context.column.blocks.splice(context.blockIndex, 1);
      context.column.blocks.splice(targetIndex, 0, movedBlock);
      nextSelection = { ...contextMenu.selection, blockId: movedBlock.id };
      return draft;
    });

    if (nextSelection) {
      setSelection(nextSelection);
      setStatus(direction < 0 ? "Moved block up" : "Moved block down");
    }

    setContextMenu(null);
  }

  function toggleContextBlockVisibility() {
    if (!contextMenu) {
      return;
    }

    let hidden = false;

    setChecklist((current) => {
      const draft = cloneChecklist(current);
      const context = findBlockContext(draft, contextMenu.selection);

      if (!context) {
        return current;
      }

      context.block.hidden = !context.block.hidden || undefined;
      hidden = Boolean(context.block.hidden);
      return draft;
    });

    setSelection(contextMenu.selection);
    setStatus(hidden ? "Hid block" : "Showed block");
    setContextMenu(null);
  }

  function deleteContextBlock() {
    if (!contextMenu) {
      return;
    }

    let fallbackSelection: ChecklistSelection | null = null;

    setChecklist((current) => {
      const draft = cloneChecklist(current);
      const context = findBlockContext(draft, contextMenu.selection);

      if (!context) {
        return current;
      }

      context.column.blocks.splice(context.blockIndex, 1);
      const fallbackBlock = context.column.blocks[context.blockIndex] ?? context.column.blocks[context.blockIndex - 1] ?? null;
      fallbackSelection = {
        pageId: contextMenu.selection.pageId,
        columnId: contextMenu.selection.columnId,
        blockId: fallbackBlock?.id ?? null,
      };
      return draft;
    });

    if (fallbackSelection) {
      setSelection(fallbackSelection);
    }

    setStatus("Deleted block");
    setContextMenu(null);
  }

  return (
    <>
      <div className="app-shell">
        <header className="topbar">
          <div className="brand">
            <h1>Checklist Generator</h1>
          </div>
          <div className="topbar-actions">
            <select
              className="template-select"
              defaultValue=""
              title="Load template"
              onChange={(event) => {
                handleTemplateChange(event.target.value);
                event.target.value = "";
              }}
            >
              <option value="">Load template</option>
              {templateSummaries.map((template) => (
                <option key={template.id} value={template.id}>
                  {template.name} ({template.pages} pages)
                </option>
              ))}
            </select>
            <Button label="New blank checklist" icon={<FilePlus2 size={17} aria-hidden="true" />} onClick={handleNewChecklist}>
              New
            </Button>
            <Button label="Import data file" icon={<Upload size={17} aria-hidden="true" />} onClick={() => fileInputRef.current?.click()}>
              Import
            </Button>
            <Button label="Export data file" icon={<FileJson size={17} aria-hidden="true" />} onClick={exportJson}>
              Data
            </Button>
            <Button label="Export web page" icon={<FileCode2 size={17} aria-hidden="true" />} onClick={exportHtml}>
              Web Page
            </Button>
            <Button label="Print or save PDF" icon={<Printer size={17} aria-hidden="true" />} onClick={printChecklist}>
              Print
            </Button>
            <Button label="About" icon={<Info size={17} aria-hidden="true" />} onClick={() => setShowAbout(true)}>
              About
            </Button>
          </div>
          <input
            ref={fileInputRef}
            className="visually-hidden"
            type="file"
            accept="application/json,.json"
            onChange={(event) => void handleImportJson(event.target.files?.[0])}
          />
        </header>

        <div className="status-row">
          <span>{status}</span>
          <button
            type="button"
            className="text-button"
            onClick={() => {
              window.localStorage.removeItem(STORAGE_KEY);
              setStatus("Local draft cleared");
            }}
          >
            <RotateCcw size={15} aria-hidden="true" />
            <span>Forget draft</span>
          </button>
        </div>

        <div className="workspace">
          <EditorPanel
            checklist={checklist}
            selection={selection}
            updateChecklist={updateChecklist}
            onSelectionChange={setSelection}
          />
          <main className="preview-shell">
            <div className="preview-toolbar">
              <div>
                <strong>{checklist.name}</strong>
                <span>{checklist.pages.length} page(s)</span>
              </div>
            </div>
            <ChecklistPreview
              checklist={checklist}
              selection={selection}
              onSelect={setSelection}
              onMoveBlock={moveBlockByDrag}
              onBlockContextMenu={openBlockMenu}
            />
          </main>
        </div>

        {showAbout ? <AboutDialog templateCount={templateSummaries.length} onClose={() => setShowAbout(false)} /> : null}
        {contextMenu && contextBlock ? (
          <div
            className="context-menu"
            style={{ left: contextMenu.x, top: contextMenu.y }}
            role="menu"
            aria-label="Checklist block actions"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setSelection(contextMenu.selection);
                setContextMenu(null);
              }}
            >
              Edit
            </button>
            <button type="button" role="menuitem" onClick={duplicateContextBlock}>
              Duplicate
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={contextBlock.blockIndex <= 0}
              onClick={() => moveContextBlock(-1)}
            >
              Move Up
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={contextBlock.blockIndex >= contextBlock.column.blocks.length - 1}
              onClick={() => moveContextBlock(1)}
            >
              Move Down
            </button>
            <button type="button" role="menuitem" onClick={toggleContextBlockVisibility}>
              {contextBlock.block.hidden ? "Show" : "Hide"}
            </button>
            <button type="button" role="menuitem" className="context-menu-danger" onClick={deleteContextBlock}>
              Delete
            </button>
          </div>
        ) : null}
        <SmallScreenDeviceModal />
      </div>

      <div className="print-only">
        <PrintableChecklist checklist={checklist} />
      </div>
    </>
  );
}
