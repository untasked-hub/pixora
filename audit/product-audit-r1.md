# Pixora product audit — round 1

## What it does
Pixora is an MIT-licensed browser design studio (Laravel 13 + Vue 3 + Inertia) for quick social graphics, posters and slides, with no signup needed. Live at https://pixora.untasked.run.

## How it works
- A template gallery (search and categories) opens into an SVG canvas editor.
- Elements: text, rectangles, circles, gradient fills, opacity. Drag, resize, rotate, page snapping.
- Layers: select, duplicate, move forward/backward. Multi-page documents. Undo/redo, keyboard shortcuts.
- Autosave to Postgres, scoped to an anonymous session cookie, with revision-conflict protection.
- Export: PNG of the current page, plus a JSON backup/import of the whole document.

## Pros
- No account and no friction. It opens straight into a usable editor.
- Saves to the server (not localStorage) and guards against conflicting revisions.
- Open source, tested (11 backend tests, 95% coverage), and fast with no external dependencies.

## Cons / gaps
- No image upload. This is the biggest gap compared with any design tool.
- Saves are tied to the session cookie. Clearing cookies loses your work, and there is no share link.
- PNG export covers only the current page. There is no multi-page PDF or ZIP export.
- Typography is limited: few fonts, no letter spacing or line height controls.
- No grouping, alignment tools, or drag reordering of layers.

## Vision
Pixora is the fastest no-signup, open-source way to make a polished social graphic or slide. You pick a template, edit it, and export it in under a minute. Your work is saved on the server and you can come back to it from a share or resume link.
