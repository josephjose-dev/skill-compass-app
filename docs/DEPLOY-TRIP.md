# Demo trip deploy (#36)

Use only `scripts/deploy-trip.mjs`. It pins Demo 2.0 to site ID
`00000000-0000-0000-0000-000000000000` and Supabase DEV to
`your-project-ref`. It never uses the legacy deploy helper or key file.
Install with `npm ci`; use the reviewed Netlify CLI **27.12.0** outside the repo.
Pass its absolute `bin/run.js` path as `--cli` in each command. Existing CLI login
is used; the scripts do not log in or read/copy Netlify authentication tokens.

The example `$tripCli` is the reviewed CLI entrypoint, not a credential.

```powershell
$tripCli = 'C:/Users/HP/AppData/Local/npm-cache/_npx/da5c1b6ea715e8b4/node_modules/netlify-cli/bin/run.js'
node scripts/deploy-trip.mjs prepare --ai-mode fallback --env-file C:/Users/HP/Desktop/UNI/projects/compass-merge/local/.env --cli $tripCli
node scripts/deploy-trip.mjs draft --ai-mode fallback --env-file C:/Users/HP/Desktop/UNI/projects/compass-merge/local/.env --cli $tripCli
```

`prepare` builds isolated static and Function bundles, runs `npm run eval:gate`,
checks the before/after SHA-256, and scans every file and expanded ZIP entry for
full keys and eight-character prefixes. Receipts live in ignored `scratch/`.
The hash covers the built bytes, Function/runtime/data sources, gate and persona
inputs, manifest, lockfile and Netlify configuration. Changed inputs require a
new prepare. Gate output and scan counts are saved as sanitized ticket evidence.
Run `npm run check` before deployment. Draft never publishes.

Functions are packaged through the reviewed CLI's own zip-it-and-ship-it SDK,
with its supported `nodeBundler: none` setting. Netlify V2's default transformer
inlines local modules and breaks this application's existing relative
`import.meta.url` JSON reads. The explicit file allowlist preserves source paths,
the four reviewed runtime JSON records, reviewed trip Function dependencies,
and production packages identified by the authoritative lockfile. Development
dependencies and all env files are excluded. The legacy exec entrypoint is excluded from both the entrypoint list and every ZIP. Its old redirect can only reach a missing Function on this draft.

The prepared Function manifest is also staged in `.netlify/functions/manifest.json`,
the location the CLI reads for cached invocation metadata. Without it, passing
prebuilt ZIPs drops streaming mode and Functions return 502. The CLI's two-minute
cache timestamp is refreshed immediately before upload; the hash covers every
invocation descriptor and ZIP byte, excluding only that transient cache timestamp.
Preparation also adds an inert deployment metadata JSON file to each ZIP. The CLI
sends invocation mode only when uploading a ZIP; this marker forces a new Function
artifact instead of reusing a previously uploaded buffered version with identical
runtime bytes. Every marked ZIP is scanned and gated before upload.

The Netlify CLI's **per-deploy** `--env` / `--secret-env` overrides apply only to
deployed Functions. Site-wide environment variables are not modified. Values
travel on stdin to a worker, then through in-process CLI arguments; never through
OS argv, shell interpolation, a copied env file, raw output, or evidence.
Only the DEV URL and service-role/anon keys are selected in fallback mode.
`GEMINI_API_KEY` is neither required nor sent in fallback. In ai mode the college
paid key is selected, subject to the matching #34 PASS record. The database
password is never sent. Secret overrides stay Functions-only.
`AI_MODE` drives the runtime handlers and the build-generated landing disclosure
through the same fail-closed resolver. The prepared receipt binds that mode as
well as the exact build hash. Missing or unknown runtime modes select fallback.
Every deployment also sets `GEMINI_MODE=mock` and `ENV=PROTOTYPE`; the legacy
backend is never activated. Both live handlers reserve against the atomic spend
breaker before every provider send. CLI errors fail closed without printing raw
provider text. Existing published ID is checked before/after draft.

Current primary sources (checked 2026-10-12):
- [Functions environment values are captured at deployment](https://docs.netlify.com/build/functions/environment-variables/).
- [Draft deploys do not change the published deploy](https://docs.netlify.com/api-and-cli-guides/api-guides/get-started-with-api/).
- Installed CLI 27.12.0 `deploy --help` documents the per-deploy Functions-only overrides; `deploy/deploy.js` passes them to the new deploy's `environment` field.

Run the hosted smoke with the permalink and hash printed in sanitized deploy
evidence (never the primary site URL):

```powershell
node scripts/smoke-trip.mjs --url <draft-permalink> --build-hash <prepared-SHA-256> --env-file C:/Users/HP/Desktop/UNI/projects/compass-merge/local/.env
```

It completes two synthetic School 100 journeys, verifies only those Report IDs
and their feedback in DEV, and visits admin sign-in without sending an email or
authenticating. It marks only its own School 100 submit request `source: synthetic`
through the existing DEV contract and verifies that stored Source, zero axe violations, zero page
errors and zero third-party browser requests. Screenshots cover landing, quiz,
Personalised section, report, feedback and admin at 390 and 1280 pixels. It leaves
the two test records under normal retention; it never deletes records. No real
student data is read. A failed smoke saves `passed:false` and blocks publish.

## Separate publish command — do not run during draft delivery

Publishing waits for independent Claude review, coordinator #34 result, and the
owner's phone click-through recorded in `handoffs/HANDOFF-28-demo-trip.md`.
An explicit approval JSON must match `siteId`, `deployId`, `buildHash`, `aiMode`,
contain `ownerPhoneClickThrough` and `coordinatorRecord` verbatim from the handoff,
set `coordinatorIssue34` to `PASS` or `STOP`, and set `recordedInHandoff` to
`handoffs/HANDOFF-28-demo-trip.md`. AI requires PASS. An AI draft also requires
`--approval` with coordinator PASS bound to the prepared build hash.

```powershell
node scripts/deploy-trip.mjs publish --ai-mode fallback --approval <approval-json> --env-file C:/Users/HP/Desktop/UNI/projects/compass-merge/local/.env --cli $tripCli
```

Publish checks the matching successful smoke, exact-build gate and bundle scan,
then records the **then-current** published ID in `INVENTORY.md` and rollback
evidence **before** restoring the approved draft through the Netlify API. It
publishes the tested deploy; it does not rebuild or upload another version.
The one-step rollback command is recorded alongside that ID. A reviewer must
check approval provenance; a local JSON file is an operator guard, not a digital
signature. Local trusted operator access is assumed; the receipt is not tamper
proof against someone who can edit scripts and receipts together.

HANDOFF-25/26/27, `ai-demo` and `demo2-public-admin` are retired, never merged.

## Owner-authorised fix round, 2026-10-13
The owner requested a new fallback draft and deletion through the Netlify API of
old draft `6acd2e1cc3140982f61e237d`, after freshly proving it is unpublished.
Record site/deploy identity, published ID before/after, deletion acknowledgement
and subsequent 404 in ticket evidence. Do not delete the published deploy or
any other deploy in this fix round. Stop after committing and posting the new
permalink on #36. Do not publish.
