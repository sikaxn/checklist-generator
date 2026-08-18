import checklistPrintCss from "../checklist-print.css?raw";
import {
  createContainerBlock,
  createHeadingBlock,
  createItemBlock,
  createRawBlock,
  createTextBlock,
} from "../data/blankChecklist";
import { logoDataUri } from "../generated/logoData";
import type {
  ChecklistBlock,
  ChecklistBlockKind,
  ChecklistDocument,
  ChecklistPage,
  ImportedTemplateSummary,
  PageColumnCount,
} from "../types";
import { DEFAULT_HEADER_SETTINGS, DEFAULT_LOGO_TOKEN } from "../types";

export function isDefaultLogoToken(src: string): boolean {
  return src.trim() === DEFAULT_LOGO_TOKEN;
}

export function resolveAssetSource(src: string, logoSrc = DEFAULT_LOGO_TOKEN): string {
  const cleanLogoSrc = logoSrc.trim();
  const source = isDefaultLogoToken(src) ? cleanLogoSrc || DEFAULT_LOGO_TOKEN : src;
  return isDefaultLogoToken(source) ? logoDataUri : source;
}

export function cloneChecklist(checklist: ChecklistDocument): ChecklistDocument {
  return structuredClone(checklist);
}

function classNames(value: string): string[] {
  return value.split(/\s+/).map((name) => name.trim()).filter(Boolean);
}

function hasClass(value: string, className: string): boolean {
  return classNames(value).includes(className);
}

function ensureClass(value: string, className: string): string {
  return hasClass(value, className) ? value : `${value} ${className}`.trim();
}

function setHidden(block: ChecklistBlock | undefined, hidden: boolean): void {
  if (!block) {
    return;
  }

  block.hidden = hidden || undefined;
}

function isPlainHeaderHeading(block: ChecklistBlock): boolean {
  if (block.kind !== "heading") {
    return false;
  }

  const classes = classNames(block.className);
  const visualClasses = [
    "blue-heading",
    "green-heading",
    "red-heading",
    "orange-heading",
    "black-heading",
    "grey-heading",
    "purple-heading",
    "emergency-heading",
    "less-emergency-heading",
    "blue-text",
    "green-text",
    "red-text",
  ];

  return classes.includes("heading") && !visualClasses.some((className) => classes.includes(className));
}

function formatUpdatedText(value: string): string {
  const trimmed = value.trim();

  if (!trimmed) {
    return "";
  }

  return /^updated\b/i.test(trimmed) ? trimmed : `Updated ${trimmed}`;
}

export function normalizeChecklist(checklist: ChecklistDocument): ChecklistDocument {
  const copy = cloneChecklist(checklist);

  if (!copy.logoSrc) {
    copy.logoSrc = DEFAULT_LOGO_TOKEN;
  }

  copy.header = { ...DEFAULT_HEADER_SETTINGS, ...copy.header };

  for (const page of copy.pages) {
    const rawColumnCount = Number(page.columnCount);
    page.columnCount = rawColumnCount === 1 || rawColumnCount === 2 || rawColumnCount === 3 ? rawColumnCount : 3;
    ensureThreeColumns(page);
  }

  applyDocumentHeader(copy);
  return copy;
}

export function applyDocumentHeader(checklist: ChecklistDocument): void {
  for (const page of checklist.pages) {
    const firstColumn = page.columns[0];

    if (!firstColumn) {
      continue;
    }

    const headerBlocks = firstColumn.blocks;
    const firstHeadingIndex = headerBlocks.findIndex((block) => block.kind === "heading");
    const firstImage = headerBlocks.find((block, index) => block.kind === "image" && index < 8);

    if (firstImage?.kind === "image") {
      firstImage.src = DEFAULT_LOGO_TOKEN;
      firstImage.className = ensureClass(firstImage.className, "checklist-logo");
      firstImage.alt = `${checklist.name || checklist.aircraft || "Checklist"} logo`;
      firstImage.width = firstImage.width || "100%";
      setHidden(firstImage, !checklist.header.showLogo);
    }

    const disclaimer = headerBlocks.find((block, index) => {
      if (block.kind !== "text") {
        return false;
      }

      const beforeHeadings = firstHeadingIndex < 0 || index < firstHeadingIndex;
      return beforeHeadings && (hasClass(block.className, "unhighlight") || /poh|afm|priority|checklist/i.test(block.text));
    });

    if (disclaimer?.kind === "text") {
      disclaimer.text = checklist.disclaimer;
      setHidden(disclaimer, !checklist.header.showDisclaimer);
    }

    const plainHeadings = headerBlocks.filter(isPlainHeaderHeading);

    if (plainHeadings[0]?.kind === "heading") {
      plainHeadings[0].text = checklist.name || checklist.aircraft;
      setHidden(plainHeadings[0], !checklist.header.showName);
    }

    if (plainHeadings[1]?.kind === "heading") {
      plainHeadings[1].text = checklist.variant;
      setHidden(plainHeadings[1], !checklist.header.showVariant);
    }

    const updated = headerBlocks.find((block) => block.kind === "text" && /^updated\b/i.test(block.text));

    if (updated?.kind === "text") {
      updated.text = formatUpdatedText(checklist.updated);
      setHidden(updated, !checklist.header.showUpdated);
    }
  }
}

export function summarizeTemplate(template: ChecklistDocument): ImportedTemplateSummary {
  return {
    id: template.id,
    name: template.name,
    aircraft: template.aircraft,
    variant: template.variant,
    pages: template.pages.length,
    sourceDirectory: template.pages[0]?.sourceFile.split("/")[0] ?? "",
  };
}

export function createBlock(kind: ChecklistBlockKind): ChecklistBlock {
  switch (kind) {
    case "heading":
      return createHeadingBlock();
    case "text":
      return createTextBlock();
    case "item":
      return createItemBlock();
    case "container":
      return createContainerBlock();
    case "raw":
      return createRawBlock();
    case "image":
      return {
        id: `block-${Date.now().toString(36)}`,
        kind: "image",
        className: "",
        src: "",
        alt: "Checklist image",
        width: "100%",
      };
  }
}

export function getBlockDisplayText(block: ChecklistBlock): string {
  switch (block.kind) {
    case "heading":
      return block.text || "Heading";
    case "text":
      return block.text || "Text";
    case "item":
      return `${block.label || "Item"} - ${block.action || "Action"}`;
    case "container":
      return `${block.className || "Container"} (${block.blocks.length})`;
    case "raw":
      return block.html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() || "Imported layout";
    case "image":
      return block.alt || "Image";
  }
}

export function getBlockKindLabel(kind: ChecklistBlockKind): string {
  switch (kind) {
    case "heading":
      return "Heading";
    case "text":
      return "Text";
    case "item":
      return "Checklist Item";
    case "container":
      return "Highlight Box";
    case "raw":
      return "Imported layout";
    case "image":
      return "Image";
  }
}

export function ensureThreeColumns(page: ChecklistPage): ChecklistPage {
  while (page.columns.length < 3) {
    page.columns.push({ id: `column-${Date.now().toString(36)}-${page.columns.length}`, blocks: [] });
  }

  page.columns = page.columns.slice(0, 3);
  return page;
}

export function getPageColumnCount(page: ChecklistPage): PageColumnCount {
  return page.columnCount === 1 || page.columnCount === 2 || page.columnCount === 3 ? page.columnCount : 3;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttribute(value: string): string {
  return escapeHtml(value).replace(/`/g, "&#96;");
}

function renderBlockHtml(block: ChecklistBlock, logoSrc: string): string {
  if (block.hidden) {
    return "";
  }

  const classAttr = block.className ? ` class="${escapeAttribute(block.className)}"` : "";

  switch (block.kind) {
    case "heading":
      return `<${block.level}${classAttr}>${escapeHtml(block.text)}</${block.level}>`;
    case "text":
      return `<div${classAttr}>${escapeHtml(block.text)}</div>`;
    case "item": {
      const center = block.centerText || ".........................................................";
      return [
        `<div${classAttr}>`,
        `<div class="${escapeAttribute(block.labelClassName || "item-column item-column-left")}">${escapeHtml(block.label)}</div>`,
        `<div class="item-column item-column-center periods">${escapeHtml(center)}</div>`,
        `<div class="${escapeAttribute(block.actionClassName || "item-column item-column-right")}">${escapeHtml(block.action)}</div>`,
        "</div>",
      ].join("");
    }
    case "container":
      return `<div${classAttr}>${block.blocks.map((child) => renderBlockHtml(child, logoSrc)).join("\n")}</div>`;
    case "raw":
      return block.html;
    case "image": {
      const width = block.width ? ` width="${escapeAttribute(block.width)}"` : "";
      return `<img${classAttr} src="${escapeAttribute(resolveAssetSource(block.src, logoSrc))}" alt="${escapeAttribute(block.alt)}"${width}>`;
    }
  }
}

export function buildChecklistHtml(checklist: ChecklistDocument): string {
  const pages = checklist.pages
    .map((page) => {
      const normalizedPage = ensureThreeColumns({ ...page, columns: [...page.columns] });
      const columnCount = getPageColumnCount(normalizedPage);
      const columns = normalizedPage.columns
        .slice(0, columnCount)
        .map(
          (column) => `<div class="col">${column.blocks.map((block) => renderBlockHtml(block, checklist.logoSrc)).join("\n")}</div>`,
        )
        .join("\n");
      return `<section class="print-page" aria-label="${escapeAttribute(page.title)}"><div class="col-container col-count-${columnCount}">${columns}</div></section>`;
    })
    .join("\n");

  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="UTF-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">',
    `<title>${escapeHtml(checklist.name)}</title>`,
    "<style>",
    checklistPrintCss,
    "</style>",
    "</head>",
    "<body>",
    '<main class="checklist-export">',
    pages,
    "</main>",
    "</body>",
    "</html>",
  ].join("\n");
}

export function slugifyFilename(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "checklist"
  );
}

export function downloadTextFile(filename: string, content: string, type: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function readJsonFile(file: File): Promise<ChecklistDocument> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        resolve(JSON.parse(String(reader.result)) as ChecklistDocument);
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error("Could not read file"));
    reader.readAsText(file);
  });
}

export function readImageFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read image"));
    reader.readAsDataURL(file);
  });
}

export function isChecklistDocument(value: unknown): value is ChecklistDocument {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Partial<ChecklistDocument>;
  return candidate.schemaVersion === 1 && typeof candidate.name === "string" && Array.isArray(candidate.pages);
}
