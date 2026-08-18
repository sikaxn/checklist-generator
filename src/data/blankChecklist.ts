import {
  DEFAULT_HEADER_SETTINGS,
  DEFAULT_LOGO_TOKEN,
  type ChecklistBlock,
  type ChecklistDocument,
  type ChecklistPage,
  type HeadingLevel,
} from "../types";

let idCounter = 0;

export function createId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}`;
}

export function createBlankChecklist(): ChecklistDocument {
  return {
    schemaVersion: 1,
    id: createId("checklist"),
    name: "New Aircraft Checklist",
    aircraft: "Aircraft Model",
    variant: "Avionics / Configuration",
    updated: new Date().toLocaleDateString(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric",
    }),
    disclaimer: "POH/AFM takes priority over this checklist.",
    logoSrc: DEFAULT_LOGO_TOKEN,
    header: { ...DEFAULT_HEADER_SETTINGS },
    pages: [createPage("Normal Operations")],
  };
}

export function createPage(title: string): ChecklistPage {
  return {
    id: createId("page"),
    title,
    sourceFile: "",
    columnCount: 3,
    columns: [
      {
        id: createId("column"),
        blocks: [
          {
            id: createId("block"),
            kind: "image",
            className: "checklist-logo",
            src: DEFAULT_LOGO_TOKEN,
            alt: "Logo",
            width: "100%",
          },
          {
            id: createId("block"),
            kind: "text",
            className: "unhighlight",
            text: "POH/AFM takes priority over this checklist.",
          },
          {
            id: createId("block"),
            kind: "heading",
            className: "heading",
            level: "h3",
            text: "Aircraft Model",
          },
          {
            id: createId("block"),
            kind: "heading",
            className: "heading",
            level: "h4",
            text: "Avionics / Configuration",
          },
          {
            id: createId("block"),
            kind: "heading",
            className: "heading blue-text",
            level: "h3",
            text: "Normal Operations",
          },
          {
            id: createId("block"),
            kind: "text",
            className: "unhighlight",
            text: "Updated today",
          },
          createHeadingBlock("Before Start", "blue-heading"),
          createItemBlock("Documents", "Available"),
          createItemBlock("Preflight Inspection", "Complete"),
        ],
      },
      {
        id: createId("column"),
        blocks: [createHeadingBlock("Engine Start", "green-heading"), createItemBlock("Brakes", "Hold")],
      },
      {
        id: createId("column"),
        blocks: [createHeadingBlock("Reference", "grey-heading"), createItemBlock("V Speeds", "Verify")],
      },
    ],
  };
}

export function createHeadingBlock(text = "New Section", colorClass = "blue-heading"): ChecklistBlock {
  return {
    id: createId("block"),
    kind: "heading",
    className: `heading ${colorClass} heading-margin`,
    level: "h2",
    text,
  };
}

export function createTextBlock(text = "Note", className = "unhighlight item-top-margin item-bottom-margin"): ChecklistBlock {
  return {
    id: createId("block"),
    kind: "text",
    className,
    text,
  };
}

export function createItemBlock(label = "Item", action = "Action"): ChecklistBlock {
  return {
    id: createId("block"),
    kind: "item",
    className: "item-row",
    label,
    action,
    centerText: ".........................................................",
    labelClassName: "item-column item-column-left",
    actionClassName: "item-column item-column-right",
  };
}

export function createRawBlock(html = "<div>Imported layout</div>"): ChecklistBlock {
  return {
    id: createId("block"),
    kind: "raw",
    className: "",
    html,
  };
}

export function createContainerBlock(): ChecklistBlock {
  return {
    id: createId("block"),
    kind: "container",
    className: "highlight",
    blocks: [createTextBlock("Highlighted note", "unhighlight")],
  };
}

export function normalizeHeadingLevel(value: string): HeadingLevel {
  return value === "h3" || value === "h4" ? value : "h2";
}
