# GatePharma

Pharmacy question practice, timed mock tests, personal revision, and institution-managed assignments.

## Run locally

Requires Node.js 24 or newer. The application uses Node's bundled SQLite driver.

```powershell
npm ci
npm run dev
```

Open http://localhost:3000. Guests can practice without an account. Guest history stays in that browser. Registered accounts store progress on the server and can use it from another device.

For an optimized build:

```powershell
npm run build
npm start
```

## Administrator setup

No default administrator, demo login, password, or role-switching shortcut is installed. Create the first administrator on the server:

```powershell
npm run create-admin
```

The command asks for a name, email, optional institution, and a hidden password of 12–128 characters. It creates a new account only; it never overwrites an existing account. For non-interactive provisioning, provide the password through `GATE_ADMIN_PASSWORD` and use `--name`, `--email`, and optional `--institution` arguments. Do not commit credentials or pass passwords as command-line arguments.

Sign in with this account to create staff or student accounts, create batches, review or publish questions, and assign tests. Public registration creates student accounts only. Institution administrators manage students in their own institution; they cannot assign staff roles or manipulate questions. Educators manage their institution's question content and assignments. Super Admins can manage institutions and roles.

Students enroll using a real enrollment code generated for the batch. Completing an assignment creates a submission against its fixed paper. Other batches cannot view or take that assignment, and repeat submissions are rejected. Staff can view actual submission counts.

## Storage and deployment

Data is stored by default in `.local/gate-pharma.sqlite` with SQLite WAL journaling. `.local` is excluded from source control. Set `GATE_DB_PATH` to an absolute path on persistent storage to change this location. Keep database files private and back them up using a SQLite-aware backup process; a running WAL database consists of more than the main file alone.

Use a persistent Node server or container with Node 24+, HTTPS, and a writable persistent local volume. This SQLite configuration is intended for one application host. Multiple independent replicas need shared transactional database storage instead of separate local files. An ephemeral serverless filesystem will not retain account data.

Set `COOKIE_SECURE=true` behind an HTTPS reverse proxy. If the proxy rewrites the Host header, set `APP_ORIGIN` to the exact public origin (for example, `https://study.example.org`) for same-origin request validation. See `.env.example`. Accounts use salted scrypt password hashes and expiring opaque HttpOnly/SameSite cookies. Every protected API rechecks current role, status, and institution on the server.

## Question bank and grading

The original 370 records are preserved. The 310 complete records are published. Sixty incomplete matching records remain drafts and are excluded from all tests until an educator supplies the missing lists, mappings, options, and explanations. No replacement scientific content was invented.

All subjects use canonical IDs, including legacy aliases when filtering or importing. Published content must pass runtime validation. Custom institution content is visible only within that institution; institution-free content is public. The combined eligible pool is shuffled before limiting a drill, repeated prompts are excluded within generated papers, and choice display order is shuffled without changing answer keys. Original records are preserved.

- SINGLE, ASSERTION_REASON, TRUE_FALSE, and MATCH use a single choice.
- MULTI requires the entire correct set, with no extra answers.
- NUMERICAL accepts a finite decimal or scientific-notation value. Default absolute tolerance is `0.000001`; authors may set an explicit non-negative tolerance.
- Correct answers earn 4 marks, incorrect answers lose 1, and skipped questions earn 0. Negative totals are retained.
- Accuracy is correct divided by attempted; attempt rate is attempted divided by total. All views use the same scoring functions.

CSV and tab-separated spreadsheet imports support quoted multiline fields and escaped quotes. Required headers are `subject,question,correct`; add `type,difficulty,explanation` and choice columns `optionA` through `optionJ` as appropriate. Explanation is required for valid content. For MULTI, separate answer keys using semicolons (for example, `A;B;D`). For NUMERICAL, put the value in `correct`, omit choice columns if desired, and optionally add `tolerance`. Matching prompts must include both lists on separate lines. Invalid records are reported instead of guessed. Each submitted import is transactional.

Raw SVG markup is not accepted. Use built-in structure illustrations or an HTTP/HTTPS image URL.

## Session recovery and earlier browser data

Active sessions keep their original paper, answers, start time, and deadline when the page reloads. Signed-in sessions also autosave to the server. A retake starts a new attempt and resets its deadline. Completed reports retain the original paper, candidate, and elapsed time even if questions later change.

Existing version-1 browser history and bookmarks are read in guest mode; the old keys are not deleted or overwritten. Old results without an original question snapshot are labelled as legacy and cannot produce a reconstructed scorecard. Corrupted historical results from the previous expiry bug cannot be recovered from empty saved answers. Browser data is not automatically attached to whichever account next signs in. Staff can use “Recover previous browser questions” in Administration to validate and recover complete old questions for review, and download incomplete originals for repair. Old simulated identities, roles, and enrollment state are not trusted as real accounts.

## Verification

```powershell
npm run lint
npm test
npm run build
npm run typecheck
npm run test:integration
npm audit
```

Integration tests start their own production server on an available loopback port and use a fresh temporary SQLite file, independent of your application database. The domain tests cover all published records, type-specific grading, negative marks, skips, subject statistics, streaks, CSV/TSV handling, unsafe markup, and shuffled pools. Integration checks cover authorization, institution isolation, durable writes, session snapshots and expiry, assignment submissions, and import rollback.

The dependency override for `@typescript-eslint/typescript-estree` selects patched minimatch 11 because its current upstream range still includes affected minimatch 10. ESLint 9 is retained for the peer versions currently required by Next's lint plugins. Revisit the override when that upstream range is updated.
# Gate_Pharma_v1 
