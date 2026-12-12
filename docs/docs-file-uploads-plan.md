# Docs: uploaded files — plan

Status: plan only (2026-12-07). Nothing built. Storage: **Cloudflare R2**.
We chose R2 over Supabase Storage because Supabase's free plan allows about
1 GB of storage, about 5 GB of downloads a month and 50 MB per file. R2 has
about 10 GB free and charges nothing for downloads. The database stays on
Supabase.

## Why

Today a Doc is a link. The chapter's bylaws, risk forms, composite photos and
slide decks live in some officer's Google Drive and are linked from here. When
that officer graduates or tidies their Drive, the link dies or goes
"request access", and the chapter loses the file. Uploading puts the file in
the chapter's own space, so it survives officer turnover. That is the user
value, and it's the line to hold when trimming scope. It is not about
replacing Google Drive. Links stay first-class.

Who it helps: secretaries and presidents who hold the paperwork, and every
member who has hit "you need access" on a bylaws link.

## What the user sees

- **Add** on /docs becomes two tabs on the same sheet: *Paste a link* (today)
  and *Upload a file*. Dropping a file anywhere on the /docs page (officers
  only) opens the sheet on the Upload tab with the file in it. The title is
  pre-filled from the filename minus its extension.
- While it uploads the row shows a progress bar. If it fails the row says why,
  in plain words, and offers to retry.
- A file row looks like a link row. The host is replaced by `PDF · 2.4 MB`, the
  kind icon comes from the file type, and the open arrow opens it.
- **Opening a file:** PDFs and images open in the existing preview panel (the
  same place an embeddable link opens). Word, Excel and PowerPoint files
  download. The ⋯ menu gains *Download* and *Replace file*. *Edit* changes the
  title, description and folder. A file has no URL to edit.
- **Storage meter:** one line at the foot of /docs for officers:
  `340 MB of 2 GB used`. Settings → Billing shows the same figure next to seats.
- **Hitting a limit**, with the message shown at pick time, before any upload:
  - too big: "That file is 31 MB. Files can be up to 25 MB."
  - wrong type: "ChaptOS can store PDFs, Office files, images and text files."
  - storage full: "Your chapter has used 2 GB of 2 GB. Delete old files or
    move up a plan for more room." Officers who can manage billing also get a
    link to it.

Members can open and download. Only `MANAGE_DOCS` can upload, replace or delete.
That is the same gate as adding a link today.

## Limits

| | Free (1–4) | Standard (5–50) | Pro (51–120) | Custom |
|---|---|---|---|---|
| Per file | 25 MB | 25 MB | 25 MB | 25 MB |
| Chapter total | 100 MB | 2 GB | 5 GB | 10 GB (raise by quote) |

Plus:
- **Types (checked from the file's bytes, never its name):** PDF, DOCX, XLSX,
  PPTX, CSV, TXT/MD, JPEG, PNG, WebP, HEIC. Never HTML, SVG, executables, zips
  or legacy .doc/.xls (OLE). The browser opens HTML and SVG as pages, so they
  can carry script. Zips and executables are where malware comes from.
- **Rate:** 30 uploads per member per day, plus a burst guard of 10 per minute
  (the same numbers as Ask Chapt attachments).
- **Going over the limit never deletes anything.** If a chapter drops to a
  smaller plan, or its subscription lapses, its files stay readable. Only new
  uploads stop until it is back under the limit.

Why these numbers:
- **25 MB per file** fits a 150-page scanned PDF, a photo-heavy slide deck or a
  full-resolution composite. It keeps out video, which belongs on YouTube or
  Drive. R2 itself allows objects up to about 5 GB per single upload, so the
  cap is ours to choose.
- **Chapter totals:** 2 GB is roughly 400 typical 5 MB PDFs, far more than a
  chapter's real paperwork. The cost on R2 (check current pricing before
  launch):
  - **Storage:** about 10 GB free, then about $0.015/GB-month. A full 5 GB Pro
    chapter costs about 7.5¢ a month against $65.
  - **Downloads (egress):** free. This is why we chose R2. A 25 MB file opened
    by 120 members is 3 GB, and on R2 that costs nothing.
  - **Requests:** about 1M writes and 10M reads a month are free. Past that,
    roughly $4.50 per million writes and $0.36 per million reads. Not a
    concern at this scale.
  - **Start conservative:** raising a limit is a one-line change, and lowering
    one breaks chapters already above it.
- **Platform-wide budget:** with every chapter at its cap, the 10 GB free tier
  holds about 100 Free chapters, 5 Standard or 2 Pro. In practice chapters
  use a small fraction of their cap. Past 10 GB it is still about $15 per TB a
  month.
- **Free gets 100 MB.** That is enough to try the feature with the bylaws and a
  few forms, and not enough to use as free file hosting.

All of these numbers live in one `lib/docs/file-limits.ts`, like
`lib/files/limits.ts`. That file is pure, so the client can show limits at
pick time.

## How it works

### Upload goes straight to storage, not through our server

Vercel caps a request body at about 4.5 MB. That is why receipts and Ask Chapt
files are capped at 4 MB. To allow 25 MB the bytes skip our server:

1. `POST /api/docs/uploads` sends `{ filename, sizeBytes, mimeType, folderId? }`.
   The server checks the permission, the claimed size against the per-file cap,
   the rate limit and the chapter quota. Pending reservations count against the
   quota (see below). It then creates a `DocUpload` reservation row and returns
   a **presigned PUT URL** for a fresh R2 key, valid for 15 minutes.
   - **`Content-Length` is a signed header**, set to the declared size. R2 then
     rejects a PUT of any other size. A client can't reserve 1 MB and upload
     25 MB. This replaces the bucket-level size cap Supabase would have given us.
   - **`Content-Type` is signed too**, so the stored type is the one we approved.
2. The browser PUTs the file to that URL with XHR, which gives a progress bar.
   If the upload fails or the URL expires, the client asks for a new URL for
   the same reservation (`POST /api/docs/uploads/[id]/url`). It doesn't start over.
3. `POST /api/docs/uploads/[id]/complete` sends `{ title, description?, folderId? }`.
   The server then:
   - calls `HeadObject` to get the real size. If the object is missing, the
     call returns 409 "upload didn't finish". If it is over the cap, the server
     deletes it and returns 400. The signed length makes the oversize case
     defence in depth;
   - runs a ranged `GetObject` (`Range: bytes=0-4095`) and sniffs the type with
     the same sniffers as receipts and `lib/files/sniff.ts`. For a zip-shaped
     file, it peeks the entries to tell DOCX, XLSX and PPTX apart. A file that
     sniffs wrong is deleted and returns 400;
   - re-checks the quota under a per-org advisory lock (`lib/billing/lock.ts`
     pattern). Two officers uploading at once can't both squeeze past the limit;
   - creates the `Doc` and deletes the reservation, then emits `doc.created`.

`sha256` is dropped from the model. Computing it would mean downloading the
whole object on complete, and all it bought was an "already uploaded" hint.
The model gets it back if Phase 5 downloads the whole file anyway.

### Storage (R2)

- **One private bucket**, `chaptos-docs`. Public access stays off: no `r2.dev`
  subdomain and no custom domain. Only presigned URLs reach it, so the app is
  the only gate. Same posture as receipts.
- **One bucket for dev and prod.** Both environments share one database
  ([[dev-prod-shared-db-stripe-modes]]). Separate buckets would leave Doc rows
  that prod can't open, the same trap as the Stripe test-mode customer ids.
  Local dev therefore writes real objects into the real bucket, which is fine
  because they are tied to real rows. Isolated `:3100` work with a throwaway
  Postgres uses a `dev/` key prefix (`R2_KEY_PREFIX=dev/`), so its objects
  don't mix with real chapters'.
- **Key:** `org-<orgId>/<uuid>.<ext>`. The org prefix lets deleteOrg clear it in
  one sweep. The random name means a replaced file's old links stop working.
- **CORS on the bucket**, so the browser can PUT directly. Allowed origins:
  `https://chaptos.com`, preview domains and `http://localhost:3000`. Allowed
  methods: `PUT` only (reads are navigations, not fetches). Allowed headers:
  `content-type` and `content-length`. Kept in `infra/r2-cors.json` and applied
  with `wrangler r2 bucket cors set`.
- **Credentials:** an R2 API token scoped to *Object Read & Write* on this one
  bucket only, never an account-wide token. Env vars:
  `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`,
  `R2_KEY_PREFIX` (optional). Server-only; never `NEXT_PUBLIC_`.
- **SDK:** R2 speaks the S3 API, so `@aws-sdk/client-s3` and
  `@aws-sdk/s3-request-presigner` work, with endpoint
  `https://<account>.r2.cloudflarestorage.com` and region `auto`. These are new
  dependencies, server-only. They must never be imported from anything that
  reaches the client bundle ([[lib-client-bundle-boundary]]).
- **One module, `lib/storage/doc-files.ts`**, the only place that knows R2
  exists: `presignPut`, `presignGet`, `head`, `readHead`, `remove`,
  `removeOrgPrefix` (ListObjectsV2 + DeleteObjects in batches of 1000). Missing
  env means the feature reports itself unavailable, and the Upload tab hides.
  The rest of the plan never talks to R2 directly. Moving receipts and Ask
  Chapt files onto R2 later is possible, but out of scope.

### Opening a file

- `GET /api/docs/[id]/open` checks that the caller is a member of the org (any
  member), then 302-redirects to a **5-minute presigned GET**. The signature
  carries the response overrides:
  - `ResponseContentDisposition`: `inline` for PDF and images, `attachment`
    for everything else, with the original filename (RFC 5987-encoded);
  - `ResponseContentType`: the sniffed type.
  The file is served from `*.r2.cloudflarestorage.com`, never from
  chaptos.com. So even a file that slipped past sniffing can't run script as
  our site.
- `X-Frame-Options` from R2 does not block our preview panel, but verify that
  an inline PDF renders in the panel's iframe in Chrome and Safari in Phase 2.
  If it doesn't, fall back to opening in a new tab.
- Five minutes, not receipts' 60 seconds: a PDF in the preview panel is still
  loading pages after a minute. A signed link is still a bearer link for those
  five minutes. That's acceptable for docs any member can already open. It is
  not acceptable for receipts, which is why they keep 60 seconds.
- A signed-out visitor is redirected to `/login?next=…`, not given a 401 JSON
  body. That is what makes old app builds work (below).

### Data model (additive)

```prisma
model Doc {
  // …existing…
  url        String          // links: the link. files: absolute https://chaptos.com/api/docs/<id>/open
  kind       String  @default("link")   // DocKind: "link" | "file", CHECK-constrained
  storagePath String?        // files only: the R2 key; never sent to clients
  fileName   String?         // original name, display only (≤120 chars)
  mimeType   String?         // from sniffing, not the browser
  sizeBytes  Int?            // from HeadObject, not the browser
}

model DocUpload {           // pending reservations; org-scoped, RLS org_isolation
  id             Int      @id @default(autoincrement())
  organizationId Int
  createdById    Int
  storagePath    String   @unique
  declaredBytes  Int
  expiresAt      DateTime
  @@index([organizationId])
  @@index([expiresAt])
}
```

`url` stays non-null and stays a real https URL, so the wire contract holds.
Usage is `SUM(sizeBytes) WHERE kind='file'` plus live `declaredBytes`, one
aggregate query. There is no counter column to drift out of step.

Migration checklist (from past incidents): GRANT on `DocUpload_id_seq` to
`figurints_app` ([[app-role-sequence-grants]]); the new table gets
`org_isolation` only ([[enforcing-rls-tables-invisible-to-plain-prisma]]);
`DocUpload` joins `deleteOrg` and the guard test in `delete-org.test.ts`
([[org-delete-polls-fk]]); add `ctx.db.docUpload` wrapper in `lib/db/tenant.ts`.

### Wire contract (lib/api-types/docs.ts), additive only

```ts
interface Doc {
  // …existing, unchanged…
  kind: "link" | "file";
  /** Set when kind = "file". */
  file: { name: string; mimeType: string; sizeBytes: number } | null;
}
interface DocStorage { usedBytes: number; limitBytes: number; maxFileBytes: number }  // GET /api/docs/storage
```

**Old app builds** don't know `kind`. They see `url` = `…/api/docs/<id>/open`
and open it in the in-app browser. If the user isn't signed in there, they get
the login page and then the file. That is clunky but it works, so we don't need
to raise `MOBILE_MIN_VERSION`.

### Cleanup: no orphan files

- **Delete doc** removes the R2 object after the row delete, best-effort and
  logged. Same as `removeReceiptObjects`.
- **Replace file** uploads to a new path, swaps the row's columns and removes
  the old object.
- **Abandoned uploads** happen when someone closes the tab mid-upload. An
  hourly sweep, added to the existing pg_cron and `/api/cron` pattern, deletes
  expired `DocUpload` rows and their objects.
- **deleteOrg** calls `removeOrgDocFiles(orgId)` next to `removeOrgReceipts`.
- **A member leaving or deleting their account does not delete their
  uploads.** The files belong to the chapter. `createdById` already goes
  null-name gracefully. This needs one sentence on /trust and in the Terms
  data section, because it differs from avatars.

### Trust & privacy: Cloudflare becomes a subprocessor

This is the one non-code change R2 forces. Before the flag goes on:
- add a Cloudflare row to the subprocessor table in
  `docs/trust-and-privacy-source-of-truth.md`: "Cloudflare R2 | storage for
  files uploaded to Docs | file contents, original filenames";
- add the same to `/trust` (`app/trust/page.tsx`);
- describe retention: a file lives until an officer deletes it or the org is
  deleted. Abandoned uploads are gone within an hour.

Pick the bucket's **location hint** when creating it: North America
(`wnam`/`enam`), close to Vercel's `iad1` and to the users. Don't use a
jurisdiction-restricted bucket; nothing requires one.
- **Programming attachments** point at Doc rows. A file Doc works there
  unchanged, and the open route handles access.

### Events / activity

The existing `doc.created`, `doc.updated` and `doc.deleted` events get `kind`
and `sizeBytes` in their metadata. The activity feed reads "Rob uploaded
Bylaws 2026.pdf". No new event names are needed.

## Phases

0. **R2 setup (you, about 15 minutes in the Cloudflare dashboard).** Create the
   Cloudflare account. Create the `chaptos-docs` bucket with a North America
   hint and public access off. Create a bucket-scoped Object Read & Write API
   token. Apply `infra/r2-cors.json`. Put the env vars in `.env.local` and in
   Vercel preview and prod.
1. **Storage + server.** `lib/storage/doc-files.ts` (S3 client against R2),
   `lib/docs/file-limits.ts`, migration (Doc columns + DocUpload + CHECK +
   grants), `doc-file-service.ts` (reserve, re-sign, complete, replace, remove,
   usage), the routes, deleteOrg + hourly sweep. Tests mock the storage module
   at its boundary, so vitest never touches R2. Cases: quota race (two
   concurrent completes), sniff rejects (HTML renamed .pdf, SVG, OLE .doc),
   object missing on complete, oversize object, tenancy (org A can't complete
   or open org B's upload), delete removes the object, the open route signs
   the right disposition. One manual smoke script, `scripts/_r2-smoke.ts`:
   presign → PUT → head → ranged get → presigned get → delete against the real
   bucket under the `dev/` prefix. Inert behind `DOCS_FILES=1`, and off when the
   R2 env is missing.
2. **Web /docs.** Upload tab in the Add sheet, page-level drop zone, progress
   row, file kind icons and `PDF · 2.4 MB`, preview panel for PDF/images,
   Download/Replace in the ⋯ menu, storage meter, the three limit messages.
   The day-one screen gets a fourth line ("or upload a file"), keeping the
   three-pictures-and-one-button shape.
3. **Billing surface.** Storage line in Settings → Billing next to seats; each
   plan band lists its storage on the billing page.
4. **Mobile app.** Open: new builds call `/open` with Bearer auth, read the
   `Location` header and pass it to `WebBrowser`. Upload from the phone via
   `expo-document-picker` (officers only), same three calls. Can ship after web.
5. **Ask Chapt can read uploaded docs (optional, highest follow-on value).**
   On complete, run the existing `lib/files` extractors (PDF/DOCX/XLSX/CSV/TXT)
   and store text for `search_docs`. Then "what do our bylaws say about
   quorum?" answers from the chapter's real bylaws. This is a separate plan:
   it touches the AI char budgets and the Trust page's retention promises.

## Decisions to confirm

- The storage numbers (100 MB / 2 GB / 5 GB / 10 GB) and 25 MB per file.
- Members download, officers upload. Or should any member be able to upload,
  for things like event photos? Today's links are officer-only, so the default
  copies that.
- Images in Docs: yes (composite, logo files). The alternative is to keep Docs
  "documents only" and leave photos for a later Gallery.
- ~~Which Supabase plan prod is on~~: settled by moving file storage to R2.
  Supabase's free plan still has no daily backups for the database itself.
  That is worth fixing on its own, separately from this feature.
