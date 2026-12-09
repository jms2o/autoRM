import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import {rateLimit} from 'express-rate-limit';
import {randomBytes,randomUUID} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {z} from 'zod';
import type {RowDataPacket} from 'mysql2';
import {databaseConfigured,db} from './db';
import {hashPassword,tokenHash,verifyPassword} from './security';
import {projectSchema} from '../shared/model';

const app=express(),production=process.env.NODE_ENV==='production';
if(production&&!process.env.APP_ORIGIN)throw new Error('APP_ORIGIN is required in production.');
if(production&&!databaseConfigured())throw new Error('Configure MySQL before running in production.');
app.disable('x-powered-by');
app.use(helmet({contentSecurityPolicy:{directives:{defaultSrc:["'self'"],scriptSrc:["'self'"],styleSrc:["'self'","'unsafe-inline'"],imgSrc:["'self'",'data:','blob:'],connectSrc:["'self'"],objectSrc:["'none'"],frameAncestors:["'none'"],upgradeInsecureRequests:production?[]:null}},crossOriginEmbedderPolicy:false}));
app.use(express.json({limit:'8mb'}));
app.use('/api',(_req,res,next)=>{res.setHeader('Cache-Control','no-store');next();});
app.use('/api',(req,res,next)=>{
 if(['POST','PUT','PATCH','DELETE'].includes(req.method)){
  const origins=production?[process.env.APP_ORIGIN]:[process.env.APP_ORIGIN,'http://localhost:5173','http://127.0.0.1:5173','http://localhost:3000','http://127.0.0.1:3000'];
  if(!req.headers.origin||!origins.includes(req.headers.origin)){res.status(403).json({error:'Origen no permitido.'});return;}
  if(!req.is('application/json')){res.status(415).json({error:'Se requiere JSON.'});return;}
 }
 next();
});
app.get('/api/health',async(_req,res)=>{let database='not-configured';if(databaseConfigured()){try{await db().query('SELECT id FROM users LIMIT 1');database='ready';}catch{database='unavailable';}}res.json({status:'ok',database,registration:process.env.ALLOW_REGISTRATION==='true'});});
app.use('/api/auth',rateLimit({windowMs:15*60*1000,limit:30,standardHeaders:'draft-7',legacyHeaders:false,message:{error:'Demasiados intentos. Intenta de nuevo en 15 minutos.'}}));
app.use('/api',(req,res,next)=>{if(!databaseConfigured()){res.status(503).json({error:'MySQL no está configurado. Puedes trabajar y exportar en modo local.'});return;}next();});
const tokenFrom=(req:express.Request)=>req.headers.cookie?.split(';').map(x=>x.trim()).find(x=>x.startsWith('trazo_session='))?.slice(14)||'';
async function session(req:express.Request,res:express.Response,next:express.NextFunction){const token=tokenFrom(req);if(!/^[a-f0-9]{64}$/.test(token)){res.status(401).json({error:'Inicia sesión.'});return;}const [rows]=await db().execute<RowDataPacket[]>('SELECT u.id,u.name,u.email FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>UTC_TIMESTAMP()',[tokenHash(token)]);if(!rows.length){res.status(401).json({error:'Sesión caducada.'});return;}res.locals.user=rows[0];next();}
async function createSession(res:express.Response,userId:string){const token=randomBytes(32).toString('hex');await db().execute('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 7 DAY))',[tokenHash(token),userId]);res.cookie('trazo_session',token,{httpOnly:true,secure:production,sameSite:'strict',maxAge:7*86400000,path:'/'});}
const credentials=z.object({email:z.email().max(254).transform(s=>s.toLowerCase()),password:z.string().min(10).max(128)});
app.post('/api/auth/register',async(req,res)=>{
 if(process.env.ALLOW_REGISTRATION!=='true'){res.status(403).json({error:'El registro está cerrado. Solicita una cuenta al administrador.'});return;}
 const data=credentials.extend({name:z.string().trim().min(2).max(100)}).parse(req.body),id=randomUUID();
 const [exists]=await db().execute<RowDataPacket[]>('SELECT id FROM users WHERE email=?',[data.email]);if(exists.length){res.status(409).json({error:'No se pudo crear la cuenta con estos datos.'});return;}
 await db().execute('INSERT INTO users(id,email,name,password_hash) VALUES(?,?,?,?)',[id,data.email,data.name,await hashPassword(data.password)]);await createSession(res,id);res.status(201).json({id,email:data.email,name:data.name});
});
app.post('/api/auth/login',async(req,res)=>{const data=credentials.parse(req.body);const [rows]=await db().execute<RowDataPacket[]>('SELECT id,name,email,password_hash FROM users WHERE email=?',[data.email]);if(!rows.length||!await verifyPassword(data.password,rows[0].password_hash)){res.status(401).json({error:'Correo o contraseña incorrectos.'});return;}await createSession(res,rows[0].id);res.json({id:rows[0].id,name:rows[0].name,email:rows[0].email});});
app.post('/api/auth/logout',async(req,res)=>{await db().execute('DELETE FROM sessions WHERE token_hash=?',[tokenHash(tokenFrom(req))]);res.clearCookie('trazo_session',{path:'/'});res.json({ok:true});});
app.get('/api/auth/me',session,(_req,res)=>res.json(res.locals.user));
app.use('/api/projects',session);
app.get('/api/projects',async(_req,res)=>{const [rows]=await db().execute('SELECT id,name,revision,updated_at FROM projects WHERE owner_id=? ORDER BY updated_at DESC LIMIT 200',[res.locals.user.id]);res.json(rows);});
app.get('/api/projects/:id',async(req,res)=>{const [rows]=await db().execute<RowDataPacket[]>('SELECT document,revision FROM projects WHERE id=? AND owner_id=?',[req.params.id,res.locals.user.id]);if(!rows.length){res.status(404).json({error:'Proyecto no encontrado.'});return;}res.json({project:typeof rows[0].document==='string'?JSON.parse(rows[0].document):rows[0].document,revision:rows[0].revision});});
app.put('/api/projects/:id',async(req,res)=>{
 const {project,expectedRevision}=z.object({project:projectSchema,expectedRevision:z.number().int().min(0)}).parse(req.body);
 if(project.id!==req.params.id||!z.uuid().safeParse(project.id).success){res.status(400).json({error:'Identificador inválido.'});return;}
 const conn=await db().getConnection();try{
  await conn.beginTransaction();const [rows]=await conn.execute<RowDataPacket[]>('SELECT owner_id,revision FROM projects WHERE id=? FOR UPDATE',[project.id]);
  if(rows.length&&rows[0].owner_id!==res.locals.user.id){await conn.rollback();res.status(404).json({error:'Proyecto no encontrado.'});return;}
  if((rows[0]?.revision||0)!==expectedRevision){await conn.rollback();res.status(409).json({error:'Hay otra versión en el servidor. Exporta tu copia antes de abrir la versión más reciente.'});return;}
  const revision=expectedRevision+1,document=JSON.stringify(project);
  if(rows.length)await conn.execute('UPDATE projects SET name=?,document=?,revision=? WHERE id=?',[project.name,document,revision,project.id]);
  else await conn.execute('INSERT INTO projects(id,owner_id,name,document,revision) VALUES(?,?,?,?,?)',[project.id,res.locals.user.id,project.name,document,revision]);
  await conn.execute('INSERT INTO project_versions(project_id,revision,document) VALUES(?,?,?)',[project.id,revision,document]);
  await conn.commit();res.json({revision});
 }catch(e){await conn.rollback();throw e;}finally{conn.release();}
});
app.get('/api/projects/:id/versions',async(req,res)=>{const [rows]=await db().execute('SELECT v.revision,v.created_at FROM project_versions v JOIN projects p ON p.id=v.project_id WHERE p.id=? AND p.owner_id=? ORDER BY v.revision DESC LIMIT 50',[req.params.id,res.locals.user.id]);res.json(rows);});
app.get('/api/projects/:id/versions/:revision',async(req,res)=>{const [rows]=await db().execute<RowDataPacket[]>('SELECT v.document,v.revision FROM project_versions v JOIN projects p ON p.id=v.project_id WHERE p.id=? AND p.owner_id=? AND v.revision=?',[req.params.id,res.locals.user.id,req.params.revision]);if(!rows.length){res.status(404).json({error:'Versión no encontrada.'});return;}res.json({project:typeof rows[0].document==='string'?JSON.parse(rows[0].document):rows[0].document,revision:rows[0].revision});});
app.use('/api',(_req,res)=>res.status(404).json({error:'Ruta no encontrada.'}));
const dist=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../public');
app.use(express.static(dist,{index:'index.html',maxAge:production?'1h':0}));
app.get('/{*path}',(_req,res)=>res.sendFile(path.join(dist,'index.html')));
app.use((err:unknown,_req:express.Request,res:express.Response,_next:express.NextFunction)=>{if(err instanceof z.ZodError){res.status(400).json({error:err.issues[0]?.message||'Datos inválidos.'});return;}const e=err as {status?:number};if(e.status===413){res.status(413).json({error:'Proyecto demasiado grande (máximo 8 MB).'});return;}if(e.status===400){res.status(400).json({error:'JSON inválido.'});return;}console.error('Request failed:',err instanceof Error?err.name:'Error');res.status(500).json({error:'No se pudo completar la operación. Revisa la conexión y el esquema de MySQL.'});});
app.listen(Number(process.env.PORT)||3000,'0.0.0.0',()=>console.log(`Trazo Studio: http://localhost:${process.env.PORT||3000} — MySQL ${databaseConfigured()?'configured':'not configured'}`));
