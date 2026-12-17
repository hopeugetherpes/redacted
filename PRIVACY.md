# Privacy

REDACTED does not require an account or collect names, emails, or analytics. Decryption, editing and encryption happen on the client. The password, titles, note contents and encryption key are not transmitted as plaintext by the application.

The hosted API receives each opaque notebook ID, the salt, nonce, ciphertext, revision, request timing, and a separate random write capability for mutations. D1 stores the encrypted record, a SHA-256 verifier of the capability, revisions and operational timestamps. Hosting/network providers may process connection metadata, including IP addresses, request headers and logs. A malicious or compromised server can serve altered JavaScript, deny service, delete or roll back records. A compromised device or browser extension can access unlocked notes. Strong passphrases are essential against offline password guessing. Browser history can retain the unique notebook link.

Only theme preference is stored in browser localStorage. Unlocked content and keys are held in JS memory; locking clears visible content and attempts to wipe the derived key, but JavaScript garbage collection and browser internals preclude guaranteed memory erasure. The editor has a 15-minute inactivity lock when all changes are saved; unsaved edits are preserved until the user resolves them. No plaintext backups are created by the app. Downloaded encrypted backups remain sensitive even without the password.

Deletion removes the active database record. Provider-controlled backups or logs may retain data for their own retention periods. No availability or recovery guarantee is offered. Keep an encrypted backup and independent password/link record.
