import {promises as fs} from 'node:fs';
import {resolve,relative,parse} from 'node:path';
import {DomainError} from '../../shared/domain';

const marker='.reset-request.json';
const format='atelier-reset-all-data';
function rootPath(directory:string){const root=resolve(directory);if(root===parse(root).root)throw new DomainError('errors.resetFailed');return root;}
function child(root:string,name:string){const target=resolve(root,name);if(relative(root,target)!==name||name.includes('/')||name.includes('\\'))throw new DomainError('errors.resetFailed');return target;}
function owned(name:string){return ['atelier.sqlite','atelier.sqlite-wal','atelier.sqlite-shm','atelier.sqlite-journal','photos','backups','logs','print-temp','pending-restore.json'].includes(name)||/^atelier\.sqlite\.pre-migration-\d+\.sqlite$/.test(name)||/^\.(restore|rollback|backup|verify)-[a-f0-9]+$/.test(name);}

/** Called only after main-process administrator reauthentication and the maintenance gate. */
export async function requestDataReset(directory:string):Promise<void>{
 const root=rootPath(directory),file=child(root,marker),temporary=child(root,'.reset-request.tmp');
 try{const handle=await fs.open(temporary,'w');try{await handle.writeFile(JSON.stringify({format,version:1}));await handle.sync();}finally{await handle.close();}await fs.rename(temporary,file);}
 catch{await fs.rm(temporary,{force:true}).catch(()=>undefined);throw new DomainError('errors.resetFailed');}
}

export async function hasPendingReset(directory:string):Promise<boolean>{
 try{await fs.access(child(rootPath(directory),marker));return true;}catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')return false;throw error;}
}

/** Before SQLite opens. Keep the marker until every deletion succeeds so interrupted resets resume. */
export async function applyPendingReset(directory:string):Promise<boolean>{
 const root=rootPath(directory),file=child(root,marker);if(!await hasPendingReset(root))return false;
 const request=JSON.parse(await fs.readFile(file,'utf8')) as {format?:string;version?:number};
 if(request.format!==format||request.version!==1)throw new DomainError('errors.resetFailed');
 for(const entry of await fs.readdir(root)){if(owned(entry))await fs.rm(child(root,entry),{recursive:true,force:true,maxRetries:3,retryDelay:100});}
 await fs.unlink(file);return true;
}
