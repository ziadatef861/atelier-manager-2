# Architecture and implementation status

This is an unfinished development build, not an accepted production 2.0 release. See ACCEPTANCE_STATUS.md. No cloud deployment has occurred.

Electron/TypeScript/React/Vite and SQLite are retained from v1.0.15. Desktop UI calls validated IPC; main owns sessions and application services. Business, accounting, reports, validation and money code are copied into packages/shared/src/legacy, with desktop re-exports. There are no imports from the original v1 workspace. The Node API uses those same services.

Local database pages reside in memory while unlocked. Each successful IPC response is preceded by an authenticated AES-256-GCM snapshot write through a temporary file, flush and rename. Photos are encrypted individually. This avoids plaintext database/WAL files. It is an equivalent encrypted-container approach, not SQLCipher. Whole-database snapshots impose a performance/memory limit that still needs representative load and power-loss testing. DPAPI-backed Electron safeStorage wraps the random per-shop key; scrypt recovery wrapping is independent of licensing.

Local SQLite databases contain one shop. bindTenant adds shop_id and a fixed-tenant CHECK constraint to every business table. Separate files plus these constraints provide local database isolation. API sessions derive shop and account from stored tokens; request shop_id overrides are rejected. API business mutations and idempotency results commit together in a per-shop SQLite transaction.

The current API is a loopback-only Node development server with local persistence. It is not yet the requested hosted relay. Supabase is the provisional cloud target because PostgreSQL RLS and storage policies suit tenant isolation, but the native SQLite Node adapter cannot run unchanged in Supabase Edge Functions. A tested cloud adapter/deployment is a remaining requirement, not a completed integration.

The intended authoritative log retains immutable operations and server receipt order. The pure sync projection models conflict retention, field merges and HLCs, but is not yet wired to desktop writes or a cloud transport. Do not use this build for two-device shop operation.

Schema 6 and the desktop now use the same shared migration runner. Named worker accounts and versioned credentials replace the old unique worker-role slot; the API has transactional invite redemption and one-time device login challenges. Desktop-to-API account propagation remains unconnected; see ACCOUNTS_AND_PAIRING.md.
