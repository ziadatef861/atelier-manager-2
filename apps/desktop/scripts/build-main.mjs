import { build } from 'esbuild';
import { mkdir, cp } from 'node:fs/promises';
await mkdir('build', {recursive:true});
await build({entryPoints:['src/main/main.ts'],bundle:true,platform:'node',format:'cjs',target:'node22',outfile:'build/main.cjs',external:['electron','better-sqlite3'],logLevel:'info'});
await build({entryPoints:['src/preload/index.ts'],bundle:true,platform:'node',format:'cjs',target:'node22',outfile:'build/preload.cjs',external:['electron'],logLevel:'info'});
await cp('src/main/db/migrations','build/migrations',{recursive:true});
await mkdir('dist/fonts',{recursive:true});
await cp('node_modules/@fontsource/noto-sans-arabic/files/noto-sans-arabic-arabic-400-normal.woff2','dist/fonts/noto-sans-arabic-arabic-400-normal.woff2');
await cp('node_modules/@fontsource/noto-sans-arabic/LICENSE','dist/fonts/OFL.txt');

await cp('../../config/issuer-public.pem','build/issuer-public.pem');
