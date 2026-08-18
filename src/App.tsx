import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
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
import type { ChecklistDocument, ChecklistSelection } from "./types";

const STORAGE_KEY = "checklist-generator:draft:v1";
const importedTemplates = (templatesJson as ChecklistDocument[]).map(normalizeChecklist);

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
            JSON import/export, standalone HTML export, and browser Print / Save as PDF output.
          </p>
          <p>
            Template data is imported from the open source{" "}
            <a href="https://github.com/dpwiese/checklists" target="_blank" rel="noreferrer">
              dpwiese/checklists
            </a>{" "}
            repository. Thanks to that project for the checklist templates and print-oriented HTML/CSS layout approach.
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
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const templateSummaries = useMemo(() => importedTemplates.map(summarizeTemplate), []);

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
            <Button label="Import JSON" icon={<Upload size={17} aria-hidden="true" />} onClick={() => fileInputRef.current?.click()}>
              Import
            </Button>
            <Button label="Export JSON" icon={<FileJson size={17} aria-hidden="true" />} onClick={exportJson}>
              JSON
            </Button>
            <Button label="Export HTML" icon={<FileCode2 size={17} aria-hidden="true" />} onClick={exportHtml}>
              HTML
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
            <ChecklistPreview checklist={checklist} selection={selection} onSelect={setSelection} />
          </main>
        </div>

        {showAbout ? <AboutDialog templateCount={templateSummaries.length} onClose={() => setShowAbout(false)} /> : null}
      </div>

      <div className="print-only">
        <PrintableChecklist checklist={checklist} />
      </div>
    </>
  );
}
