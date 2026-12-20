# Argon2id

Redacted derives a 256-bit encryption key using Libsodium's Argon2id v1.3, a random 128-bit salt, three operations and 64 MiB of memory. The following links lead to the Argon2 implementation incorporated into the Libsodium source tree already present in this repository.

## Implementation

- [Complete Argon2 source directory](../libsodium-js-0.8.4/libsodium/src/libsodium/crypto_pwhash/argon2/)
- [Argon2id password hashing interface (C)](../libsodium-js-0.8.4/libsodium/src/libsodium/crypto_pwhash/argon2/pwhash_argon2id.c)
- [Argon2 implementation (C)](../libsodium-js-0.8.4/libsodium/src/libsodium/crypto_pwhash/argon2/argon2.c)
- [Argon2 core](../libsodium-js-0.8.4/libsodium/src/libsodium/crypto_pwhash/argon2/argon2-core.c)
- [Public Argon2id API header](../libsodium-js-0.8.4/libsodium/src/libsodium/include/sodium/crypto_pwhash_argon2id.h)
- [Generic password hashing entry point](../libsodium-js-0.8.4/libsodium/src/libsodium/crypto_pwhash/crypto_pwhash.c)
- [Upstream Argon2id test](../libsodium-js-0.8.4/libsodium/test/default/pwhash_argon2id.c)

The [PHC Argon2 reference repository](https://github.com/p-h-c/phc-winner-argon2) is an informational upstream reference, not a separate dependency or the browser runtime. The native source in this repository retains its original notices, including the CC0 dedication in Argon2 source files.

## Provenance and runtime

The complete native Libsodium source is already checked into [this repository](../libsodium-js-0.8.4/libsodium/) at commit `33cc75ab1565d9dcbe808354191bd572ad6b64d0`, inside Libsodium.js 0.8.4. This index intentionally links to that single source tree instead of duplicating its files. The browser executes the checked-in [Libsodium.js runtime](../runtime/) through [Redacted's cryptographic integration](../../web/crypto.mjs). See [upstream provenance and build verification](../README.md) and the [original Libsodium license](../libsodium-js-0.8.4/libsodium/LICENSE). No new runtime dependency is introduced.
