# Security and privacy

Implemented local primitives: AES-256-GCM with shop/file authenticated context; per-shop random data key; Windows safeStorage wrapping; scrypt recovery wrapping; salted password helpers; signed Ed25519 licenses; encrypted backup containers; tenant CHECK constraints; token-scoped development API; repository/bundle private-key scan.

No production customer data has been uploaded. This release does not implement end-to-end encryption for cloud sync. In the intended hosted service, provider staff, the developer/project owner and privileged server code can technically read cloud business/customer data. Local encryption does not prevent this. Least-privilege roles, PostgreSQL RLS, separate PII tables, minimal synced fields, private storage prefixes, expiring URLs and access logging must be implemented and tested before deployment. Absence of a developer dashboard does not prevent database administrators reading data.

The current API binds 127.0.0.1 only and uses local files for development. Do not expose it publicly: production TLS, rate limiting/login backoff, desktop integration of device-proof authentication, durable cloud isolation and operational logging are not yet complete. Server sessions store only token hashes, and the server never receives a local data-encryption key in the present implementation.

The issuer private key was generated outside the project under the current Windows user's .atelier-manager-2-issuer directory. It is passphrase-encrypted; the convenience passphrase file is protected with Windows DPAPI. Only the public key is in config/issuer-public.pem. Back up the private key and recoverable passphrase offline; a DPAPI file alone is not a portable recovery method.

Outstanding risks include recovery UI on a new Windows installation, portable backup key envelopes, dependency audit findings, crash consistency under disk failures, and complete tenant/photo/export IDOR testing. No independent security audit has been completed.

Invoice/recovery HTML is rendered in a non-persistent browser session without a plaintext HTML file. User-requested PDFs, Excel exports and operating-system print spooler output remain outside the vault by design.

The development API now requires a one-time Ed25519 device challenge on login and proof of possession during invite redemption. This does not complete production transport/rate-limit/bootstrap hardening.
