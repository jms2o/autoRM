import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
function versionManifest(){
 const hash=createHash('sha256');
 const visit=(dir:string)=>{for(const entry of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name,'en'))){const name=`${dir}/${entry.name}`;if(entry.isDirectory())visit(name);else hash.update(name+'\n'+readFileSync(name,'utf8').replaceAll('\r\n','\n')+'\n');}};
 visit('src');visit('shared');
 let commit:string|null=null;try{commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();}catch{}
 return JSON.stringify({version:(JSON.parse(readFileSync('package.json','utf8')) as {version:string}).version,commit,sourceHash:hash.digest('hex')});
}
export default defineConfig({ plugins:[react(),{name:'trazo-version',generateBundle(){this.emitFile({type:'asset',fileName:'version.json',source:versionManifest()});}}], server:{port:5173,watch:{ignored:['**/tmp/**']},proxy:{'/api':'http://127.0.0.1:3000'}}, build:{chunkSizeWarningLimit:800} });
