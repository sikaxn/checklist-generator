import { Buffer } from "node:buffer";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { load } from "cheerio";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDir, "..");
const sourceRoot = path.resolve(projectRoot, "../checklists");
const configuredSourceDir = process.env.CHECKLIST_SOURCE_DIR;
const sourceDir = configuredSourceDir ? path.resolve(projectRoot, configuredSourceDir) : path.join(sourceRoot, "src");
const generatedDir = path.join(projectRoot, "src/generated");
const templatesPath = path.join(generatedDir, "templates.json");
const logoPath = path.join(projectRoot, "public/checklist-logo.png");
const logoDataPath = path.join(generatedDir, "logoData.ts");
const logoToken = "__CHECKLIST_LOGO__";
const defaultHeaderSettings = {
  showLogo: true,
  showName: true,
  showVariant: true,
  showUpdated: true,
  showDisclaimer: true,
};

function slugify(value) {
  return String(value)
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "checklist";
}

function cleanText(value) {
  return String(value ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t\r\n]+/g, " ")
    .trim();
}

function directChildren($, element) {
  return $(element).children().toArray();
}

function classList($, element) {
  return cleanText($(element).attr("class") ?? "");
}

function hasClass($, element, className) {
  return classList($, element).split(/\s+/).includes(className);
}

function elementText($, element) {
  return cleanText($(element).text());
}

function normalizeImageSource(src) {
  if (!src) {
    return "";
  }

  if (path.basename(src) === "dpwiese-logo.png") {
    return logoToken;
  }

  return src;
}

function parseItemRow($, element, id) {
  const left = $(element).children(".item-column-left").first();
  const center = $(element).children(".item-column-center").first();
  const right = $(element).children(".item-column-right").first();

  if (left.length === 0 && right.length === 0) {
    return null;
  }

  return {
    id,
    kind: "item",
    className: classList($, element) || "item-row",
    label: cleanText(left.text()),
    action: cleanText(right.text()),
    centerText: cleanText(center.text()) || ".........................................................",
    labelClassName: classList($, left[0]) || "item-column item-column-left",
    actionClassName: classList($, right[0]) || "item-column item-column-right",
  };
}

function parseBlock($, element, idPrefix, logoDataUri) {
  const tagName = String(element.tagName ?? "").toLowerCase();
  const id = `${idPrefix}-${slugify(tagName || "block")}`;
  const className = classList($, element);

  if (tagName === "img") {
    return {
      id,
      kind: "image",
      className: path.basename($(element).attr("src") ?? "") === "dpwiese-logo.png"
        ? `${className} checklist-logo`.trim()
        : className,
      src: normalizeImageSource($(element).attr("src") ?? ""),
      alt: $(element).attr("alt") ?? "Logo",
      width: $(element).attr("width") ?? "100%",
    };
  }

  if (tagName === "h2" || tagName === "h3" || tagName === "h4") {
    return {
      id,
      kind: "heading",
      className: className || "heading",
      level: tagName,
      text: elementText($, element),
    };
  }

  if (hasClass($, element, "item-row")) {
    const item = parseItemRow($, element, id);

    if (item) {
      return item;
    }
  }

  if (
    hasClass($, element, "unhighlight") ||
    hasClass($, element, "unhighlight-roomy") ||
    hasClass($, element, "recovery") ||
    hasClass($, element, "item-row-special")
  ) {
    return {
      id,
      kind: "text",
      className,
      text: elementText($, element),
    };
  }

  if (
    tagName === "div" &&
    ["prime", "magneto", "recovery-box", "highlight", "highlight-blue", "notice"].some((containerClass) =>
      hasClass($, element, containerClass),
    )
  ) {
    const blocks = directChildren($, element).map((child, index) =>
      parseBlock($, child, `${id}-${index + 1}`, logoDataUri),
    );

    return {
      id,
      kind: "container",
      className,
      blocks,
    };
  }

  return {
    id,
    kind: "raw",
    className,
    html: $.html(element),
  };
}

function parsePage(html, sourceFile, documentId, pageIndex, logoDataUri) {
  const $ = load(html, { decodeEntities: false });
  const title = cleanText($("title").first().text()) || path.basename(sourceFile, ".html");
  const colContainer = $(".col-container").first();
  const columns = colContainer.children(".col").toArray().map((column, columnIndex) => ({
    id: `${documentId}-page-${pageIndex + 1}-column-${columnIndex + 1}`,
    blocks: directChildren($, column).map((child, blockIndex) =>
      parseBlock($, child, `${documentId}-p${pageIndex + 1}-c${columnIndex + 1}-b${blockIndex + 1}`, logoDataUri),
    ),
  }));

  while (columns.length < 3) {
    columns.push({
      id: `${documentId}-page-${pageIndex + 1}-column-${columns.length + 1}`,
      blocks: [],
    });
  }

  return {
    id: `${documentId}-page-${pageIndex + 1}`,
    title,
    sourceFile,
    columnCount: 3,
    columns: columns.slice(0, 3),
  };
}

function inferAircraftName(directoryName) {
  return directoryName
    .split("-")
    .map((part) => part.toUpperCase())
    .join(" ");
}

function inferNameFromFirstPage(page, fallback) {
  const firstHeading = page.columns
    .flatMap((column) => column.blocks)
    .find((block) => block.kind === "heading" && block.className.split(/\s+/).includes("heading"));

  return firstHeading?.text || fallback;
}

function inferVariantFromFirstPage(page) {
  const headings = page.columns
    .flatMap((column) => column.blocks)
    .filter((block) => block.kind === "heading")
    .slice(0, 4)
    .map((block) => block.text)
    .filter(Boolean);

  return headings[1] ?? "";
}

function inferUpdatedFromPages(pages) {
  for (const page of pages) {
    for (const column of page.columns) {
      for (const block of column.blocks) {
        if (block.kind === "text" && /^updated\b/i.test(block.text)) {
          return block.text.replace(/^updated\s*/i, "").trim();
        }
      }
    }
  }

  return "";
}

async function buildLogoDataUri() {
  if (!existsSync(logoPath)) {
    return "";
  }

  const logo = await readFile(logoPath);
  return `data:image/png;base64,${Buffer.from(logo).toString("base64")}`;
}

async function importTemplates() {
  await mkdir(generatedDir, { recursive: true });

  if (!existsSync(sourceDir)) {
    const logoDataUri = await buildLogoDataUri();

    if (!existsSync(templatesPath)) {
      await writeFile(templatesPath, "[]\n");
    }

    if (logoDataUri) {
      await writeFile(logoDataPath, `export const logoDataUri = ${JSON.stringify(logoDataUri)};\n`);
    } else if (!existsSync(logoDataPath)) {
      await writeFile(logoDataPath, 'export const logoDataUri = "";\n');
    }

    console.warn(`Checklist source directory not found: ${sourceDir}`);
    console.warn("Using existing generated checklist templates. Run this script locally with the source repo available to refresh them.");
    return;
  }

  const logoDataUri = await buildLogoDataUri();
  const entries = await readdir(sourceDir, { withFileTypes: true });
  const directories = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right));

  const templates = [];

  for (const directory of directories) {
    const templateDir = path.join(sourceDir, directory);
    const files = (await readdir(templateDir))
      .filter((file) => file.endsWith(".html"))
      .sort((left, right) => left.localeCompare(right));

    if (files.length === 0) {
      continue;
    }

    const documentId = slugify(directory);
    const pages = [];

    for (const [pageIndex, file] of files.entries()) {
      const fullPath = path.join(templateDir, file);
      const html = await readFile(fullPath, "utf8");
      pages.push(parsePage(html, `${directory}/${file}`, documentId, pageIndex, logoDataUri));
    }

    const aircraft = inferAircraftName(directory);
    const name = inferNameFromFirstPage(pages[0], aircraft);

    templates.push({
      schemaVersion: 1,
      id: documentId,
      name,
      aircraft,
      variant: inferVariantFromFirstPage(pages[0]) || directory,
      updated: inferUpdatedFromPages(pages),
      disclaimer: "POH/AFM takes priority over this checklist.",
      logoSrc: logoToken,
      header: { ...defaultHeaderSettings },
      pages,
    });
  }

  await writeFile(templatesPath, `${JSON.stringify(templates, null, 2)}\n`);
  await writeFile(logoDataPath, `export const logoDataUri = ${JSON.stringify(logoDataUri)};\n`);
  console.log(`Imported ${templates.length} checklist templates from ${sourceDir}`);
}

importTemplates().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
