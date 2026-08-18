import { useState, type DragEvent, type MouseEvent } from "react";
import { getPageColumnCount, resolveAssetSource } from "../lib/checklistOps";
import type { ChecklistBlock, ChecklistDocument, ChecklistDropPosition, ChecklistDropTarget, ChecklistSelection } from "../types";

interface ChecklistPreviewProps {
  checklist: ChecklistDocument;
  selection: ChecklistSelection;
  onSelect: (selection: ChecklistSelection) => void;
  onMoveBlock?: (source: ChecklistSelection, target: ChecklistDropTarget) => void;
  onBlockContextMenu?: (event: MouseEvent, selection: ChecklistSelection) => void;
}

const DRAG_DATA_TYPE = "application/x-checklist-block";

function readDraggedSelection(event: DragEvent): ChecklistSelection | null {
  const raw = event.dataTransfer.getData(DRAG_DATA_TYPE);

  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<ChecklistSelection>;
    return typeof parsed.pageId === "string" && typeof parsed.columnId === "string" && typeof parsed.blockId === "string"
      ? { pageId: parsed.pageId, columnId: parsed.columnId, blockId: parsed.blockId }
      : null;
  } catch {
    return null;
  }
}

function getVerticalDropPosition(event: DragEvent<Element>): ChecklistDropPosition {
  const rect = event.currentTarget.getBoundingClientRect();
  return event.clientY < rect.top + rect.height / 2 ? "before" : "after";
}

function blockText(block: ChecklistBlock): string {
  switch (block.kind) {
    case "heading":
      return block.text;
    case "text":
      return block.text;
    case "item":
      return `${block.label} ${block.action}`;
    case "container":
      return "Box";
    case "raw":
      return "Imported layout";
    case "image":
      return block.alt;
  }
}

function renderBlock(
  block: ChecklistBlock,
  selection: ChecklistSelection,
  pageId: string,
  columnId: string,
  logoSrc: string,
  onSelect: (selection: ChecklistSelection) => void,
  dragTarget: ChecklistDropTarget | null,
  setDragTarget: (target: ChecklistDropTarget | null) => void,
  onMoveBlock?: (source: ChecklistSelection, target: ChecklistDropTarget) => void,
  onBlockContextMenu?: (event: MouseEvent, selection: ChecklistSelection) => void,
  isNested = false,
) {
  if (block.hidden) {
    return null;
  }

  const selected = selection.pageId === pageId && selection.columnId === columnId && selection.blockId === block.id;
  const dropPosition =
    dragTarget?.pageId === pageId && dragTarget.columnId === columnId && dragTarget.blockId === block.id
      ? dragTarget.position
      : null;
  const className = [
    block.className,
    selected ? "preview-selected-block" : "",
    "preview-clickable-block",
    dropPosition ? `preview-drop-${dropPosition}` : "",
  ].filter(Boolean).join(" ");
  const commonProps = {
    className,
    "aria-label": blockText(block),
    onClick: (event: MouseEvent) => {
      event.stopPropagation();
      onSelect({ pageId, columnId, blockId: block.id });
    },
    onContextMenu: (event: MouseEvent) => {
      if (!onBlockContextMenu || isNested) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      const nextSelection = { pageId, columnId, blockId: block.id };
      onSelect(nextSelection);
      onBlockContextMenu(event, nextSelection);
    },
    draggable: Boolean(onMoveBlock && !isNested),
    onDragStart: (event: DragEvent) => {
      if (!onMoveBlock || isNested) {
        return;
      }

      event.stopPropagation();
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData(DRAG_DATA_TYPE, JSON.stringify({ pageId, columnId, blockId: block.id }));
    },
    onDragEnd: () => setDragTarget(null),
    onDragOver: (event: DragEvent) => {
      if (!onMoveBlock || isNested) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = "move";
      setDragTarget({ pageId, columnId, blockId: block.id, position: getVerticalDropPosition(event) });
    },
    onDrop: (event: DragEvent) => {
      if (!onMoveBlock || isNested) {
        return;
      }

      const source = readDraggedSelection(event);

      if (!source) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      onMoveBlock(source, { pageId, columnId, blockId: block.id, position: getVerticalDropPosition(event) });
      setDragTarget(null);
    },
  };

  switch (block.kind) {
    case "heading": {
      const Tag = block.level;
      return (
        <Tag key={block.id} {...commonProps}>
          {block.text}
        </Tag>
      );
    }
    case "text":
      return (
        <div key={block.id} {...commonProps}>
          {block.text}
        </div>
      );
    case "item":
      return (
        <div key={block.id} {...commonProps}>
          <div className={block.labelClassName || "item-column item-column-left"}>{block.label}</div>
          <div className="item-column item-column-center periods">
            {block.centerText || "........................................................."}
          </div>
          <div className={block.actionClassName || "item-column item-column-right"}>{block.action}</div>
        </div>
      );
    case "container":
      return (
        <div key={block.id} {...commonProps}>
          {block.blocks.map((child) =>
            renderBlock(child, selection, pageId, columnId, logoSrc, onSelect, dragTarget, setDragTarget, onMoveBlock, onBlockContextMenu, true),
          )}
        </div>
      );
    case "raw":
      return (
        <div
          key={block.id}
          {...commonProps}
          className={`raw-fragment ${className}`.trim()}
          dangerouslySetInnerHTML={{ __html: block.html }}
        />
      );
    case "image":
      return (
        <img
          key={block.id}
          {...commonProps}
          src={resolveAssetSource(block.src, logoSrc)}
          alt={block.alt}
          width={block.width || "100%"}
        />
      );
  }
}

export function ChecklistPreview({
  checklist,
  selection,
  onSelect,
  onMoveBlock,
  onBlockContextMenu,
}: ChecklistPreviewProps) {
  const [dragTarget, setDragTarget] = useState<ChecklistDropTarget | null>(null);

  return (
    <div className="checklist-preview" aria-label="Checklist preview">
      {checklist.pages.map((page) => (
        <section key={page.id} className="print-page" aria-label={page.title}>
          <div className="preview-page-label">{page.title}</div>
          <div className={`col-container col-count-${getPageColumnCount(page)}`}>
            {page.columns.slice(0, getPageColumnCount(page)).map((column) => {
              const selected = selection.pageId === page.id && selection.columnId === column.id && !selection.blockId;
              const columnDropEnd =
                dragTarget?.pageId === page.id &&
                dragTarget.columnId === column.id &&
                dragTarget.blockId === null &&
                dragTarget.position === "after";

              return (
                <div
                  key={column.id}
                  className={[
                    "col",
                    selected ? "preview-selected-block" : "",
                    columnDropEnd ? "preview-column-drop-end" : "",
                  ].filter(Boolean).join(" ")}
                  onClick={() => onSelect({ pageId: page.id, columnId: column.id, blockId: null })}
                  onDragOver={(event) => {
                    if (!onMoveBlock) {
                      return;
                    }

                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                    setDragTarget({ pageId: page.id, columnId: column.id, blockId: null, position: "after" });
                  }}
                  onDrop={(event) => {
                    if (!onMoveBlock) {
                      return;
                    }

                    const source = readDraggedSelection(event);

                    if (!source) {
                      return;
                    }

                    event.preventDefault();
                    onMoveBlock(source, { pageId: page.id, columnId: column.id, blockId: null, position: "after" });
                    setDragTarget(null);
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={`Select ${page.title} column`}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onSelect({ pageId: page.id, columnId: column.id, blockId: null });
                    }
                  }}
                >
                  {column.blocks.map((block) =>
                    renderBlock(
                      block,
                      selection,
                      page.id,
                      column.id,
                      checklist.logoSrc,
                      onSelect,
                      dragTarget,
                      setDragTarget,
                      onMoveBlock,
                      onBlockContextMenu,
                    ),
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

function renderPrintableBlock(block: ChecklistBlock, logoSrc: string) {
  if (block.hidden) {
    return null;
  }

  switch (block.kind) {
    case "heading": {
      const Tag = block.level;
      return (
        <Tag key={block.id} className={block.className}>
          {block.text}
        </Tag>
      );
    }
    case "text":
      return (
        <div key={block.id} className={block.className}>
          {block.text}
        </div>
      );
    case "item":
      return (
        <div key={block.id} className={block.className}>
          <div className={block.labelClassName || "item-column item-column-left"}>{block.label}</div>
          <div className="item-column item-column-center periods">
            {block.centerText || "........................................................."}
          </div>
          <div className={block.actionClassName || "item-column item-column-right"}>{block.action}</div>
        </div>
      );
    case "container":
      return (
        <div key={block.id} className={block.className}>
          {block.blocks.map((child) => renderPrintableBlock(child, logoSrc))}
        </div>
      );
    case "raw":
      return (
        <div
          key={block.id}
          className={`raw-fragment ${block.className}`.trim()}
          dangerouslySetInnerHTML={{ __html: block.html }}
        />
      );
    case "image":
      return (
        <img
          key={block.id}
          className={block.className}
          src={resolveAssetSource(block.src, logoSrc)}
          alt={block.alt}
          width={block.width || "100%"}
        />
      );
  }
}

export function PrintableChecklist({ checklist }: { checklist: ChecklistDocument }) {
  return (
    <div className="checklist-export" aria-label="Printable checklist">
      {checklist.pages.map((page) => (
        <section key={page.id} className="print-page" aria-label={page.title}>
          <div className={`col-container col-count-${getPageColumnCount(page)}`}>
            {page.columns.slice(0, getPageColumnCount(page)).map((column) => (
              <div key={column.id} className="col">
                {column.blocks.map((block) => renderPrintableBlock(block, checklist.logoSrc))}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
