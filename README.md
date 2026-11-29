# Pixora

Pixora is an MIT-licensed design studio built with Laravel 13, Vue 3 and Inertia 3.

## What you can do

- Start with any of 18 searchable templates or a blank canvas. Choose from 7 canvas presets and resize a copy for any of 8 platform presets.
- Add text in 10 fonts, shapes, uploaded images and 73 searchable vector stickers. Style designs with 6 themes, gradients and 6 background patterns plus None.
- Move, resize, rotate, crop and arrange layers across multiple pages. Use snapping, keyboard shortcuts, undo and redo, platform safe-zone overlays and text clipping indicators.
- Autosave with revision checks, claim guest designs by creating an account, and share designs through remix links.
- Export a page as PNG, SVG, JPG or WebP, download multiple pages in a ZIP, or export and import editable JSON.

The machine-readable template catalog is available at `/templates-manifest.json`. It includes stable IDs, names, categories, dimensions, aspect ratios and tags.

## Self-hosting quickstart

Install Docker with the Compose plugin, then run this from the repository:

```sh
docker compose up --build -d web
```

Open [Pixora on port 8080](http://127.0.0.1:8080). Compose defaults to SQLite and
stores the database, local image uploads and generated application key in the
`pixora-data` volume. Those files survive container recreation. If you supply
`APP_KEY` yourself, keep the same value when recreating or restoring the app.
Back up externally supplied keys separately.

For hosted PostgreSQL, set `DB_CONNECTION=pgsql`, provide `APP_KEY`, and set
`DATABASE_URL` for the runtime role and `MIGRATION_DATABASE_URL` for the
migration role. The entrypoint uses the migration role before serving requests.
On Untasked/Fly, the platform supplies these values and the
`UNTASKED_STORAGE_*` configuration for managed uploads.

## Back up and restore SQLite

Run the following with the default Compose SQLite and local upload paths.
Choose a secure archive location outside the checkout. The archive contains
designs, uploaded images and the generated application key. Stop the web app
while creating the archive so the database and uploads are captured together.

```sh
backup=../pixora-backup.tar
docker compose stop web
(umask 077 && docker compose run --rm --no-deps -T --entrypoint tar web \
  -C /app/storage/app -cf - . > "$backup")
docker compose start web
```

Restore into a fresh Compose project name to create a new volume. Stop any app
using port 8080 before starting the restored app. If the original app used an
externally supplied `APP_KEY`, supply that same value to the restored app.

```sh
docker compose stop web
docker compose -p pixora-restored build web
docker compose -p pixora-restored run --rm --no-deps -T --entrypoint tar web \
  -C /app/storage/app -xf - < "$backup"
docker compose -p pixora-restored up -d web
```

Open a saved design and check that its uploaded images load. If you override
the database path outside the volume or use hosted PostgreSQL or managed
uploads, back up those stores separately.

## CLI and design handoff

Use the [Pixora CLI guide](docs/cli-and-handoff.md) to issue a scoped token, automate design work, and hand the editable draft to its Studio owner.

## Verify

```sh
npm ci
npm test
npm run typecheck
npm run build
docker compose -f compose.yaml config --quiet
docker compose build test
docker compose run --rm test php -d pcov.enabled=1 vendor/bin/pest --coverage --min=80 --coverage-text
```

Backend tests use an in-memory SQLite database. Browser tests require a running
application and system Chrome:

```sh
CHROME_PATH=/usr/local/bin/chrome-headless APP_URL=http://127.0.0.1:8080 npm run test:browser
```

## License

MIT. See [LICENSE](LICENSE).
