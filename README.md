# REDACTED

A lightweight, cross-device, end-to-end encrypted notepad. No user account. Inspired by [SealNotes](https://github.com/harshsbhat/sealnotes)' minimalist workflow; independently implemented with REDACTED branding and a different cryptographic/storage architecture.

- Choose a custom notepad URL (such as `/TEST`) or a random private link before creating your notebook. Save the link and password.
- Write multiple rich-text notes and save with authenticated client-side encryption.
- Reopen on another browser or device using that link and password.
- Download a portable encrypted `.encrypted` backup. Restore it to a new notebook using the original password. Older `.redacted` backups remain compatible; the encrypted v1 envelope is unchanged.
- No analytics, external CDN, runtime npm packages or account registration.

## Deployment

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fhopeugetherpes%2Fredacted)

### Vercel — immediately deployable frontend

The checked-in `vercel.json` builds static assets with `npm run build`; no secrets, install or database configuration are required. The deployed frontend connects to the public encrypted-storage API at `https://redacted.rxutn.chatgpt.site`. It shares the same data with the official site. It is not an independent backend, and depends on that API remaining available.

### ChatGPT Sites — storage and frontend

The worker uses the `DB` D1 binding in `.openai/hosting.json`, with the schema in `drizzle/`. Sites provisions the binding and applies migrations. `npm run build:sites` produces `dist/server/index.js` and the deployment manifest/migrations. The same browser application is bundled as local assets.

### Full migration off Sites

The Vercel frontend and the storage API are separate. Before removing the Sites instance:

1. Provision an independent Cloudflare D1 database and Worker (or equivalent D1-compatible backend). Apply the schema in `drizzle/0000_notepads.sql`.
2. Export the entire `notepads` table from the current D1 database through an authorized administrative channel, including IDs, salts, nonces, ciphertexts, write verifiers, revisions, and timestamps. Do **not** make a public database export endpoint. If Sites cannot provide a full authorized export, users must first download their encrypted backups and restore them to the replacement service; this changes notebook links.
3. Import the encrypted rows into the replacement D1 instance. Verify row counts and test reopening a non-sensitive test notepad and saving/deleting it with its original credentials. Never decrypt user content during migration.
4. Change `API_ORIGIN` in `web/config.mjs` to the new HTTPS origin. The build will update the CSP host as well. Run `npm run build:sites` to create the Worker artifact, deploy `dist/server/index.js` with the `DB` binding, and redeploy the frontend on Vercel. The Worker can also serve the frontend itself. Configure the storage binding using your chosen provider's deployment tooling.
5. Keep the old API available during the cutover. Confirm all clients use the new origin before retiring Sites. Existing fragment IDs, custom URL paths and passwords remain valid on the replacement frontend if rows were migrated intact.

An independently hosted full copy necessarily needs persistent storage provisioned at least once. The shared-backend Vercel button cannot create an independent D1 database automatically.

## Build and tests

Node.js 22+ (24 recommended). No package installation required.

```sh
npm run build
npm run build:sites
npm test
```

Serve `dist/vercel/` via HTTPS (localhost also supported by browsers); requests will use the shared production API. Use distinct test links. Do not send sensitive content during testing.

## Cryptography and privacy

- Argon2id v1.3: random 128-bit salt, 3 operations, 64 MiB memory, 256-bit output.
- XChaCha20-Poly1305-IETF: 256-bit key, fresh 192-bit nonce, authenticated context binding format, ID, salt and revision.
- All notes and titles, plus the independent random 256-bit write capability, are inside the encrypted payload.
- Storage access uses a 128-bit ID. Random links store the ID in the URL fragment, which is not sent with the page request. Custom addresses (3–64 ASCII letters, numbers, hyphens or underscores; case-insensitive) derive the ID using domain-separated BLAKE2b-128 locally. Custom paths are visible to the hosting provider and can be guessed; use a random link for more private addressing. Both modes send the opaque ID to the API. Anyone with the ID can fetch the ciphertext; password strength remains essential. API write authorization uses the separate capability over TLS and server-side SHA-256 verifier. SHA-256 is only used for random-token validation, not content encryption.
- Browser crypto is libsodium, with browser CSPRNG `getRandomValues()` underneath. No Web Crypto encryption fallback.
- Versioned snapshots and conditional updates prevent silent overwrites between concurrent clients. An authorized storage operator can still delete or roll back ciphertext; no trusted third-party anti-rollback service is provided.

See [PRIVACY.md](PRIVACY.md), [SECURITY.md](SECURITY.md), and [upstream/README.md](upstream/README.md).

## License

Original REDACTED code is dedicated to the public domain under CC0-1.0, see [LICENSE](LICENSE). Third-party code retains its original license. The complete libsodium.js and libsodium source and original notices are located in `upstream/`. The project is not affiliated with SealNotes.
