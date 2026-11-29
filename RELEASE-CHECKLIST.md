# Pixora release acceptance checklist

This is a release handoff, not evidence of a deployed product. The source is MIT
licensed, but no public source repository or hosted release has been provisioned.

## Current evidence

Last recorded verification before this checklist:
- Pest: 11 tests, 61 assertions, 95% backend coverage.
- Frontend typecheck and production build passed.
- Four Node document-model tests passed.
- Browser journey covers creation, duplication, undo/redo, multiple pages,
  session save/reopen, and PNG/JSON downloads.

Re-run verification on the final commit; these results do not cover an image
upload implementation, production database, or hosted release.

## External prerequisites

- [ ] Existing hosting consent question answered before provisioning resources.
- [ ] Canonical visitor-upload API request and response schema available.
  Documentation issue: `01m785tphncdb3zj2tpbk3nfv0`.

Do not send another duplicate consent question or guess gateway field names.

## Managed image acceptance

- [ ] Server authorizes upload intents and file reads for the current session.
- [ ] Browser uploads directly using the gateway-issued URL; storage bearer
      credentials never reach the browser or source files.
- [ ] Complete the upload and poll its status, including failure states.
- [ ] Persist the managed file id in document data, never signed URLs or keys.
- [ ] Reload, autosave, page changes, movement and resizing do not reupload.
- [ ] Duplicating an image references the same managed file id.
- [ ] Enforce raster file types and size limits; reject SVG and invalid content.
- [ ] An unrelated session cannot resolve another session's asset.
- [ ] Export embeds authorized image bytes so PNG export works after reopening.
- [ ] JSON import handles missing or unauthorized file references explicitly.
- [ ] Add backend, model and browser regression coverage for this flow.

## Source and deployment

1. Provision the approved hosted app with PostgreSQL and storage. Create its
   linked source repository and check it out through the repository tools.
2. Generate the application key into the secret vault, not source. Confirm
   `APP_NAME=Pixora`, HTTPS URL handling, production debug disabled, secure
   session cookies, and a documented session lifetime.
3. Run the README verification commands. Validate Compose with injected preview
   credentials; do not add a second database service.
4. Commit actual source bytes including Dockerfile and `untasked.yaml`, push,
   open a change, run checks, and merge to the canonical branch.
5. Preview using the approved hosted app resources. Confirm schema migrations
   use the migration role, while web requests use the runtime role.
6. Build a canonical-branch release. Wait for the build event rather than poll.
7. Deploy a candidate; require a successful live probe. Smoke-test the candidate
   with a fresh browser context: template creation, drag/resize/rotate, layer
   reorder, undo/redo, multiple pages, image upload/reopen, save/reopen and
   PNG/JSON export. Check browser errors and failed network requests.
8. Promote only a passing candidate. Capture a screenshot of the stable URL.
9. Publish an app publication linked to the hosted app, with the stable
   screenshot. Require `publication_check_front.ok=true` before sharing it.
10. Mark the mission complete only after the promised core delivery is real.

## Honest launch boundaries

Describe anonymous session-scoped storage accurately. Do not claim account
sync, collaboration, video editing, advanced masking, or full Canva parity.
Image upload must remain listed as unshipped until its tests and smoke check
pass. The README lists the current feature scope and roadmap.
