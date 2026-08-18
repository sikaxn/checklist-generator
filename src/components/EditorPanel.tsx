import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  CopyPlus,
  FileText,
  GripVertical,
  Image,
  ListChecks,
  Plus,
  Rows3,
  Trash2,
} from "lucide-react";
import { Fragment, useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { createPage, normalizeHeadingLevel } from "../data/blankChecklist";
import {
  applyDocumentHeader,
  createBlock,
  getBlockDisplayText,
  getBlockKindLabel,
  getPageColumnCount,
  isDefaultLogoToken,
  readImageFileAsDataUrl,
  resolveAssetSource,
} from "../lib/checklistOps";
import {
  DEFAULT_HEADER_SETTINGS,
  DEFAULT_LOGO_TOKEN,
  type ChecklistBlock,
  type ChecklistBlockKind,
  type ChecklistDocument,
  type ChecklistDropPosition,
  type ChecklistMutator,
  type ChecklistPage,
  type ChecklistSelection,
  type HeaderSettings,
  type PageColumnCount,
} from "../types";

type EditorTab = "document" | "pages" | "blocks" | "selected";

interface EditorPanelProps {
  checklist: ChecklistDocument;
  selection: ChecklistSelection;
  updateChecklist: ChecklistMutator;
  onSelectionChange: (selection: ChecklistSelection) => void;
}

interface FieldProps {
  label: string;
  children: ReactNode;
}

interface ClassOption {
  label: string;
  value: string;
}

const tabs: Array<{ key: EditorTab; label: string }> = [
  { key: "document", label: "Document" },
  { key: "pages", label: "Pages" },
  { key: "blocks", label: "Blocks" },
  { key: "selected", label: "Selected" },
];

const addBlockActions: Array<{ kind: ChecklistBlockKind; label: string; icon: ReactNode }> = [
  { kind: "heading", label: "Section", icon: <Rows3 size={16} aria-hidden="true" /> },
  { kind: "item", label: "Item", icon: <ListChecks size={16} aria-hidden="true" /> },
  { kind: "text", label: "Note", icon: <FileText size={16} aria-hidden="true" /> },
  { kind: "container", label: "Box", icon: <CopyPlus size={16} aria-hidden="true" /> },
  { kind: "image", label: "Image", icon: <Image size={16} aria-hidden="true" /> },
];

const headingFillOptions = [
  { label: "None", className: "", color: "#ffffff", textColor: "#1b211e" },
  { label: "Blue", className: "blue-heading", color: "#244de8", textColor: "#ffffff" },
  { label: "Green", className: "green-heading", color: "#147d38", textColor: "#ffffff" },
  { label: "Red", className: "red-heading", color: "#d72121", textColor: "#ffffff" },
  { label: "Orange", className: "orange-heading", color: "#f2ac29", textColor: "#1b211e" },
  { label: "Black", className: "black-heading", color: "#000000", textColor: "#ffffff" },
  { label: "Grey", className: "grey-heading", color: "#d3d3d3", textColor: "#1b211e" },
  { label: "Purple", className: "purple-heading", color: "#5c4a77", textColor: "#ffffff" },
  { label: "Emergency", className: "emergency-heading", color: "#000000", textColor: "#ff2b2b" },
  { label: "Ceil Blue", className: "ceilblue-heading", color: "#93a9d7", textColor: "#ffffff" },
];

const headingTextOptions = [
  { label: "Default", className: "", color: "#ffffff", textColor: "#1b211e" },
  { label: "Blue", className: "blue-text", color: "#ffffff", textColor: "#244de8" },
  { label: "Green", className: "green-text", color: "#ffffff", textColor: "#147d38" },
  { label: "Red", className: "red-text", color: "#ffffff", textColor: "#d72121" },
];

const headingFillClasses = headingFillOptions.map((option) => option.className).filter(Boolean);
const headingTextClasses = headingTextOptions.map((option) => option.className).filter(Boolean);

const itemRowClassOptions: ClassOption[] = [
  { label: "Default row", value: "item-row" },
  { label: "Top margin", value: "item-row item-top-margin" },
  { label: "Highlighted", value: "item-row highlight-only" },
  { label: "Highlighted + top margin", value: "item-row highlight-only item-top-margin" },
  { label: "Bold row", value: "item-row bold-row" },
  { label: "Blue text", value: "item-row blue-text" },
  { label: "Red text", value: "item-row red-text" },
];

const itemLabelClassOptions: ClassOption[] = [
  { label: "Default left", value: "item-column item-column-left" },
  { label: "Indented", value: "item-column item-column-left item-indent" },
  { label: "Small indent", value: "item-column item-column-left item-indent-small" },
  { label: "Large indent", value: "item-column item-column-left item-indent-large" },
  { label: "Safety red", value: "item-column item-column-left safety" },
  { label: "Left periods", value: "item-column item-column-left periods" },
  { label: "Red highlight", value: "item-column item-column-left highlight-red" },
];

const itemActionClassOptions: ClassOption[] = [
  { label: "Default right", value: "item-column item-column-right" },
  { label: "Green text", value: "item-column item-column-right green-text" },
  { label: "Red text", value: "item-column item-column-right red-text" },
  { label: "Safety red", value: "item-column item-column-right safety" },
];

const imageSizeOptions: ClassOption[] = [
  { label: "Full width", value: "100%" },
  { label: "Three quarters", value: "75%" },
  { label: "Half width", value: "50%" },
  { label: "Small", value: "25%" },
];

function Field({ label, children }: FieldProps) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
    </label>
  );
}

function TextInput(props: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <input
      className="input"
      type="text"
      value={props.value}
      placeholder={props.placeholder}
      onChange={(event) => props.onChange(event.target.value)}
    />
  );
}

function TextArea(props: {
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  placeholder?: string;
}) {
  return (
    <textarea
      className="textarea"
      value={props.value}
      rows={props.rows ?? 4}
      placeholder={props.placeholder}
      onChange={(event) => props.onChange(event.target.value)}
    />
  );
}

function PresetSelect(props: {
  value: string;
  options: ClassOption[];
  onChange: (value: string) => void;
  unknownLabel?: string;
}) {
  const hasOption = props.options.some((option) => option.value === props.value);
  const selectValue = hasOption ? props.value : "__custom__";

  return (
    <select
      className="input"
      value={selectValue}
      onChange={(event) => {
        if (event.target.value !== "__custom__") {
          props.onChange(event.target.value);
        }
      }}
    >
      {!hasOption ? <option value="__custom__">{props.unknownLabel ?? "Imported style"}</option> : null}
      {props.options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

function IconButton(props: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="icon-button"
      title={props.label}
      aria-label={props.label}
      disabled={props.disabled}
      onClick={props.onClick}
    >
      {props.children}
    </button>
  );
}

function ToggleField(props: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="toggle-field">
      <input
        type="checkbox"
        checked={props.checked}
        onChange={(event) => props.onChange(event.target.checked)}
      />
      <span>{props.label}</span>
    </label>
  );
}

function ColorSwatches(props: {
  value: string;
  options: Array<{ label: string; className: string; color: string; textColor: string }>;
  onChange: (className: string) => void;
}) {
  return (
    <div className="color-swatch-row">
      {props.options.map((option) => (
        <button
          key={option.label}
          type="button"
          className={props.value === option.className ? "color-swatch color-swatch-active" : "color-swatch"}
          title={option.label}
          aria-label={option.label}
          style={{ backgroundColor: option.color, color: option.textColor }}
          onClick={() => props.onChange(option.className)}
        >
          {option.className ? "A" : "-"}
        </button>
      ))}
    </div>
  );
}

function AddBlockToolbar(props: {
  selectedBlock: ChecklistBlock | null;
  addBlock: (kind: ChecklistBlockKind) => void;
}) {
  return (
    <div className="add-block-toolbar" aria-label="Add block">
      <div className="toolbar-title">
        <span>Add Block</span>
        <small>{props.selectedBlock ? "Adds below selected" : "Adds to column"}</small>
      </div>
      <div className="toolbar-actions">
        {addBlockActions.map((action) => (
          <button key={action.kind} type="button" className="tool-button" onClick={() => props.addBlock(action.kind)}>
            {action.icon}
            <span>{action.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function getSelectedPage(checklist: ChecklistDocument, selection: ChecklistSelection): ChecklistPage {
  return checklist.pages.find((page) => page.id === selection.pageId) ?? checklist.pages[0];
}

function getSelectedBlock(page: ChecklistPage, selection: ChecklistSelection): ChecklistBlock | null {
  const column = page.columns.find((candidate) => candidate.id === selection.columnId) ?? page.columns[0];
  return column?.blocks.find((block) => block.id === selection.blockId) ?? null;
}

function findSelectedIndexes(checklist: ChecklistDocument, selection: ChecklistSelection) {
  const pageIndex = Math.max(
    0,
    checklist.pages.findIndex((page) => page.id === selection.pageId),
  );
  const page = checklist.pages[pageIndex];
  const columnIndex = Math.max(
    0,
    page.columns.findIndex((column) => column.id === selection.columnId),
  );
  const column = page.columns[columnIndex];
  const blockIndex = column.blocks.findIndex((block) => block.id === selection.blockId);

  return { pageIndex, columnIndex, blockIndex };
}

function moveItem<T>(items: T[], index: number, direction: -1 | 1): void {
  const targetIndex = index + direction;

  if (targetIndex < 0 || targetIndex >= items.length) {
    return;
  }

  [items[index], items[targetIndex]] = [items[targetIndex], items[index]];
}

function blockKindClass(kind: ChecklistBlockKind): string {
  return `block-kind block-kind-${kind}`;
}

function formatToday(): string {
  return new Date().toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function classNames(value: string): string[] {
  return value.split(/\s+/).map((className) => className.trim()).filter(Boolean);
}

function appendClass(value: string, className: string): string {
  const next = classNames(value);

  if (!next.includes(className)) {
    next.push(className);
  }

  return next.join(" ");
}

function replaceClassGroup(className: string, group: string[], nextClassName: string): string {
  const next = classNames(className).filter((candidate) => !group.includes(candidate));

  if (nextClassName) {
    next.push(nextClassName);
  }

  if (!next.includes("heading")) {
    next.unshift("heading");
  }

  return next.join(" ");
}

function activeClass(className: string, group: string[]): string {
  return classNames(className).find((candidate) => group.includes(candidate)) ?? "";
}

function getVerticalDropPosition(event: DragEvent<HTMLElement>): ChecklistDropPosition {
  const rect = event.currentTarget.getBoundingClientRect();
  return event.clientY < rect.top + rect.height / 2 ? "before" : "after";
}

export function EditorPanel({
  checklist,
  selection,
  updateChecklist,
  onSelectionChange,
}: EditorPanelProps) {
  const [activeTab, setActiveTab] = useState<EditorTab>("document");
  const panelRef = useRef<HTMLElement | null>(null);
  const selectedPage = getSelectedPage(checklist, selection);
  const selectedColumn = selectedPage.columns.find((column) => column.id === selection.columnId) ?? selectedPage.columns[0];
  const selectedBlock = getSelectedBlock(selectedPage, selection);
  const selectedBlockIndex = selectedColumn.blocks.findIndex((block) => block.id === selectedBlock?.id);
  const header = { ...DEFAULT_HEADER_SETTINGS, ...checklist.header };

  useEffect(() => {
    if (!selection.blockId) {
      return;
    }

    setActiveTab("selected");
    window.requestAnimationFrame(() => {
      panelRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    });
  }, [selection.pageId, selection.columnId, selection.blockId]);

  function updateDocumentTextField(key: "name" | "aircraft" | "variant" | "updated" | "disclaimer", value: string) {
    updateChecklist((draft) => {
      draft[key] = value;
      draft.header = { ...DEFAULT_HEADER_SETTINGS, ...draft.header };
      applyDocumentHeader(draft);
    });
  }

  function updateHeaderSetting(key: keyof HeaderSettings, value: boolean) {
    updateChecklist((draft) => {
      draft.header = { ...DEFAULT_HEADER_SETTINGS, ...draft.header, [key]: value };
      applyDocumentHeader(draft);
    });
  }

  function updateLogoSource(value: string) {
    updateChecklist((draft) => {
      draft.logoSrc = value;
      draft.header = { ...DEFAULT_HEADER_SETTINGS, ...draft.header };
      applyDocumentHeader(draft);
    });
  }

  async function handleLogoUpload(file: File | undefined, input: HTMLInputElement) {
    if (!file) {
      return;
    }

    const dataUrl = await readImageFileAsDataUrl(file);
    updateLogoSource(dataUrl);
    input.value = "";
  }

  function updatePageTitle(value: string) {
    updateChecklist((draft) => {
      const { pageIndex } = findSelectedIndexes(draft, selection);
      draft.pages[pageIndex].title = value;
    });
  }

  function updatePageColumnCount(value: PageColumnCount) {
    updateChecklist((draft) => {
      const { pageIndex } = findSelectedIndexes(draft, selection);
      draft.pages[pageIndex].columnCount = value;
    });
  }

  function updateBlock(mutate: (block: ChecklistBlock) => void) {
    if (!selectedBlock) {
      return;
    }

    updateChecklist((draft) => {
      const { pageIndex, columnIndex, blockIndex } = findSelectedIndexes(draft, selection);

      if (blockIndex >= 0) {
        mutate(draft.pages[pageIndex].columns[columnIndex].blocks[blockIndex]);
      }
    });
  }

  function addPage() {
    const page = createPage(`Page ${checklist.pages.length + 1}`);
    updateChecklist((draft) => {
      draft.pages.push(page);
    });
    setActiveTab("pages");
    onSelectionChange({ pageId: page.id, columnId: page.columns[0].id, blockId: null });
  }

  function duplicatePage() {
    const copy = structuredClone(selectedPage);
    copy.id = `page-${Date.now().toString(36)}`;
    copy.title = `${selectedPage.title} Copy`;
    copy.columns = copy.columns.map((column, columnIndex) => ({
      ...column,
      id: `${copy.id}-column-${columnIndex + 1}`,
      blocks: column.blocks.map((block, blockIndex) => ({ ...block, id: `${copy.id}-block-${blockIndex + 1}` })),
    }));
    updateChecklist((draft) => {
      const { pageIndex } = findSelectedIndexes(draft, selection);
      draft.pages.splice(pageIndex + 1, 0, copy);
    });
    setActiveTab("pages");
    onSelectionChange({ pageId: copy.id, columnId: copy.columns[0].id, blockId: null });
  }

  function removePage() {
    if (checklist.pages.length <= 1) {
      return;
    }

    updateChecklist((draft) => {
      const { pageIndex } = findSelectedIndexes(draft, selection);
      draft.pages.splice(pageIndex, 1);
    });

    const fallback = checklist.pages.find((page) => page.id !== selectedPage.id) ?? checklist.pages[0];
    onSelectionChange({ pageId: fallback.id, columnId: fallback.columns[0].id, blockId: null });
  }

  function addBlock(kind: ChecklistBlockKind) {
    const block = createBlock(kind);
    updateChecklist((draft) => {
      const { pageIndex, columnIndex, blockIndex } = findSelectedIndexes(draft, selection);
      const blocks = draft.pages[pageIndex].columns[columnIndex].blocks;
      const insertIndex = blockIndex >= 0 ? blockIndex + 1 : blocks.length;
      blocks.splice(insertIndex, 0, block);
    });
    setActiveTab("selected");
    onSelectionChange({ pageId: selectedPage.id, columnId: selectedColumn.id, blockId: block.id });
  }

  function removeBlock() {
    if (!selectedBlock) {
      return;
    }

    updateChecklist((draft) => {
      const { pageIndex, columnIndex, blockIndex } = findSelectedIndexes(draft, selection);

      if (blockIndex >= 0) {
        draft.pages[pageIndex].columns[columnIndex].blocks.splice(blockIndex, 1);
      }
    });
    onSelectionChange({ pageId: selectedPage.id, columnId: selectedColumn.id, blockId: null });
  }

  function moveBlock(direction: -1 | 1) {
    if (!selectedBlock || selectedBlockIndex < 0) {
      return;
    }

    updateChecklist((draft) => {
      const { pageIndex, columnIndex, blockIndex } = findSelectedIndexes(draft, selection);
      moveItem(draft.pages[pageIndex].columns[columnIndex].blocks, blockIndex, direction);
    });
  }

  function reorderBlock(sourceBlockId: string, targetBlockId: string | null, position: ChecklistDropPosition) {
    if (!sourceBlockId || sourceBlockId === targetBlockId) {
      return;
    }

    const sourceIndex = selectedColumn.blocks.findIndex((block) => block.id === sourceBlockId);
    const targetIndex = targetBlockId ? selectedColumn.blocks.findIndex((block) => block.id === targetBlockId) : selectedColumn.blocks.length;

    if (sourceIndex < 0 || targetIndex < 0) {
      return;
    }

    updateChecklist((draft) => {
      const { pageIndex, columnIndex } = findSelectedIndexes(draft, selection);
      const blocks = draft.pages[pageIndex].columns[columnIndex].blocks;
      const currentSourceIndex = blocks.findIndex((block) => block.id === sourceBlockId);
      const currentTargetIndex = targetBlockId ? blocks.findIndex((block) => block.id === targetBlockId) : blocks.length;

      if (currentSourceIndex < 0 || currentTargetIndex < 0) {
        return;
      }

      const [movedBlock] = blocks.splice(currentSourceIndex, 1);
      let insertIndex = targetBlockId && position === "after" ? currentTargetIndex + 1 : currentTargetIndex;

      if (currentSourceIndex < insertIndex) {
        insertIndex -= 1;
      }

      blocks.splice(insertIndex, 0, movedBlock);
    });
    onSelectionChange({ pageId: selectedPage.id, columnId: selectedColumn.id, blockId: sourceBlockId });
  }

  return (
    <aside ref={panelRef} className="editor-panel">
      <div className="editor-sticky-tools">
        <div className="editor-tabs" role="tablist" aria-label="Editor sections">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.key}
              className={activeTab === tab.key ? "editor-tab editor-tab-active" : "editor-tab"}
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <AddBlockToolbar selectedBlock={selectedBlock} addBlock={addBlock} />
      </div>

      <div className="editor-tab-body">
        {activeTab === "document" ? (
          <DocumentTab
            checklist={checklist}
            header={header}
            updateDocumentTextField={updateDocumentTextField}
            updateHeaderSetting={updateHeaderSetting}
            updateLogoSource={updateLogoSource}
            handleLogoUpload={handleLogoUpload}
          />
        ) : null}

        {activeTab === "pages" ? (
          <PagesTab
            checklist={checklist}
            selectedPage={selectedPage}
            selectedColumnId={selectedColumn.id}
            addPage={addPage}
            duplicatePage={duplicatePage}
            removePage={removePage}
            updatePageTitle={updatePageTitle}
            updatePageColumnCount={updatePageColumnCount}
            onSelectionChange={onSelectionChange}
          />
        ) : null}

        {activeTab === "blocks" ? (
          <BlocksTab
            selectedPage={selectedPage}
            selectedColumn={selectedColumn}
            selectedBlockId={selectedBlock?.id ?? null}
            reorderBlock={reorderBlock}
            onSelectionChange={onSelectionChange}
          />
        ) : null}

        {activeTab === "selected" ? (
          <SelectedTab
            selectedBlock={selectedBlock}
            selectedBlockIndex={selectedBlockIndex}
            blockCount={selectedColumn.blocks.length}
            moveBlock={moveBlock}
            removeBlock={removeBlock}
            updateBlock={updateBlock}
          />
        ) : null}
      </div>
    </aside>
  );
}

function DocumentTab(props: {
  checklist: ChecklistDocument;
  header: HeaderSettings;
  updateDocumentTextField: (key: "name" | "aircraft" | "variant" | "updated" | "disclaimer", value: string) => void;
  updateHeaderSetting: (key: keyof HeaderSettings, value: boolean) => void;
  updateLogoSource: (value: string) => void;
  handleLogoUpload: (file: File | undefined, input: HTMLInputElement) => Promise<void>;
}) {
  return (
    <section className="editor-section editor-section-flat">
      <h2>Document</h2>
      <div className="toggle-grid">
        <ToggleField label="Logo" checked={props.header.showLogo} onChange={(checked) => props.updateHeaderSetting("showLogo", checked)} />
        <ToggleField label="Name" checked={props.header.showName} onChange={(checked) => props.updateHeaderSetting("showName", checked)} />
        <ToggleField label="Variant" checked={props.header.showVariant} onChange={(checked) => props.updateHeaderSetting("showVariant", checked)} />
        <ToggleField label="Updated" checked={props.header.showUpdated} onChange={(checked) => props.updateHeaderSetting("showUpdated", checked)} />
        <ToggleField
          label="Disclaimer"
          checked={props.header.showDisclaimer}
          onChange={(checked) => props.updateHeaderSetting("showDisclaimer", checked)}
        />
      </div>

      <div className="field-grid">
        <Field label="Name">
          <TextInput value={props.checklist.name} onChange={(value) => props.updateDocumentTextField("name", value)} />
        </Field>
        <Field label="Aircraft">
          <TextInput value={props.checklist.aircraft} onChange={(value) => props.updateDocumentTextField("aircraft", value)} />
        </Field>
        <Field label="Variant">
          <TextInput value={props.checklist.variant} onChange={(value) => props.updateDocumentTextField("variant", value)} />
        </Field>
        <Field label="Updated">
          <div className="field-with-button">
            <TextInput value={props.checklist.updated} onChange={(value) => props.updateDocumentTextField("updated", value)} />
            <button
              type="button"
              className="secondary-button"
              onClick={() => props.updateDocumentTextField("updated", formatToday())}
            >
              <CalendarDays size={15} aria-hidden="true" />
              <span>Today</span>
            </button>
          </div>
        </Field>
        <Field label="Disclaimer">
          <TextInput value={props.checklist.disclaimer} onChange={(value) => props.updateDocumentTextField("disclaimer", value)} />
        </Field>
        <Field label="Logo Image">
          <div className="logo-control">
            <img
              className="logo-preview"
              src={resolveAssetSource(DEFAULT_LOGO_TOKEN, props.checklist.logoSrc)}
              alt="Current checklist logo"
            />
            <div className="field-with-button">
              <input
                className="input"
                type="file"
                accept="image/*"
                onChange={(event) => void props.handleLogoUpload(event.target.files?.[0], event.currentTarget)}
              />
              <button type="button" className="secondary-button" onClick={() => props.updateLogoSource(DEFAULT_LOGO_TOKEN)}>
                Generated
              </button>
            </div>
            <p className="field-note">
              {isDefaultLogoToken(props.checklist.logoSrc) ? "Using generated checklist logo." : "Using uploaded logo."}
            </p>
          </div>
        </Field>
      </div>
    </section>
  );
}

function PagesTab(props: {
  checklist: ChecklistDocument;
  selectedPage: ChecklistPage;
  selectedColumnId: string;
  addPage: () => void;
  duplicatePage: () => void;
  removePage: () => void;
  updatePageTitle: (value: string) => void;
  updatePageColumnCount: (value: PageColumnCount) => void;
  onSelectionChange: (selection: ChecklistSelection) => void;
}) {
  return (
    <section className="editor-section editor-section-flat">
      <div className="section-title-row">
        <h2>Pages</h2>
        <div className="compact-actions">
          <IconButton label="Add page" onClick={props.addPage}>
            <Plus size={16} aria-hidden="true" />
          </IconButton>
          <IconButton label="Duplicate page" onClick={props.duplicatePage}>
            <CopyPlus size={16} aria-hidden="true" />
          </IconButton>
          <IconButton label="Remove page" disabled={props.checklist.pages.length <= 1} onClick={props.removePage}>
            <Trash2 size={16} aria-hidden="true" />
          </IconButton>
        </div>
      </div>

      <div className="field-grid">
        <Field label="Selected Page">
          <select
            className="input"
            value={props.selectedPage.id}
            onChange={(event) => {
              const nextPage = props.checklist.pages.find((page) => page.id === event.target.value) ?? props.checklist.pages[0];
              props.onSelectionChange({ pageId: nextPage.id, columnId: nextPage.columns[0].id, blockId: null });
            }}
          >
            {props.checklist.pages.map((page, index) => (
              <option key={page.id} value={page.id}>
                {index + 1}. {page.title}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Page Title">
          <TextInput value={props.selectedPage.title} onChange={props.updatePageTitle} />
        </Field>
        <Field label="Paper Columns">
          <div className="segmented-control" aria-label="Paper columns">
            {([1, 2, 3] as PageColumnCount[]).map((count) => (
              <button
                key={count}
                type="button"
                className={getPageColumnCount(props.selectedPage) === count ? "segment segment-active" : "segment"}
                onClick={() => props.updatePageColumnCount(count)}
              >
                {count}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Data Column">
          <div className="segmented-control" aria-label="Data column">
            {props.selectedPage.columns.slice(0, 3).map((column, index) => (
              <button
                key={column.id}
                type="button"
                className={[
                  "segment",
                  column.id === props.selectedColumnId ? "segment-active" : "",
                  index + 1 > getPageColumnCount(props.selectedPage) ? "segment-muted" : "",
                ].filter(Boolean).join(" ")}
                onClick={() => props.onSelectionChange({ pageId: props.selectedPage.id, columnId: column.id, blockId: null })}
              >
                {index + 1}
              </button>
            ))}
          </div>
        </Field>
      </div>
    </section>
  );
}

function BlocksTab(props: {
  selectedPage: ChecklistPage;
  selectedColumn: ChecklistPage["columns"][number];
  selectedBlockId: string | null;
  reorderBlock: (sourceBlockId: string, targetBlockId: string | null, position: ChecklistDropPosition) => void;
  onSelectionChange: (selection: ChecklistSelection) => void;
}) {
  const [dropTarget, setDropTarget] = useState<{ blockId: string | null; position: ChecklistDropPosition } | null>(null);

  function isDropLine(blockId: string | null, position: ChecklistDropPosition): boolean {
    return dropTarget?.blockId === blockId && dropTarget.position === position;
  }

  return (
    <section className="editor-section editor-section-flat">
      <h2>Column Blocks</h2>
      <div
        className="block-list"
        onDragOver={(event) => {
          event.preventDefault();
          event.dataTransfer.dropEffect = "move";
          setDropTarget({ blockId: null, position: "after" });
        }}
        onDrop={(event) => {
          const sourceBlockId = event.dataTransfer.getData("text/plain");

          if (sourceBlockId) {
            props.reorderBlock(sourceBlockId, null, "after");
          }

          setDropTarget(null);
        }}
      >
        {props.selectedColumn.blocks.length === 0 ? <div className="empty-state">No blocks in this column.</div> : null}
        {props.selectedColumn.blocks.map((block) => (
          <Fragment key={block.id}>
            {isDropLine(block.id, "before") ? <div className="block-drop-line" /> : null}
            <button
              type="button"
              draggable
              className={block.id === props.selectedBlockId ? "block-row block-row-active" : "block-row"}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", block.id);
              }}
              onDragEnd={() => setDropTarget(null)}
              onDragOver={(event) => {
                event.preventDefault();
                event.stopPropagation();
                event.dataTransfer.dropEffect = "move";
                setDropTarget({ blockId: block.id, position: getVerticalDropPosition(event) });
              }}
              onDrop={(event) => {
                event.preventDefault();
                event.stopPropagation();
                const position = getVerticalDropPosition(event);
                props.reorderBlock(event.dataTransfer.getData("text/plain"), block.id, position);
                setDropTarget(null);
              }}
              onClick={() => props.onSelectionChange({ pageId: props.selectedPage.id, columnId: props.selectedColumn.id, blockId: block.id })}
            >
              <span className="drag-handle" aria-hidden="true">
                <GripVertical size={15} />
              </span>
              <span className={blockKindClass(block.kind)}>{getBlockKindLabel(block.kind)}</span>
              <span className="block-row-text">{getBlockDisplayText(block)}</span>
              {block.hidden ? <span className="block-row-hidden">Hidden</span> : null}
            </button>
            {isDropLine(block.id, "after") ? <div className="block-drop-line" /> : null}
          </Fragment>
        ))}
        {isDropLine(null, "after") ? <div className="block-drop-line" /> : null}
      </div>
    </section>
  );
}

function SelectedTab(props: {
  selectedBlock: ChecklistBlock | null;
  selectedBlockIndex: number;
  blockCount: number;
  moveBlock: (direction: -1 | 1) => void;
  removeBlock: () => void;
  updateBlock: (mutate: (block: ChecklistBlock) => void) => void;
}) {
  return (
    <section className="editor-section editor-section-flat">
      <div className="section-title-row">
        <h2>Selected Block</h2>
        <div className="compact-actions">
          <IconButton
            label="Move block up"
            disabled={!props.selectedBlock || props.selectedBlockIndex <= 0}
            onClick={() => props.moveBlock(-1)}
          >
            <ArrowUp size={16} aria-hidden="true" />
          </IconButton>
          <IconButton
            label="Move block down"
            disabled={!props.selectedBlock || props.selectedBlockIndex >= props.blockCount - 1}
            onClick={() => props.moveBlock(1)}
          >
            <ArrowDown size={16} aria-hidden="true" />
          </IconButton>
          <IconButton label="Remove block" disabled={!props.selectedBlock} onClick={props.removeBlock}>
            <Trash2 size={16} aria-hidden="true" />
          </IconButton>
        </div>
      </div>

      {!props.selectedBlock ? (
        <div className="empty-state">Select a block in the preview or list.</div>
      ) : (
        <BlockEditor block={props.selectedBlock} updateBlock={props.updateBlock} />
      )}
    </section>
  );
}

function BlockEditor(props: {
  block: ChecklistBlock;
  updateBlock: (mutate: (block: ChecklistBlock) => void) => void;
}) {
  const { block, updateBlock } = props;

  async function uploadImage(file: File | undefined, input: HTMLInputElement) {
    if (!file) {
      return;
    }

    const dataUrl = await readImageFileAsDataUrl(file);
    updateBlock((draft) => {
      if (draft.kind === "image") {
        draft.src = dataUrl;
        draft.alt = draft.alt || file.name;
      }
    });
    input.value = "";
  }

  return (
    <div className="block-editor">
      <div className={blockKindClass(block.kind)}>{getBlockKindLabel(block.kind)}</div>

      {block.kind === "heading" ? (
        <>
          <Field label="Text">
            <TextInput
              value={block.text}
              onChange={(value) =>
                updateBlock((draft) => {
                  if (draft.kind === "heading") {
                    draft.text = value;
                  }
                })
              }
            />
          </Field>
          <Field label="Fill Colour">
            <ColorSwatches
              value={activeClass(block.className, headingFillClasses)}
              options={headingFillOptions}
              onChange={(className) =>
                updateBlock((draft) => {
                  if (draft.kind === "heading") {
                    draft.className = replaceClassGroup(draft.className, headingFillClasses, className);
                  }
                })
              }
            />
          </Field>
          <Field label="Text Colour">
            <ColorSwatches
              value={activeClass(block.className, headingTextClasses)}
              options={headingTextOptions}
              onChange={(className) =>
                updateBlock((draft) => {
                  if (draft.kind === "heading") {
                    draft.className = replaceClassGroup(draft.className, headingTextClasses, className);
                  }
                })
              }
            />
          </Field>
          <Field label="Heading Size">
            <select
              className="input"
              value={block.level}
              onChange={(event) =>
                updateBlock((draft) => {
                  if (draft.kind === "heading") {
                    draft.level = normalizeHeadingLevel(event.target.value);
                  }
                })
              }
            >
              <option value="h2">Large section heading</option>
              <option value="h3">Medium title</option>
              <option value="h4">Small subtitle</option>
            </select>
          </Field>
        </>
      ) : null}

      {block.kind === "text" ? (
        <Field label="Text">
          <TextArea
            value={block.text}
            rows={3}
            onChange={(value) =>
              updateBlock((draft) => {
                if (draft.kind === "text") {
                  draft.text = value;
                }
              })
            }
          />
        </Field>
      ) : null}

      {block.kind === "item" ? (
        <>
          <Field label="Item">
            <TextInput
              value={block.label}
              onChange={(value) =>
                updateBlock((draft) => {
                  if (draft.kind === "item") {
                    draft.label = value;
                  }
                })
              }
            />
          </Field>
          <Field label="Action">
            <TextInput
              value={block.action}
              onChange={(value) =>
                updateBlock((draft) => {
                  if (draft.kind === "item") {
                    draft.action = value;
                  }
                })
              }
            />
          </Field>
          <Field label="Leader">
            <TextInput
              value={block.centerText}
              onChange={(value) =>
                updateBlock((draft) => {
                  if (draft.kind === "item") {
                    draft.centerText = value;
                  }
                })
              }
            />
          </Field>
          <Field label="Row Style">
            <PresetSelect
              value={block.className}
              options={itemRowClassOptions}
              onChange={(value) =>
                updateBlock((draft) => {
                  if (draft.kind === "item") {
                    draft.className = value;
                  }
                })
              }
            />
          </Field>
          <Field label="Item Text Style">
            <PresetSelect
              value={block.labelClassName}
              options={itemLabelClassOptions}
              onChange={(value) =>
                updateBlock((draft) => {
                  if (draft.kind === "item") {
                    draft.labelClassName = value;
                  }
                })
              }
            />
          </Field>
          <Field label="Action Text Style">
            <PresetSelect
              value={block.actionClassName}
              options={itemActionClassOptions}
              onChange={(value) =>
                updateBlock((draft) => {
                  if (draft.kind === "item") {
                    draft.actionClassName = value;
                  }
                })
              }
            />
          </Field>
        </>
      ) : null}

      {block.kind === "image" ? (
        <>
          <Field label="Browse Picture">
            <input
              className="input"
              type="file"
              accept="image/*"
              onChange={(event) => void uploadImage(event.target.files?.[0], event.currentTarget)}
            />
          </Field>
          <button
            type="button"
            className="secondary-button"
            onClick={() =>
              updateBlock((draft) => {
                if (draft.kind === "image") {
                  draft.src = DEFAULT_LOGO_TOKEN;
                  draft.className = appendClass(draft.className, "checklist-logo");
                  draft.alt = "Checklist logo";
                  draft.width = "100%";
                }
              })
            }
          >
            Use Generated Logo
          </button>
          <p className="field-note">{isDefaultLogoToken(block.src) ? "Using generated checklist logo." : "Using uploaded picture."}</p>
          <Field label="Image Description">
            <TextInput
              value={block.alt}
              onChange={(value) =>
                updateBlock((draft) => {
                  if (draft.kind === "image") {
                    draft.alt = value;
                  }
                })
              }
            />
          </Field>
          <Field label="Image Size">
            <PresetSelect
              value={block.width}
              options={imageSizeOptions}
              unknownLabel="Imported size"
              onChange={(value) =>
                updateBlock((draft) => {
                  if (draft.kind === "image") {
                    draft.width = value;
                  }
                })
              }
            />
          </Field>
        </>
      ) : null}

      {block.kind === "raw" ? (
        <div className="nested-note">This imported table or custom layout is preserved in the preview and export.</div>
      ) : null}

      {block.kind === "container" ? (
        <div className="nested-note">This box contains {block.blocks.length} nested template block(s).</div>
      ) : null}

      <ToggleField
        label="Visible"
        checked={!block.hidden}
        onChange={(checked) =>
          updateBlock((draft) => {
            draft.hidden = checked ? undefined : true;
          })
        }
      />

    </div>
  );
}
