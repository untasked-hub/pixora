# Pixora CLI and Studio handoff

The Pixora CLI runs on Node.js 18 or newer and uses Node’s built-in modules. From the Pixora checkout, run `node cli/pixora.mjs --help` or `npx pixora --help`. To make `pixora` available from another directory, link the checkout with `npm link`.

## Issue a token

1. Sign in to Studio and open **API & CLI**.
2. Name the token, select its abilities and expiry, then select **Create token**.
3. Copy the token or use the quickstart shown in the dialog. Store the token securely. The dialog reveals the value only when Studio creates it.
4. To end access, open **API & CLI** and select **Revoke** beside the token.

```sh
export PIXORA_URL="https://pixora.untasked.run"
export PIXORA_TOKEN="<token from Studio>"
npx pixora templates list --json
```

`PIXORA_URL` defaults to `https://pixora.untasked.run`. Pass `--url <baseUrl>` or `--token <bearerToken>` to override environment values for a command. Use an environment variable to keep the token out of command arguments. The template catalog is public and checks `templates:read` when a token is supplied. Use `designs:read` to list, fetch, lint, or render designs and to download artifacts. Use `designs:write` to create and patch drafts and create share links. Command-only patches also need `designs:read` to fetch the current ETag.

## Commands

| Command | Result |
| --- | --- |
| `templates list [--category <category>]` | List templates, optionally filtered by case-insensitive category. |
| `designs list` | List designs owned by the token’s account. |
| `designs get <id>` | Read a draft, including its document, revision, and Studio URL. |
| `designs create --template <templateId> [--title <title>] [--width <px>] [--height <px>] [--document <file.json>]` | Create a draft. A document file takes precedence over the template and can be used without one. It supplies the default title. Canvas dimensions are 100–4096 px. Changing them keeps existing layer coordinates. |
| `designs patch <id> [--title <title>] [--document <file.json>] [--commands <file.json>] [--command '<json>']` | Rename the draft, replace its document, or apply layer commands. A document file is the design document object. A commands file can contain one command object or an array. |
| `designs lint <id>` | Inspect draft issues, counts, and suggested fixes. |
| `designs render <id> [--format png\|jpeg\|webp\|svg\|pdf] [--scale <n>] [--quality <n>] [--transparent] [--wait] [--poll-interval <ms>] [--timeout <ms>] [--out <path>]` | Render the first page of the current revision, or every page for PDF. Defaults to PNG. Scale accepts 1, 2, or 3, and SVG uses the original dimensions. Set JPEG or WebP quality from 1 to 100 (default 90). Use `--transparent` to remove the page fill from PNG, WebP, or SVG. Providing `--out` waits and downloads the artifact. |
| `renders status <renderId> [--wait] [--poll-interval <ms>] [--timeout <ms>]` | Read render status once or wait for completion. |
| `renders download <renderId> --out <path>` | Save a completed artifact to a file. |
| `designs share <id> [--scope view\|comment\|remix] [--expires-at <ISO timestamp>]` | Create a scoped share link. The default scope is `view`. |
| `designs handoff <id> [--create-share] [--scope view\|comment\|remix] [--expires-at <ISO timestamp>]` | Return `design_id`, `title`, `studio_url`, and `updated_at`. With `--create-share`, also return `share_url`. |

Use `--json` for one compact JSON value on stdout. The CLI unwraps the API’s `data` envelope, and `designs share` returns the share response with `url` and `share_link`. Errors go to stderr with exit code 1. Polling defaults to a 1,000 ms interval and a 120,000 ms timeout.

A combined patch writes the title and document first, then applies the file commands, then the inline command. The CLI passes the current revision ETag to each command. If a command fails, earlier accepted changes remain saved. Inspect the current draft before retrying.

## Hand a draft to its owner

```sh
npx pixora templates list --category Social --json
npx pixora designs create --template make-room-for-wonder --title "Agent draft" --json
npx pixora designs get "$DESIGN_ID" --json
npx pixora designs patch "$DESIGN_ID" --commands commands.json --json
npx pixora designs lint "$DESIGN_ID" --json
npx pixora designs render "$DESIGN_ID" --format png --out preview.png --json
npx pixora designs handoff "$DESIGN_ID" --create-share --scope comment --json
```

Set `DESIGN_ID` to the ID from the creation response. Use the page and element IDs from the returned document in layer commands. For example, a `set_text` command takes `page_id`, `element_id`, and `text`.

Send the owner the `studio_url`, which opens the same draft with `/?design=<id>`. If Studio prompts for sign-in, the owner signs in to the account that issued the token and Studio opens the draft automatically. The owner can change the design and save it from the editor. The agent can fetch the same ID again to read the human’s saved changes.

Use `share_url` to invite reviewers with view, comment, or remix access. A remix creates a separate design. The Studio URL for editing the original requires ownership.

### Export and publish from Studio

Open **Export** to download the current page, a custom range such as `1-2,4`, or every page. Image collections download as ZIP archives. PDF collects the selected pages into a single document. Scale sets raster resolution, and PDF preserves the physical size of the original canvas at 96 pixels per inch.

In **Share**, create a link, then open its **Embed** section to copy a responsive 16:9 or fixed 640 × 360 iframe. Shared pages include social previews, and visitors can download the page they are viewing as PNG, SVG, or PDF. Public previews may be cached for up to five minutes.

For API v1 renders, use `page_index` for a single page. Omit it to export the entire design as PDF or page zero in image formats. Server raster exports cap the longest edge at 4096 pixels and preserve the aspect ratio. JPEG artifacts use the `.jpg` extension.
