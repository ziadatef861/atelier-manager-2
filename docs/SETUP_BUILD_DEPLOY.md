# Development setup, build and remaining deployment work

This workspace is a development checkpoint. Do not replace a production installation with it. The existing v1 app and data remain authoritative.

Node 24 and npm are required for development. End-user Electron packaging bundles its runtime. From atelier-2.0:

```powershell
npm ci
npm --prefix apps/desktop ci
npm run verify
npm run dist
```

The root build compiles the API and the offline issuer/migration tools, then the desktop. The desktop package has its own manifest/lockfile and a distinct NSIS identity. Root dependencies serve shared code; desktop dependencies serve packaging. Public verification key: config/issuer-public.pem.

Local API development:

```powershell
node services/api/build/server.cjs
```

It listens on 127.0.0.1:4318. ATELIER_API_DATA changes its development data directory. This is not a production deployment command. No cloud account has been created, no service credential embedded, and no paid subscription enabled. A Supabase-compatible durable adapter, RLS/storage policies, TLS-facing deployment, account pairing and end-to-end sync tests remain necessary.

Issue licenses using tools/license-issuer/issuer.ps1 (see LICENSING.md). New Windows installations need the developer's public key in their installer. Keep issuer private material offline outside the repository. Activating a shop creates a new isolated encrypted profile; it never opens v1's AppData folder.

Local named workers can now be added/reset/disabled in Settings. Existing profiles use usernames admin and worker after schema-6 upgrade. Worker laptop pairing, device replacement, signed admin-reset notices, cloud synchronization and update approval UI are not ready for user operation. Their complete setup procedures cannot honestly be supplied until those flows are implemented and verified. Refer to ACCEPTANCE_STATUS.md rather than treating design documents as evidence of completion.
