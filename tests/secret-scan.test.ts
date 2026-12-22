import {expect,it} from 'vitest';
import {readdirSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
it('contains no private signing key material in project source or generated application bundles',()=>{
 const hits:string[]=[];const walk=(directory:string)=>{for(const entry of readdirSync(directory,{withFileTypes:true})){if(['node_modules','.git','release','.test-data'].includes(entry.name))continue;const path=join(directory,entry.name);if(entry.isDirectory())walk(path);else if(/\.(ts|tsx|mjs|js|cjs|json|pem|md)$/.test(entry.name)){const s=readFileSync(path,'utf8');if(/-----BEGIN (?:ENCRYPTED |RSA |EC |OPENSSH )?PRIVATE KEY-----\s+[A-Za-z0-9+/=\r\n]{40}/.test(s))hits.push(path);}}};walk(resolve('.'));expect(hits).toEqual([]);
});
