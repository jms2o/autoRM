import {build} from 'esbuild';
import {copyFile} from 'node:fs/promises';
await build({entryPoints:['server/index.ts','server/migrate.ts'],bundle:true,platform:'node',format:'esm',packages:'external',outdir:'dist/server',target:'node22'});
await copyFile('server/schema.sql','dist/server/schema.sql');
