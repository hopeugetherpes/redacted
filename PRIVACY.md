# Privacy Policy

**Your notes belong to you.**

Redacted does not require an account or collect names, emails, or analytics. Decryption, editing and encryption happen on the client. The password, titles, note contents and encryption key are not transmitted as plaintext by the application.
Redacted is built around a simple principle: privacy should be the default, not an optional feature. Redacted uses end-to-end encryption (E2EE) to protect your notes, without requiring an account, an email address, or any other personal profile.

## End-to-end encryption

Your notes and their titles are encrypted directly in your browser before they are sent to the storage service. When you open your notepad on another device, the encrypted records are downloaded and decrypted locally using your password.

- **Your password and encryption key stay on your device.** Redacted does not send them to its server.
- **Your notes remain encrypted in storage.** Under normal operation, neither Redacted nor its hosting provider receives your readable notes or titles.
- **Strong, open-source cryptography.** Redacted uses Libsodium, XChaCha20-Poly1305 for authenticated encryption, and Argon2id for password-based key derivation. Each notebook has a random salt, and each encryption uses a fresh nonce.
- **No password recovery.** Redacted holds no decryption key or recovery mechanism that could unlock your notes on your behalf.

All cryptographic implementations used by Redacted are publicly available for inspection in the [source repository](https://github.com/hopeugetherpes/redacted), including the bundled [Libsodium source code](upstream/README.md).

## Privacy by design

- No registration or account required.
- No names, email addresses or personal profiles requested.
- No advertising trackers or application analytics.
- No plaintext notes or backups stored by the application on its server.

The application uses browser local storage only to remember your light or dark theme preference. There is no requirement to install additional software to access your encrypted notepad.

## What is stored

To make your notepad accessible across devices, Redacted stores encrypted records in Cloudflare D1. These records contain an opaque notebook identifier, ciphertext, salt, nonce, revision number and operational timestamps. These are necessary for encryption, storage and synchronization, not the readable content of your notes. Aggregate service-capacity and daily-creation counters help prevent abuse without recording individual users or IP addresses.

A separate, randomly generated write capability authorizes updates and deletion. It is transmitted over HTTPS for those operations; the database stores its SHA-256 verifier rather than the capability itself.

As with any hosted web service, network and hosting providers may process connection metadata, including IP addresses, request headers, timing and logs. A person who knows a notebook identifier can retrieve its encrypted record, but still needs the password to decrypt it.

## You control your notes

- **Lock your notepad:** clear visible notes and release the active encryption key. Redacted also automatically locks after 15 minutes of inactivity when there are no unsaved changes.
- **Back up your notes:** export a portable `.encrypted` file from your browser. The backup remains encrypted and can be restored using your original password. New backups contain a fresh backup identifier and independent write capability instead of your live notebook link or authorization token; the password-derivation salt is retained so you can still open them.
- **Delete your notepad:** remove its encrypted record from the active database at any time. Hosting-provider backups or logs may be retained according to the provider's own retention practices.
- **Choose your address:** use a custom URL or a randomly generated link. For greater privacy, we recommend a random fragment link, which keeps the notebook identifier out of the initial page request. Custom URL paths may appear in hosting logs and are easier to guess. Your browser history may retain either type of link. Address availability checks reveal only whether an address is occupied or reserved.

## Security and shared responsibility

Redacted is designed to minimize the trust placed in its storage provider. As with other browser-based encrypted applications, protecting your unlocked notes also depends on the security of your browser, device and the application code you receive.

Use a strong, unique password to resist offline guessing, keep your browser updated, and store your password and encrypted backups securely. Browser memory clearing is performed on a best-effort basis; JavaScript cannot guarantee complete memory erasure. Hosting providers cannot normally read the encrypted contents, but availability, deletion of all provider copies, or protection against a compromised code delivery or rollback cannot be guaranteed.

For further technical details, see the [security documentation](SECURITY.md) and [cryptographic architecture](README.md#-security-architecture).

---

Redacted is free, open source and dedicated to the public domain. Its privacy protections are grounded in transparent, inspectable code rather than a promise to keep your plaintext data confidential.
