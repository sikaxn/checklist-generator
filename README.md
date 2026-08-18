# Checklist Generator

Node/Vite app for turning checklist data into printable aviation checklist pages.

## Commands

```sh
npm install
npm run dev
npm run build
```

The template importer runs before `dev` and `build`. It reads `../checklists/src` and writes generated template data into this app under `src/generated`.

## Template Attribution

Checklist templates are imported from the open source [`dpwiese/checklists`](https://github.com/dpwiese/checklists) repository. Thanks to that project for the template content and print-oriented HTML/CSS layout foundation.

## Workflow

- Load an existing aircraft template from the toolbar.
- Edit document metadata, pages, columns, and blocks in the left panel.
- Use the live preview for printable layout.
- Export JSON for reusable data, export standalone HTML, or use Print to save a PDF from the browser.
