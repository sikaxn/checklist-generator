export type ChecklistBlockKind = "heading" | "text" | "item" | "container" | "raw" | "image";
export type HeadingLevel = "h2" | "h3" | "h4";
export type PageColumnCount = 1 | 2 | 3;
export const DEFAULT_LOGO_TOKEN = "__CHECKLIST_LOGO__";

export interface HeaderSettings {
  showLogo: boolean;
  showName: boolean;
  showVariant: boolean;
  showUpdated: boolean;
  showDisclaimer: boolean;
}

export const DEFAULT_HEADER_SETTINGS: HeaderSettings = {
  showLogo: true,
  showName: true,
  showVariant: true,
  showUpdated: true,
  showDisclaimer: true,
};

export interface BaseChecklistBlock {
  id: string;
  kind: ChecklistBlockKind;
  className: string;
  hidden?: boolean;
}

export interface HeadingBlock extends BaseChecklistBlock {
  kind: "heading";
  level: HeadingLevel;
  text: string;
}

export interface TextBlock extends BaseChecklistBlock {
  kind: "text";
  text: string;
}

export interface ItemBlock extends BaseChecklistBlock {
  kind: "item";
  label: string;
  action: string;
  centerText: string;
  labelClassName: string;
  actionClassName: string;
}

export interface ContainerBlock extends BaseChecklistBlock {
  kind: "container";
  blocks: ChecklistBlock[];
}

export interface RawBlock extends BaseChecklistBlock {
  kind: "raw";
  html: string;
}

export interface ImageBlock extends BaseChecklistBlock {
  kind: "image";
  src: string;
  alt: string;
  width: string;
}

export type ChecklistBlock =
  | HeadingBlock
  | TextBlock
  | ItemBlock
  | ContainerBlock
  | RawBlock
  | ImageBlock;

export interface ChecklistColumn {
  id: string;
  blocks: ChecklistBlock[];
}

export interface ChecklistPage {
  id: string;
  title: string;
  sourceFile: string;
  columnCount: PageColumnCount;
  columns: ChecklistColumn[];
}

export interface ChecklistDocument {
  schemaVersion: 1;
  id: string;
  name: string;
  aircraft: string;
  variant: string;
  updated: string;
  disclaimer: string;
  logoSrc: string;
  header: HeaderSettings;
  pages: ChecklistPage[];
}

export interface ImportedTemplateSummary {
  id: string;
  name: string;
  aircraft: string;
  variant: string;
  pages: number;
  sourceDirectory: string;
}

export interface ChecklistSelection {
  pageId: string;
  columnId: string;
  blockId: string | null;
}

export type ChecklistDropPosition = "before" | "after";

export interface ChecklistDropTarget extends ChecklistSelection {
  position: ChecklistDropPosition;
}

export type ChecklistMutator = (mutate: (draft: ChecklistDocument) => void) => void;
