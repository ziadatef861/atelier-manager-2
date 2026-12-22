import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
const require=createRequire(import.meta.url);
const result=spawnSync(require('electron'),['-e',"const Database=require('better-sqlite3');const db=new Database(':memory:');db.exec('CREATE TABLE check_native(id INTEGER)');console.log('SQLite native addon works in Electron '+process.versions.electron);db.close();"],{stdio:'inherit',env:{...process.env,ELECTRON_RUN_AS_NODE:'1'}});
process.exit(result.status??1);
