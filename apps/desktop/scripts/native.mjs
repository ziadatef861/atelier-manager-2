import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
const require = createRequire(import.meta.url);
try { const Database=require('better-sqlite3'); const db=new Database(':memory:'); db.close(); }
catch { const result=spawnSync(process.platform==='win32'?'npm.cmd':'npm',['rebuild','better-sqlite3'],{stdio:'inherit',shell:process.platform==='win32'}); process.exit(result.status??1); }
