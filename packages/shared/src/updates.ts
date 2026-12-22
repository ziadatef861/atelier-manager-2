import {z} from 'zod';
import {readFileSync} from 'node:fs';
import {digest} from './crypto';
import {verifySigned,type Signed} from './license';

export const releaseSchema=z.object({version:z.string().regex(/^\d+\.\d+\.\d+$/),schema:z.number().int().positive(),sha256:z.string().regex(/^[a-f0-9]{64}$/),url:z.string().url().refine(s=>s.startsWith('https://')),published_at:z.string().datetime()}).strict();
export type Release=z.infer<typeof releaseSchema>;
export function verifyRelease(manifest:Signed<Release>,publicKey:string,installer:string){const release=releaseSchema.parse(verifySigned(manifest,publicKey));if(digest(readFileSync(installer))!==release.sha256)throw new Error('Installer checksum mismatch');return release;}
export async function approvedUpdate(options:{isAdmin:boolean;approved:boolean;verify:()=>void;backup:()=>Promise<void>;install:()=>Promise<void>}){
 if(!options.isAdmin||!options.approved)throw new Error('Admin approval required');options.verify();await options.backup();await options.install();
}
export async function guardedMigration(options:{current:number;supported:number;backup:()=>Promise<void>;migrate:()=>Promise<void>;health:()=>Promise<void>;restore:()=>Promise<void>}){
 if(options.current>options.supported)throw new Error('A newer application is required');
 if(options.current===options.supported)return;
 await options.backup();try{await options.migrate();await options.health();}catch(error){await options.restore();throw error;}
}
