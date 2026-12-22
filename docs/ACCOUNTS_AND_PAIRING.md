# Accounts and pairing — 2.0.1 development checkpoint

## Working desktop flows

Setup now accepts a username and a display name. Sign-in uses username/password and derives the role from the stored account. Usernames contain 3–64 ASCII letters, digits, dots, underscores or hyphens and are case-insensitive. Display names can be English or Arabic. Existing development profiles migrate to usernames `admin` and `worker`, retaining their passwords and historical user IDs.

An admin opens Settings → Worker accounts to add named workers, reset a selected worker's password, disable an account or enable it again. Each worker has a separately salted password hash. Resetting one worker does not modify another worker. Disabling or resetting invalidates existing local sessions using the account credential version. Workers cannot list/manage accounts or promote themselves. The database enforces exactly at most one admin; setup creates that admin. The inherited unconfigured `worker` placeholder remains for compatibility and has no usable password until an admin configures it.

Schema 6 replaces the old unique-role constraint. SQLite table rebuilding occurs in an independent transaction with FK enforcement temporarily disabled and a complete `foreign_key_check` before commit; the previous enforcement setting is restored even on failure. User IDs, business foreign keys, passwords and audit references are preserved. Encrypted desktop migrations remain in memory until the health checks pass. Older schema-5 application builds refuse the newer schema.

## Working API primitives

The local development API supports:

- `POST /v1/worker/invite` with an admin bearer token: a random single-use code, hashed at rest, valid for 24 hours.
- `POST /v1/worker/join`: strict payload containing `code`, `device_id`, `device_public_key`, `proof`, `username` and `password`. The proof is an Ed25519 signature over `pairingMessage` from the shared package. Scope comes from the stored invite, never a request shop ID. The transaction atomically registers the device, creates the worker and consumes the invite. A failed third-device attempt leaves the invite usable on an already authorized device. Foreign-shop device reuse is refused.
- `POST /v1/login/challenge`: registered `device_id`; returns a two-minute nonce. A new nonce replaces that device's previous nonce.
- `POST /v1/login`: username/password plus device ID, challenge and an Ed25519 signature over shared `loginMessage`. Challenge consumption prevents replay. Possession of a device ID alone is insufficient. Any account belonging to the shop can log in on either authorized device, retaining its own role.
- `POST /v1/worker/state` with admin token: disables/enables a worker or resets their password, advances the credential version, rejects stale server sessions, and audits the target account. The response explicitly reports `pending_until_sync: true` for remote offline propagation.

Both INSERT and UPDATE database triggers enforce a maximum of two enabled device registrations. Invite redemption does not transfer the encrypted shop key or the baseline business database yet.

## Still incomplete

The desktop is not connected to these endpoints. Invites cannot yet pair a second laptop through the desktop UI, baseline download is absent, and worker changes have no durable desktop outbox/inbound application. The local UI warning must not be read as proof that a sync queue exists. Pending offline propagation and acknowledgement remain to be implemented and tested. Do not operate two laptops as a synchronized shop using this build.

The API still needs production hosting/TLS, rate limiting, robust bootstrap recovery and the complete cloud isolation and sync suite. Initial bootstrap authorization relies on possession of a valid signed shop license; production setup/recovery handling needs further review.

## Evidence

`tests/accounts.test.ts`: independent named workers, role derived from account, worker management denial, SQL one-admin constraint, session invalidation, targeted audit entries and preserved FK integrity.

`tests/api.test.ts`: two-shop isolation, idempotency, raw tenant constraints, single-use/expired invites, device proofs, foreign-shop device refusal, two-slot rejection, challenge replay refusal, admin login on the second authorized device and disable/reset token invalidation.

`scripts/smoke-accounts.mjs`: actual desktop forms for owner username setup, two additional workers, disabling one, username login as the other and management denial. EN and AR account-panel screenshots are in `artifacts/accounts-en.png` and `artifacts/accounts-ar.png`.
