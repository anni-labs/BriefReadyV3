# Local Use and Optional Deployment (BriefReady 10)

This release defaults to `Local-only` mode (`config.js` leaves `workerUrl` and `turnstileSiteKey` blank). Live Cloudflare Worker deployment, secret provisioning, and Gemini API activation remain deferred cleanly until Cloudflare service eligibility and authorized credentials are confirmed. Zero remote pushes, GitHub Pages deploys, or live secrets were created.

## 1. Static Frontend (Local & GitHub Pages)

- **Zero build step:** Open `index.html` directly via `file://` or host statically on GitHub Pages (`node_modules/` and `qa/` are development/verification files only).
- **Required runtime files for static hosting:**
  - `.nojekyll`
  - `index.html`, `tests.html`, `favicon.svg`, `style.css`
  - `words.js`, `privacy.js`, `rules.js`, `validator.js`, `trust.js`, `questions.js`, `testdata.js`, `tests.js`, `config.js`, `api.js`, `scope.js`, `replies.js`, `projects.js`, `pdf.js`, `client-form.js`, `workspace.js`, `app.js`, `site.js`
  - `fonts/` (OFL `.woff2` bundles & licenses)
  - `vendor/` (`pdf-lib.min.js` & licenses)
- Hash deep links (`#/workspace/projects`, `#/workspace/overview`, `#/workspace/share`, etc.) resolve directly without server rewrites.

## 2. Optional Cloudflare Worker & Gemini Setup

1. Create an isolated Cloudflare Worker project bundling `worker.js`, `privacy.js`, and `wrangler.toml` with SQLite Durable Object binding `QUOTA` (`Quota` class v1).
2. Configure environment variables and encrypted secrets (`npx wrangler secret put`):
   - `ALLOWED_ORIGIN` (exact HTTPS frontend origin, no trailing slash)
   - `GEMINI_MODEL` (active `generateContent` JSON-capable Gemini model ID)
   - `DAILY_LIMIT` (positive integer UTC daily quota cap, e.g. `100`)
   - `GEMINI_API_KEY` (Worker secret only — never placed in browser files or git)
   - `SENSITIVE_TERMS` & `TURNSTILE_SECRET` (optional)
3. Update `workerUrl` (and optional `turnstileSiteKey`) in `config.js` only after deploying an authorized endpoint, then click **Verify connection** in **Settings and privacy**.

## 3. Running Live Gemini Benchmarks

Once an isolated authorized Worker endpoint is configured:

```powershell
$env:BR_WORKER_URL = 'https://your-authorized-benchmark-worker.example'
$env:BR_ORIGIN = 'https://your-allowed-site.example'
node qa/benchmark.cjs --live > qa/live-result.json
```

`qa/benchmark.cjs` requires `--live`, rejects empty or insecure URLs, spaces requests (`8.1s`), and separates fallback outcomes from live Gemini performance.

