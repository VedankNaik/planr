# ADR 005 — File Storage with MinIO (dev) and Cloudflare R2 (prod)

**Status:** Accepted

---

## Context

Planr users can attach files to issues (screenshots, PDFs, design exports). Requirements:

- Store arbitrary binary files (images, documents, archives)
- Generate short-lived pre-signed URLs so the frontend uploads directly — the API server should not proxy file bytes
- Work entirely offline/locally in development without cloud credentials
- Swap to a cost-effective cloud provider for production without code changes

Options evaluated:

| Option             | Reason not chosen                                                                    |
| ------------------ | ------------------------------------------------------------------------------------ |
| AWS S3 directly    | Requires real AWS credentials and internet access in dev; per-request costs at scale |
| Cloudflare R2 only | No local emulator; dev requires internet access                                      |
| Local disk (`fs`)  | Not scalable; breaks when running multiple API replicas                              |
| MinIO              | S3-compatible, runs in Docker, swap via env var                                      |

---

## Decision

We will use **MinIO** in development and **Cloudflare R2** in production, abstracted behind a shared `StorageService` in `apps/api/src/storage/`.

Both MinIO and R2 expose the S3 API. The `StorageService` uses the AWS SDK v3 (`@aws-sdk/client-s3`) configured with:

- `endpoint` pointing to MinIO (`http://localhost:9000`) in development
- `endpoint` pointing to R2 (`https://<account>.r2.cloudflarestorage.com`) in production
- `forcePathStyle: true` for MinIO compatibility

The frontend never uploads through the API server. Instead:

1. Frontend requests a pre-signed PUT URL from `POST /attachments/presign`
2. API generates the URL via `StorageService.getPresignedPutUrl()` and returns it
3. Frontend uploads directly to MinIO/R2 using the pre-signed URL
4. Frontend notifies the API of the completed upload via `POST /attachments/confirm`

**Bucket naming:** One bucket per environment (`planr-dev`, `planr-prod`). Prefixes within the bucket follow `workspaceId/issueId/filename` for easy lifecycle policies.

---

## Consequences

**Positive:**

- Development works fully offline — MinIO runs as a Docker container with no cloud credentials needed
- Switching to R2 in production requires only env var changes — no code changes
- Pre-signed upload URLs remove file bytes from the API server, reducing API memory pressure and cost
- R2 has no egress fees, making it cheaper than S3 for apps with high read traffic
- MinIO Console (`:9001`) provides a local S3 browser for development debugging

**Negative:**

- Pre-signed URL flow is a two-round-trip UX (request URL → upload → confirm); a loading state is required in the UI
- MinIO Docker image adds ~200 MB to the local development stack
- File access control relies on pre-signed URL expiry (15 min default) — there is no row-level ACL at the storage layer; access control is enforced at the API layer when generating the URL

**Guidance:**

- All storage operations go through `StorageService` — never import the S3 client directly in feature modules
- Pre-signed GET URLs for viewing attachments should have a short TTL (15 minutes) and be regenerated on demand, not stored in the database
- Set a lifecycle policy on the bucket to delete objects in the `temp/` prefix after 24 hours (used for draft attachments not yet confirmed)
