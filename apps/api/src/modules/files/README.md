# Direct file uploads

Presign / confirm / claim flow for user-owned files on S3-compatible storage.

1. `createPresignedUpload` stages a user-owned `File` as `PENDING` and returns a signed PUT URL.
2. The client (web or mobile) uploads the original file directly to S3, sending `Content-Type` (and `x-amz-acl: public-read` for public files).
3. `confirmFileUpload` checks actual object size/type and changes the row to `UPLOADED`. Confirmation is idempotent.
4. The owning feature (profile photos, chat) claims those IDs as `ATTACHED` inside its own transaction (`FilesService.attach`). When the feature drops the file, `FilesService.release` marks it `DELETED` and the orphan cleanup removes the object.

Upload features: `PROFILE_PHOTO`, `CHAT_PHOTO`, `VERIFICATION_SELFIE` (JPEG/PNG/WebP/HEIC, 10 MB) and `SUPPORT_SCREENSHOT` (same types, 5 MB, always private). Chat photos are always private; profile photos follow `isPublic`. The generic `createPresignedUpload` / `confirmFileUpload` / `getFile` / `deleteFile` ops are admin-only (`@PoliciesGuard()`). Members never call them: each feature exposes its own `@MemberGuard()` pair that fixes the feature type (`createPhotoUpload`, `createChatPhotoUpload`, `createVerificationUpload`, `createSupportScreenshotUpload` / `confirmSupportScreenshotUpload`, …) and calls `FilesService`. Files are scoped to `ownerUserId`. Objects live under `files/<userId>/<feature>/`.

`S3_PUBLIC_URL` defaults to `S3_ENDPOINT`; public URLs use `origin/bucket/key`. The adapter disables automatic SDK checksums and reads metadata with GET followed by immediate stream destruction for S3-compatible providers that lack HEAD parity.

Bucket CORS must allow the web origin, PUT, and the `content-type`/`x-amz-acl` headers. `isPublic: false` does not override a bucket-wide public policy; private files require an appropriately restricted bucket policy.

Unclaimed uploads are retired after 24 hours in hourly batches of 100. Explicit deletion and cleanup cannot delete an attached file. Failed object deletion leaves a tombstone for retry.
