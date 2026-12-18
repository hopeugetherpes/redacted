# Security policy

Redacted uses the checked-in Libsodium.js 0.8.4 source and browser distribution. Keep an encrypted backup of important notes.

Threat model: confidentiality and integrity of remote ciphertext against an honest-but-curious storage provider or a passive disclosure of the database; write authorization, bounded content, optimistic concurrency and minimal metadata. Out of scope: a compromised browser or delivery server, rollback or deletion by the hosting provider, traffic analysis, coercion, weak passwords, memory forensics and denial of service.

The server enforces a 250,000-byte plaintext limit (333,355 unpadded base64url ciphertext characters including the authentication tag), 2,000 retained notebooks, 200 successful creations per UTC day and a per-notebook write throttle. Daily creations are counted atomically by the database, including notebooks that are subsequently deleted. Quota counters store only aggregate counts, without account IDs, IP addresses, or notebook IDs. These are service safeguards, not comprehensive abuse prevention or a guarantee of provider quotas. Custom addresses are public identifiers, not secrets; availability checks expose existence, but not plaintext. Use a random private link for less guessable addressing. Public availability requires monitoring and further abuse controls before a larger deployment.

The [security audit](SECURITY_AUDIT.md) documents the review, applied hardening, tests, and remaining threat-model limitations.

Report vulnerabilities privately through GitHub if available, or through the maintainer's website, without including real user notes or secrets. Do not open public issues containing exploit details for unresolved vulnerabilities.
