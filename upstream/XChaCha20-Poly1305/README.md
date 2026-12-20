# XChaCha20-Poly1305

Redacted uses Libsodium's XChaCha20-Poly1305-IETF authenticated encryption with a 256-bit key and a fresh 192-bit nonce. The following links are to the actual local upstream source, not a separate implementation.

## Implementation

- [Complete AEAD source directory](../libsodium-js-0.8.4/libsodium/src/libsodium/crypto_aead/xchacha20poly1305/)
- [AEAD implementation (C)](../libsodium-js-0.8.4/libsodium/src/libsodium/crypto_aead/xchacha20poly1305/aead_xchacha20poly1305.c)
- [Public API header](../libsodium-js-0.8.4/libsodium/src/libsodium/include/sodium/crypto_aead_xchacha20poly1305.h)
- [HChaCha20 core](../libsodium-js-0.8.4/libsodium/src/libsodium/crypto_core/hchacha20/)
- [ChaCha20 stream cipher](../libsodium-js-0.8.4/libsodium/src/libsodium/crypto_stream/chacha20/)
- [Poly1305 authenticator](../libsodium-js-0.8.4/libsodium/src/libsodium/crypto_onetimeauth/poly1305/)
- [Upstream XChaCha20-Poly1305 test](../libsodium-js-0.8.4/libsodium/test/default/aead_xchacha20poly1305.c)

Official specification and usage: [Libsodium documentation](https://libsodium.gitbook.io/doc/secret-key_cryptography/aead/chacha20-poly1305/xchacha20-poly1305_construction).

## Provenance and runtime

The complete native Libsodium source is already checked into [this repository](../libsodium-js-0.8.4/libsodium/) at commit `33cc75ab1565d9dcbe808354191bd572ad6b64d0`, inside Libsodium.js 0.8.4. This index intentionally links to that single source tree instead of duplicating its files. The browser executes the checked-in [Libsodium.js runtime](../runtime/) through [Redacted's cryptographic integration](../../web/crypto.mjs). See [upstream provenance and build verification](../README.md) and the [original Libsodium license](../libsodium-js-0.8.4/libsodium/LICENSE). No new runtime dependency is introduced.
