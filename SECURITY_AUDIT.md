# Redacted — Security, privacy and cryptography review

**Review date:** 2026-12-18  
**Baseline:** `c5ea8ef17770d6f0809a0451e3a1e5a223daf536e01463a884f75fa44987c5aa`  
**Scope:** browser application, cryptographic protocol, backups, HTTP Worker and SQLite/D1 schema, build/deployment configuration, vendored dependency provenance, privacy documentation, and repository history.

This is a source review and automated regression assessment performed with AI assistance, not an independent penetration test, formal verification, or certification. No real user notes, passwords, production database rows, or private credentials were accessed. No critical or high-severity exploitable confidentiality failure was demonstrated within the reviewed threat model. This does not establish that the software is free of vulnerabilities.

## Executive summary

Redacted encrypts notes and titles in the browser and sends only ciphertext plus storage metadata to the service. It uses established cryptographic primitives through Libsodium.js, not a bespoke cipher. The review found actionable availability, session-privacy, backup data-minimization, and input-validation issues. The corresponding code changes are included with this report. Existing notebook IDs, password derivation, v1 AEAD associated data, and legacy encrypted backup parsing are preserved.

### Findings and remediation

Severity is qualitative and describes impact within Redacted's threat model, not an independently assigned CVSS score.

| ID | Severity | Before remediation | Remediation |
| --- | --- | --- | --- |
| RD-01 | Medium — availability | Daily creation quotas counted only records still retained, permitting repeated deletion and creation; quota checks repeatedly scanned notebook rows. | Schema-only additive migration creates aggregate daily and capacity counters maintained by transactional insert/delete triggers. Existing rows are untouched; counters initialize on the first mutation. Deletion never refunds a daily allowance. Indexed counter lookups avoid repeated scans after initialization. |
| RD-02 | Medium — local confidentiality | The inactivity callback stopped permanently when the session was dirty or busy at expiry. A saved page could retain an unlocked DOM in the browser back/forward cache. | The lock rechecks stale sessions, re-evaluates on visibility/page restoration and after network operations, and locks clean sessions on pagehide. Password fields and pasted links are cleared earlier. Unsaved changes are intentionally not silently destroyed. |
| RD-03 | Medium — availability/data integrity | Unbounded waits or response bodies could hold the client busy. Autosave could stall after overlapping refresh/edit operations; snapshot errors could prevent cleanup. | Requests have a 20-second deadline and bounded response reading. Snapshot/export handling is guarded; newer edits are rescheduled, refresh cannot silently overwrite concurrent changes, deletion blocks concurrent editing. |
| RD-04 | Low — privacy | An encrypted portable backup contained the live identifier and write capability, though restore needed only the notes. Disclosure of both backup and password could reveal the original notebook's access information. | Fresh backup ID, nonce and independent placeholder capability; backup revision starts at 1. KDF salt and password remain compatible. Older backups remain readable; their original metadata cannot be retroactively removed. A retained salt can still permit correlation by an actor with database access. |
| RD-05 | Low — validation/availability | The API accepted noncanonical base64url values, malformed ciphertext lengths and inconsistent size limits; request chunks accumulated before copying. | Canonical encoding, exact schema, MIME type and ciphertext limits aligned to 250,000 plaintext bytes; bounded request buffer. Client validates records, backups and identifiers before decryption. |
| RD-06 | Low — defense in depth | Vercel relied on a meta CSP plus separate framing headers, and no build-time digest check verified the runtime copy. | Added response CSP, HSTS, COOP and cross-domain policy headers; build rejects runtime SHA-256 or upstream-snapshot mismatches and mismatched Vercel API origins. |
| RD-07 | Informational — defense in depth | Rich-text sanitizer traversed arbitrary nested markup recursively and did not explicitly exclude foreign namespaces. | Iterative inert-template traversal, HTML namespace check, fresh elements only, no attributes, no active/embedded elements. No exploitable XSS was demonstrated in the previous allowlist. |

## Cryptographic architecture

| Component | Assessment |
| --- | --- |
| Key derivation | Argon2id v1.3, 3 operations, 64 MiB memory, random 128-bit salt and 256-bit output. Appropriate baseline for browser usability; passwords must still have substantial entropy. |
| Authenticated encryption | XChaCha20-Poly1305-IETF; 256-bit key, random 192-bit nonce, 128-bit authentication tag. Authenticates format, notebook ID, salt and revision as associated data. |
| Randomness | Libsodium randombytes through the browser's cryptographically secure randomness. No Math.random for cryptographic material. |
| Authorization | Independent random 256-bit write capability; TLS transport in the Authorization header; SHA-256 domain-separated verifier at rest. SQL update requires correct verifier, salt and next revision. |
| Custom addresses | BLAKE2b-128 mapping of case-insensitive public slugs. Not a password hash or secret. Random IDs provide 128-bit address unpredictability. |
| Portability | Authenticated v1 format maintained; backup passwords and old .redacted/.encrypted files remain compatible. |

No RSA or elliptic-curve primitive is used to encrypt notebook content or derive its key; HTTPS transport is a separate layer. Symmetric encryption does not confer 256 bits of practical password security: a weak password can be guessed offline when ciphertext and salt are known. Password-composition checks are local and do not measure entropy. Argon2id raises the cost but cannot compensate for weak passwords. No KDF parameter migration or incompatible cryptographic change was made.

## Browser, privacy and network

- No application accounts, analytics, tracking scripts, remote cryptographic CDN, or plaintext note upload. Titles and note bodies live inside the AEAD-protected payload. Theme preference is the only explicit persistent localStorage item.
- User-supplied values are rendered as text or reconstructed from a restricted HTML allowlist. Clipboard paste accepts plain text; drops are prevented. CSP restricts scripts, connections, styles and frames and permits the WebAssembly execution needed by Libsodium. Referrer policy is no-referrer and responses use no-store.
- Public API read/HEAD requests intentionally reveal ciphertext/existence for a known record ID. Wildcard CORS is necessary for independent Vercel frontends; it grants no write authority and no browser cookies are sent. Server-side writes and deletion require the capability. All SQL data inputs are bound parameters.
- Host/network metadata are not end-to-end encrypted: IP addresses, ciphertext lengths, access times, revision counts, and custom URL paths may be observable. Aggregate quota tables contain counts and dates, not IPs or accounts.
- Client lock clears visible notes and attempts to wipe the derived key. JavaScript and browser memory management cannot guarantee erasure. Dirty sessions remain available to prevent irreversible loss, and should be manually locked after saving or backing up.

## Supply chain and dependency review

Runtime reports Libsodium **1.0.22**; wrapper release **libsodium.js 0.8.4**. Independently fetched the exact pinned upstream Git objects and compared all 645 tracked JS files and 714 tracked native C source files (1,359 total); no differences were found. The runtime sumo module matches the official distribution byte-for-byte; the wrapper matches after the documented single relative-import substitution.

Runtime SHA-256:

- libsodium-sumo.mjs: `4c94708f7e78eac7a32b29e2ce0ff96f4bd599d78c129f27bf8a061e20776c8c`
- libsodium-wrappers.mjs: `5f8560f2d9822d138ca4ff1a63cbb1c378115140f2905438d7458b514cb9f608`

The root package has no npm runtime or development dependencies to install. The full upstream source includes its own development/build tooling; Redacted does not execute or deploy it. This review did not independently rebuild WebAssembly or formally audit every upstream C function. A targeted public advisory search found CVE-2025-69277 (Ed25519 point validation, fixed before Libsodium 1.0.21; not used by the notebook protocol). No published advisory identified in that search affects the exercised primitives in the pinned version. Private Dependabot dashboards were not available through the repository connector. No package-registry audit can substitute for monitoring copied upstream code.

The complete visible Git history was checked for common high-confidence credential patterns in first-party changes; no match was observed. This is a targeted scan, not proof that no secret ever existed.

## Follow-up: credential exposure and Git history review

**Review date:** 2026-12-18  
**Snapshot:** `4be865a0d9e5bbeb99cc59b2fb8efa8fd2ab370757312de0f2dce74134b6d7c4` (main)

A separate read-only review examined the complete Git history reachable from the repository's publicly advertised refs at the time of inspection. The repository had one branch (`main`), no tags, and 16 reachable commits. The scan enumerated 1,385 distinct historical file paths and inspected 1,295 distinct Git blobs (approximately 23.5 MB), including the copied upstream cryptographic source and tests, not just the current application files. The clone was not shallow.

### Results

| Check | Result |
| --- | --- |
| Committed `.env` files, credential stores and common private-key filenames, including removed historical files | None identified |
| Common API key and access-token patterns (GitHub, AWS, Google, OpenAI, Anthropic, Vercel, and other providers) | No matching secrets identified |
| Private-key blocks, age secret keys, JWTs, webhook tokens and connection URLs containing credentials | No matching secrets identified |
| Generic secret/password/token assignments and opaque quoted values | Reviewed; candidates corresponded to test fixtures and synthetic passwords, upstream cryptographic test vectors, configuration/header names, a public hosting project identifier, and documented hashes |
| GitHub Secret Scanning dashboard | 0 open alerts, 0 closed alerts at the time of verification |
| User notebook data or exported notebook backups in tracked files | No such files identified in the scan |

No actionable credential exposure was identified. No secret values were copied into this report, and no credentials were tested against live services.

### Public configuration and preventative controls

- `.openai/hosting.json` contains a hosting project identifier and a D1 binding name, not a database password, connection credential, or privileged API token. The production database binding is resolved by the hosting platform.
- `web/config.mjs` intentionally contains the public API origin (`https://redacted.anatole.co`). It is not a private API credential. The public API returns encrypted records for known identifiers; mutations require the notebook's independently generated write capability.
- The root `.gitignore` excludes `.env*`, except the explicitly named `.env.example` template (which must never contain real secrets), as well as local build, dependency, and deployment directories.
- GitHub Secret Scanning and Push Protection were verified enabled. The default branch is protected by an active ruleset requiring pull requests and restricting updates to administrators through pull requests; automatic merging is disabled and pull request creation is restricted to collaborators.

**Limitations:** The local checks use known credential signatures, filename checks and heuristic searches for literals and assignments; they do not prove that no secret has ever existed. Unadvertised or unreachable Git objects, external forks/caches, private hosting environment variables, provider logs, and live database contents were not examined. GitHub Secret Scanning is additional coverage, not a guarantee of detecting every possible credential format. Continue monitoring alerts and rotate any credential immediately if an exposure is discovered, before considering history cleanup; see [GitHub's Secret Scanning guidance](https://docs.github.com/en/code-security/concepts/secret-security/secret-scanning).

## Verification

Run `npm test` (Node.js 24 recommended); this builds the Worker and Vercel outputs and uses a local SQLite-backed D1 test double. **24 tests passed** in the audit environment, including:
- wrong passwords, nonce uniqueness, authentication of ciphertext and context, malformed record and bounds checks;
- unauthorized writes/deletion, revision conflicts, reserved addresses and canonical URL-safe base64 validation;
- v1 backup compatibility, portable backup data minimization, multiple encrypted notes;
- additive migration on an existing row, creation limit persistence after deletion, health/schema validation;
- response headers, same-origin configuration, and runtime integrity checks;
- simulated idle timeout retry, pagehide locking and field cleanup.

The browser lifecycle regression uses a simulated environment; it is not a comprehensive cross-browser penetration test. The tests do not stress or enumerate production records. Production hosting configuration, database backups/logs, WAF rules, private Dependabot settings, and actual [provider retention](PRIVACY.md) were not independently inspected.

## CodeQL triage (2026-12-20)

- [#1](https://github.com/hopeugetherpes/redacted/security/code-scanning/1), medium: an identity replacement in the upstream TypeScript generator adds no behavior. The redundant expression is removed and a regression test checks constant parsing. Redacted serves the separately pinned, unmodified browser artifacts.
- [#2](https://github.com/hopeugetherpes/redacted/security/code-scanning/2) and [#3](https://github.com/hopeugetherpes/redacted/security/code-scanning/3), high: the sole callers of the static `tv` function in `pwhash_scrypt_ll.c` pass the first three public [RFC 7914 §12 test vectors](https://datatracker.ietf.org/doc/html/rfc7914#section-12). The printed data are public test inputs, not user passwords or notes. This C test is not deployed by Redacted. Classified as false positives; kept the test and expected output unchanged.

No production cryptographic implementation, runtime digest, authentication or storage behavior is changed by this triage.

## Remaining risks and recommended next steps

| Risk | Status |
| --- | --- |
| Malicious or compromised delivery server, browser, extension or device | Inherent to browser-delivered encryption; may read credentials or plaintext when unlocked. Self-host a trusted reviewed build where appropriate, use a clean browser, and maintain device security. |
| Offline guessing / password exposure | Inherent to password-encrypted ciphertext. Use long, high-entropy unique passwords; protect backups. No recovery or automatic password rotation is implemented. |
| Availability and resource abuse | Anonymous creation is intentionally supported. Aggregate limits stop one class of quota bypass, but a motivated actor can exhaust the global allowance or request quota. For a larger deployment, add carefully configured provider rate limiting and capacity monitoring without collecting unnecessary user data. |
| Metadata, public addresses and link history | Minimized, not hidden. Prefer randomly generated fragment links. Ciphertext can be retrieved by known ID and its size/access timing may be visible. |
| Malicious rollback/deletion or backup retention | Revision authentication and conditional writes prevent silent ordinary concurrency errors, not a malicious storage provider replaying authentic old data. Keep independently stored encrypted backups. |
| Memory/clipboard/browser snapshots | No guarantee of erasure; unlocked notes and copied material are at risk on compromised devices. Unsaved edits are not discarded automatically. |
| Old portable backups | Earlier backups may contain the authenticated live identifier and capability; the new export does not alter copies already made. Re-export and securely manage old copies. |
| Supply chain | Continue monitoring upstream releases; consider independently reproducible WebAssembly builds and signed releases. |

## Primary references

- [Libsodium password-hashing API](https://doc.libsodium.org/password_hashing/default_phf)
- [Libsodium AEAD / XChaCha20-Poly1305](https://doc.libsodium.org/secret-key_cryptography/aead/chacha20-poly1305)
- [Libsodium.js 0.8.4 release](https://github.com/jedisct1/libsodium.js/releases/tag/0.8.4)
- [Libsodium releases](https://github.com/jedisct1/libsodium/releases)
- [CVE-2025-69277](https://github.com/advisories/GHSA-mrfv-m5wm-5w6w)
- [OWASP REST security guidance](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html)
- [OWASP HTML5 security guidance](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html)
