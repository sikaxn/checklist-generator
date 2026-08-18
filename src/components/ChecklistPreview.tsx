import type { MouseEvent } from "react";
import { getPageColumnCount, resolveAssetSource } from "../lib/checklistOps";
import type { ChecklistBlock, ChecklistDocument, ChecklistSelection } from "../types";

interface ChecklistPreviewProps {
  checklist: ChecklistDocument;
  selection: ChecklistSelection;
  onSelect: (selection: ChecklistSelection) => void;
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
      return block.className;
    case "raw":
      return "Raw HTML";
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
) {
  if (block.hidden) {
    return null;
  }

  const selected = selection.pageId === pageId && selection.columnId === columnId && selection.blockId === block.id;
  const className = `${block.className}${selected ? " preview-selected-block" : ""} preview-clickable-block`.trim();
  const commonProps = {
    className,
    title: blockText(block),
    onClick: (event: MouseEvent) => {
      event.stopPropagation();
      onSelect({ pageId, columnId, blockId: block.id });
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
          {block.blocks.map((child) => renderBlock(child, selection, pageId, columnId, logoSrc, onSelect))}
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

export function ChecklistPreview({ checklist, selection, onSelect }: ChecklistPreviewProps) {
  return (
    <div className="checklist-preview" aria-label="Checklist preview">
      {checklist.pages.map((page) => (
        <section key={page.id} className="print-page" aria-label={page.title}>
          <div className="preview-page-label">{page.title}</div>
          <div className={`col-container col-count-${getPageColumnCount(page)}`}>
            {page.columns.slice(0, getPageColumnCount(page)).map((column) => {
              const selected = selection.pageId === page.id && selection.columnId === column.id && !selection.blockId;

              return (
                <div
                  key={column.id}
                  className={`col${selected ? " preview-selected-block" : ""}`}
                  onClick={() => onSelect({ pageId: page.id, columnId: column.id, blockId: null })}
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
                  {column.blocks.map((block) => renderBlock(block, selection, page.id, column.id, checklist.logoSrc, onSelect))}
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
