<p align="center">
  <a href="https://redacted.anatole.co">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="./web/assets/redacted-logo-dark.png">
      <source media="(prefers-color-scheme: light)" srcset="./web/assets/redacted-logo.webp">
      <img src="./web/assets/redacted-logo.webp" width="32" height="32" alt="Redacted">
    </picture>
  </a>
</p>

<h1 align="center">Redacted</h1>

# **Private Encrypted Notepad**

Redacted is a privacy-focused, lightweight notepad that encrypts notes locally in your browser and lets you access them from any device. Built with privacy, open-source cryptography, and minimal dependencies as core principles.

**[Open Redacted](https://redacted.anatole.co)**

## Purpose

Redacted provides password-based, authenticated encryption for rich-text notes. Your password, encryption key, note titles and note contents are never uploaded in plaintext by the application. Only encrypted records and the metadata needed to store and synchronize them are sent to the server.

**Key Features:**
- 🔐 **XChaCha20-Poly1305 Encryption** — implemented with the checked-in Libsodium.js 0.8.4 distribution.
- 📝 **Rich-Text Notes** — create multiple notes in one notepad using named tabs, with formatting and automatic encrypted saving.
- 🌐 **Cross-Device Access** — reopen the same encrypted notepad with its URL and password.
- 🔗 **Custom URLs** — choose a memorable address or generate a random private link.
- 📦 **Encrypted Backups** — download and restore portable `.encrypted` files.
- 🎯 **No Account or Analytics** — no email address, tracking scripts, or application telemetry.
- 🆓 **[Open Source](https://github.com/hopeugetherpes/redacted)** — original Redacted code dedicated to the public domain under [CC0](LICENSE); upstream licenses are preserved.

## 📖 Usage

### Create a private notepad

1. Visit [Redacted](https://redacted.anatole.co).
2. Click **Create a private notepad**.
3. Choose a custom URL and check availability, or select **Use a random private link**.
4. Choose and confirm a unique password with at least 16 characters, one number, one uppercase letter, and one special character. The local checklist and red/orange/green border indicate which rules are met. Existing passwords and encrypted backups remain compatible.
5. Click **Create**, write your notes, and save them.
6. Keep your URL and password somewhere safe.

Use the **+** button to create a note, select its tab to switch notes, and use **×** to delete a note after confirmation. The last note cannot be deleted individually. Use the tab strip arrows to navigate long lists. All notes and titles are encrypted together; the existing 100-note and 250 KB limits still apply. New-password requirements are enforced locally by the browser, never by transmitting a password to the server.

### Reopen on another device

1. Open your notepad URL or paste its link or ID on the homepage.
2. Enter the original password.
3. Click **Unlock**. Decryption happens locally in your browser.
4. Edit and save; concurrent updates are checked to prevent silent overwrites.

### Encrypted backups

Once your notepad is unlocked, click the **Back up your notes** banner at the top of the page, or select **Download encrypted backup**, to save a portable `.encrypted` file. Both controls use the same local authenticated-encryption routine and include all notes, including current unsaved edits. Use **Restore encrypted backup** on the homepage, enter the original password, and create a new random-link notepad with the recovered notes. New backups use a fresh backup identifier, nonce and independent placeholder write capability rather than the live notebook identifier or authorization token. The original password-derivation salt is retained for compatibility. Legacy `.redacted` and earlier `.encrypted` backups remain compatible with the same authenticated v1 format.

### Notepad addresses

Custom URL paths accept 3–64 ASCII letters, numbers, hyphens or underscores and are case-insensitive. Certain exact addresses are reserved for technical operation, moderation, impersonation prevention, extremism and glorification of atrocities; this reservation applies only to exact public addresses, not users or private note contents. The [complete public list](web/reserved-slugs.mjs) is enforced both in the browser and in the server's create endpoint. Reserved or occupied addresses display “This URL is already taken”. Previously created notepads remain accessible with their original credentials; the policy does not scan or restrict note contents.

A custom URL is a public identifier, not an encryption secret. It can be guessed and may appear in hosting logs. For more private addressing, use a random 128-bit fragment link.

## ⚠️ Limitations

- **Password recovery:** There is no password reset or account recovery mechanism. Losing the password can permanently prevent access.
- **Internet connection:** Multi-device storage requires an available backend. Keep an independent encrypted backup.
- **Notebook size:** Up to 100 notes and 250 KB of serialized plaintext per notebook. Additional service-level limits apply: 2,000 retained notebooks and 200 successful creations per UTC day (deleting a notebook does not restore a daily allowance). These aggregate counters do not track individual users or IP addresses.
- **Privacy:** Hosting providers may see request metadata, IP addresses, opaque record IDs and custom paths. Anyone who knows a record ID can retrieve its ciphertext; strong passwords matter.
- **Browser security:** A compromised browser, extension, device, or altered application delivery can expose unlocked contents. JavaScript memory erasure is best effort.
- **Storage availability:** A storage operator may delete or roll back encrypted records; there is no trusted external anti-rollback service.

## 🛡️ Security Architecture

Redacted uses standardized, publicly documented cryptographic primitives:

- **[XChaCha20-Poly1305](https://libsodium.gitbook.io/doc/secret-key_cryptography/aead/chacha20-poly1305/xchacha20-poly1305_construction)** — authenticated encryption with a 256-bit key, fresh 192-bit nonce, and authenticated context binding format, ID, salt and revision.
- **[Argon2id](https://github.com/p-h-c/phc-winner-argon2)** — password-based key derivation (v1.3, random 128-bit salt, 3 operations, 64 MiB memory, 256-bit output).
- **BLAKE2b-128** — domain-separated mapping of case-insensitive custom addresses to opaque record IDs. This is not a password hash or secret.
- **Independent write capability** — a random 256-bit token kept in the encrypted payload and transmitted over TLS to authorize updates or deletion. The server stores its SHA-256 verifier, not the token itself.
- **Cryptographic implementation:** the complete tracked [Libsodium.js 0.8.4 and native Libsodium source](upstream/README.md), together with local browser distributions. No cryptographic package downloads, forks, or CDN execution are required at build time or runtime. Browser randomness is supplied by the platform CSPRNG; content encryption and key derivation use Libsodium.

Titles and contents remain encrypted at rest in Cloudflare D1. Conditional updates protect against silent concurrent overwrites. See [PRIVACY.md](PRIVACY.md), [SECURITY.md](SECURITY.md), and the [security audit](SECURITY_AUDIT.md) for the threat model, operational safeguards, verification results, and limitations.

## Development

### Prerequisites

- Node.js 22+ (24 recommended)
- No package installation required

### Build and test

```bash
git clone https://github.com/hopeugetherpes/redacted.git
cd redacted
npm run build
npm run build:sites
npm test
```

The Vercel build produces the static browser application at `dist/vercel/`. The Sites build produces a Worker at `dist/server/index.js` with its manifest and database migrations. Both include the checked-in browser crypto modules. The tests cover the cryptography, encrypted backup format, API authorization, URL reservations, compatibility, and deployment artifacts.

When testing the static build over HTTPS or localhost, remember that it uses the public encrypted-storage API. Use distinct test links and synthetic content only.

## ▲ Deploy to Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fhopeugetherpes%2Fredacted)

Redacted is configured for a zero-configuration **frontend** deployment from GitHub:

1. In Vercel, choose **Add New → Project**.
2. Import `https://github.com/hopeugetherpes/redacted`.
3. Click **Deploy** without changing the detected settings.

The repository declares the build command, static output directory, security headers and URL rewrites. No package installation, environment variables, secrets, or separate database are required for this frontend. It uses the official encrypted-storage API at [redacted.anatole.co](https://redacted.anatole.co) and depends on that endpoint being reachable. This is a shared backend, not an independently hosted database.

### ChatGPT Sites — storage and frontend

The Worker uses the `DB` D1 binding in `.openai/hosting.json` and the schema in `drizzle/`. Sites provisions the binding and runs migrations. The Worker serves the browser and API on the same origin, including when a custom domain is attached.

GitHub and Sites maintain separate publication histories; a GitHub commit by itself does not update the existing hosted Site.

### Full migration off Sites

To move the entire service to independent infrastructure:

1. Provision an independent Cloudflare D1 database and Worker (or equivalent D1-compatible backend). Apply all SQL migrations in `drizzle/` in numeric order.
2. Export the entire `notepads` table through an authorized administrative channel, including IDs, salts, nonces, ciphertexts, write verifiers, revisions, and timestamps. Do **not** make a public database export endpoint. If an authorized export is unavailable, users must first download encrypted backups and restore them to the replacement service; this changes notebook links.
3. Import the encrypted rows into the migrated schema (triggers populate the aggregate counters); do not import a second copy of the counters, verify row counts, and test reopening, saving, and deleting a synthetic notebook with its original credentials. Never decrypt user content during migration.
4. Change `API_ORIGIN` in `web/config.mjs` and the matching `connect-src` in `vercel.json` to the new HTTPS origin if needed. Build and deploy the Worker with the `DB` binding and redeploy the Vercel frontend. Configure the storage binding using your chosen provider's deployment tooling.
5. Keep the original API available during cutover. Verify all clients use the replacement before retiring Sites. Existing fragment IDs, custom URL paths, and passwords remain valid if rows are migrated intact.

An independently hosted full copy necessarily needs persistent storage provisioned at least once. The Vercel button cannot create an independent D1 database automatically.

---

## License

Original Redacted code is dedicated to the public domain under [CC0-1.0](LICENSE). Third-party code retains its original licenses and notices, documented in [upstream/](upstream/). Redacted is an independent project inspired by SealNotes' minimalist workflow and is not affiliated with it.
