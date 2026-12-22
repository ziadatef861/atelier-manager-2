import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
await mkdir('tools/license-issuer/build',{recursive:true});
await build({entryPoints:['tools/license-issuer/index.ts'],bundle:true,platform:'node',format:'esm',target:'node24',outfile:'tools/license-issuer/build/issuer.mjs'});
await mkdir('tools/migrate-v1/build',{recursive:true});
await build({entryPoints:['tools/migrate-v1/index.ts'],bundle:true,platform:'node',format:'cjs',target:'node24',outfile:'tools/migrate-v1/build/migrate.cjs',external:['better-sqlite3']});

await mkdir('services/api/build',{recursive:true});
await build({entryPoints:['services/api/src/server.ts'],bundle:true,platform:'node',format:'cjs',target:'node24',outfile:'services/api/build/server.cjs',external:['better-sqlite3']});
