import test from 'node:test';
import assert from 'node:assert/strict';
import { parseConstantReference } from '../upstream/libsodium-js-0.8.4/wrapper/shared-types.ts';

test('upstream constant parser preserves underscores and uppercases names', () => {
  for (const [input, expected] of [
    ['libsodium._crypto_aead_xchacha20poly1305_ietf_keybytes()', 'CRYPTO_AEAD_XCHACHA20POLY1305_IETF_KEYBYTES'],
    ['libsodium._crypto_pwhash_argon2id_bytes_min()', 'CRYPTO_PWHASH_ARGON2ID_BYTES_MIN'],
    ['libsodium._foo__bar42()', 'FOO__BAR42'],
    ['8 + libsodium._sodium_version_string()', 'SODIUM_VERSION_STRING'],
    ['libsodium._ALREADY_UPPER()', 'ALREADY_UPPER'],
    ['16', null],
    ['libsodium._foo(1)', null],
  ]) assert.equal(parseConstantReference(input), expected);
});
