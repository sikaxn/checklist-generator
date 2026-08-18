# Checklist Generator

https://checklist.studenttechsupport.com/

Node/Vite app for turning checklist data into printable aviation checklist pages.

## Commands

```sh
npm install
npm run dev
npm run build
```

The template importer runs before `dev` and `build`. When the neighboring template repo is available, it reads `../checklists/src` and writes generated template data into this app under `src/generated`.

## Cloudflare Pages

Use these build settings:

```txt
Build command: npm run build
Build output directory: dist
Root directory: /
```

Cloudflare Pages only checks out this repository. It does not have the sibling `../checklists` repo that exists on the local machine, so the generated files in `src/generated` and the generated logo in `public/checklist-logo.png` must be committed. If `../checklists/src` is missing during deployment, the importer preserves the committed generated templates and embeds the committed logo.

To refresh templates, run `npm run import:templates` locally with `checklist-generator` next to the `checklists` repo, then commit the updated `src/generated` files.

## Template Attribution

Checklist templates are imported from the open source [`dpwiese/checklists`](https://github.com/dpwiese/checklists) repository. Thanks to that project for the template content and print-oriented layout foundation.

## Workflow

- Load an existing aircraft template from the toolbar.
- Edit document metadata, pages, columns, and blocks in the left panel.
- Use the live preview for printable layout.
- Export a reusable data file, export a standalone web page, or use Print to save a PDF from the browser.
