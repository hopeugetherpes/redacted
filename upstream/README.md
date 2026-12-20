# Upstream cryptographic source

Redacted includes the complete tracked source tree of [libsodium.js 0.8.4 (local copy)](./libsodium-js-0.8.4/), commit `2830fcf2ce8cefd3fdc7e1efc9fc1cee1d2d95b7`, with its libsodium git submodule replaced by the complete tracked [Libsodium C source tree](./libsodium-js-0.8.4/libsodium/) at commit `33cc75ab1565d9dcbe808354191bd572ad6b64d0`. No external submodule or fork is needed. Original copyright and ISC license notices are preserved, including those in individual files. Git history itself is not copied.

Local source-only patch: `wrapper/shared-types.ts` removes an identity replacement (`_` → `_`) from `parseConstantReference` to address [CodeQL alert #1](https://github.com/hopeugetherpes/redacted/security/code-scanning/1). This does not change generator output, cryptographic primitives, or pinned browser artifacts. The two scrypt test alerts (#2 and #3) concern the public RFC 7914 §12 test fixtures; the C test and its expected output remain intact.

## Browse cryptographic primitives

- [XChaCha20-Poly1305](./XChaCha20-Poly1305/) — local AEAD source, underlying primitives, API and tests.
- [Argon2id](./Argon2id/) — local password hashing source, API and tests.

These directories are source indexes into the complete checked-in Libsodium tree, not duplicate implementations.

[runtime/](./runtime/) contains the sumo ESM distribution from that exact snapshot, with just the wrappers' bare `libsodium-sumo` import changed to a relative local import. The project uses this distribution through a relative local import in [web/crypto.mjs](../web/crypto.mjs), and does not download cryptographic packages in production or at build time. The build first checks both runtime files against pinned SHA-256 digests and the local upstream distribution (allowing only the documented import change). The build copies the checked-in modules to the deployed site, so the browser uses its own origin, not GitHub, a CDN, npm or an external cryptography service. Source snapshots are included for audit and upstream rebuilds; the browser binaries are upstream artifacts, not rebuilt independently by this project. The upstream Makefile documents its Emscripten compilation workflow.

`web/sodium/` is not a second runtime source. `scripts/build.mjs` copies `runtime/` into the deployment. The runtime LICENSE includes both upstream notices. The project's CC0 dedication does not alter third-party ISC licenses.

Original source provenance: [libsodium.js 0.8.4 upstream tag](https://github.com/jedisct1/libsodium.js/tree/0.8.4). This link is informational only; it is not a dependency.
