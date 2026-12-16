# BriefReady 10

Turn a client message into an evidence-backed brief. The default build runs locally in a modern browser. A server, account and API key are optional for this workflow.

## Start

Extract the entire ZIP and open index.html in Chrome. For a guided test choose Explore demo. For presentation timing see DEMO_SCRIPT.md. The demo folder contains actual output from a synthetic studio booking project.

## What changed since V9

- Select a requirement in Overview to inspect the full source context. Explicit page-count revisions and withdrawals keep a visible trail. Expense filtering, limited Marathi exclusion cues, compound negatives and tracking methods are handled locally.
- Project A and Project B headings trigger a split preview. Check the extracted sections first. Saving creates separate projects and leaves the combined draft open.
- Repeated unknown clauses share a clarification. Invalid proposals cannot be selected. The downloadable offline questionnaire sends only the numbered questions, options and a round identifier. The client downloads a text reply that the operator previews before accepting.
- Draft autosave and project library actions have separate labels. A library change is committed after a successful write. The full library loads after refresh. Large multi-project exports are partitioned for the importer.
- Team Share defaults to a masked intake copy with a fresh ID. A full private backup requires confirmation. Both the title and message can include personal data, even after best-effort masking.
- Local approvals from other files require a new review. PDF loads on demand in the multi-file build. The standalone build embeds its library for portability.
- The optional Worker separates instructions from client clauses. Browser checks enforce cloud size limits before consent.

## Data and limits

Draft autosave defaults on. Use private mode before pasting sensitive data. Existing library records stay on the device when you turn off autosave. Anyone with access to the same profile may be able to inspect data. Private work ends at reload. Clear all projects removes the local library and draft, but downloaded copies are separate.

Local storage depends on browser, file path and origin. For migration, keep the old file, download full private backups from that build, check the record counts and import into the new one. Keep all parts. A V9 library with more than 50 projects may have records hidden by its old loader. Avoid overwriting that library. If hosted at the same origin, V10 reads the existing storage keys. New file URLs can have separate storage.

Each project request supports 6,000 characters. Each imported JSON file supports 1 MiB and up to 250 records. A single record too large to import will stop the export with an error. The browser quota still applies. Project serialization retains bounded histories including 30 versions, 30 question rounds and 50 replies. Keep periodic backups. Review original wording after each analysis. Unstructured notes do not alter approved PDF decisions. File transfers are manual. A round identifier helps match replies and does not authenticate a sender.

## Source map

- index.html, style.css, site.js, app.js and workspace.js implement the site, navigation and workflow.
- words.js, rules.js, validator.js and trust.js implement extraction, local checks and evidence.
- questions.js, scope.js, replies.js and client-form.js implement decisions, question rounds and offline forms.
- projects.js, privacy.js and pdf.js implement serialization, masking and PDF. Vendor and font licenses are included.
- config.js, api.js, worker.js and wrangler.toml handle optional Gemini mode. Review DEPLOYMENT.md before configuring an authorized endpoint.
- qa/ contains the release checks. The original benchmark and scripts retain their dataset version names. verification/ contains logs from this build.

## Reproduce

Use Node 24 or newer. Run from the extracted project root in PowerShell with Chrome installed.

~~~powershell
npm.cmd ci --ignore-scripts
$env:BR_BROWSER="chrome"
npm.cmd run ci
npm.cmd run benchmark
node qa/standalone.cjs BriefReady-V10.html
$env:BR_APP="BriefReady-V10.html"
node qa/v10-browser.cjs
~~~

The standalone packager is optional. Rebuild after editing the source. To use the Playwright-managed browser instead, install Chromium through Playwright and leave BR_BROWSER unset.

## Verification boundaries

Windows, Node 26.15.0 and Chrome 158.0.8127.109 were used for this release. The full ci command returned zero. Ten inherited core scripts, the new node:test suite and eight Chrome scripts completed. All 31 node:test checks passed, including 18 cases from the earlier audit. Some cases overlap. They are regression checks after tuning. The legacy Round3 result remains 747/748 raw and 748/748 after the documented R3-01 payment mapping. Exact simulated AI matches were 15/22. All 22 avoided unsupported confirmations in those fixtures. No field accuracy, production capacity or live Gemini result was measured.

The optional Worker and third-party services were not deployed. There is no account-based cloud sync or verified remote signature. Devices other than Chrome desktop and simulated viewports were not tested. This is a hackathon build for human-reviewed drafts.
