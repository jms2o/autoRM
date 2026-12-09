import {readFile} from 'node:fs/promises';
import {db} from './db';
const sql=await readFile(new URL('./schema.sql',import.meta.url),'utf8');
try{for(const statement of sql.split(';').filter(s=>s.trim()))await db().query(statement);console.log('Esquema MySQL preparado.');}finally{await db().end();}
