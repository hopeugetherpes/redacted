# Security policy

This experimental initial release uses upstream libsodium 0.8.4 source and browser distribution. The new application, server protocol and deployment have not undergone an independent audit. Do not use REDACTED as the sole copy of critical information.

Threat model: confidentiality and integrity of remote ciphertext against an honest-but-curious storage provider or a passive disclosure of the database; write authorization, bounded content, optimistic concurrency and minimal metadata. Out of scope: a compromised browser or delivery server, rollback or deletion by the hosting provider, traffic analysis, coercion, weak passwords, memory forensics and denial of service.

The server enforces a 250 KB plaintext design limit (340 KB encoded ciphertext limit), 2,000 retained notebooks, 200 retained creations per day and a per-notebook write throttle. These are service safeguards, not comprehensive abuse prevention or a guarantee of provider quotas. Public availability requires monitoring and further abuse controls before a larger deployment.

Report vulnerabilities privately through GitHub if available, or through the maintainer's website, without including real user notes or secrets. Do not open public issues containing exploit details for unresolved vulnerabilities.
