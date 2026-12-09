// Explicit integration check against the actual API; never logs credentials or cookies.
import {randomBytes,randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {newProject,projectSchema} from '../shared/model';
import {newWallStyle,saveWallStyle,assignWallStyle} from '../shared/wallStyles';
import {materialTakeoff} from '../shared/wallMaterials';

const args=process.argv.slice(2),baseIndex=args.indexOf('--base'),base=new URL(baseIndex>=0?args[baseIndex+1]:'https://stately-beige-shark-17.hostingersite.com/');
if(base.protocol!=='https:'&&!['localhost','127.0.0.1'].includes(base.hostname))throw Error('Use HTTPS or localhost.');
const create=args.includes('--create-account');
const email=create?`trazo-qa-v013-${randomUUID()}@example.invalid`:process.env.TRAZO_TEST_EMAIL;
const password=create?randomBytes(32).toString('base64url'):process.env.TRAZO_TEST_PASSWORD;
if(!email||!password)throw Error('Set test credentials in the environment, or pass --create-account for a dedicated test account.');
let cookie='',step='health';
async function request(route:string,method='GET',body?:unknown,expected=200){
 const response=await fetch(new URL('/api'+route,base),{method,redirect:'error',headers:{Origin:base.origin,'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 if(response.status!==expected)throw Error(`HTTP ${response.status}; expected ${expected}`);
 const set=response.headers.getSetCookie().find(s=>s.startsWith('trazo_session='));if(set)cookie=set.split(';')[0];
 return response.json();
}
try{
 const health=await request('/health');assert.equal(health.database,'ready');
 step=create?'register':'login';await request('/auth/'+(create?'register':'login'),'POST',{email,password,...(create?{name:'QA Trazo v0.13'}:{})},create?201:200);
 let p=newProject();p.name='QA v0.13 · persistencia de estilos';p.entities=[{id:'qa-wall',type:'wall',levelId:'ground',layerId:'walls',a:{x:0,y:0},b:{x:6,y:0},height:3,thickness:.18},{id:'qa-window',type:'window',wallId:'qa-wall',levelId:'ground',layerId:'openings',t:.5,width:1.2,height:1,sill:1,flip:false}];
 const style=newWallStyle();p=assignWallStyle(saveWallStyle(p,style),['qa-wall'],style.id);p.costRows=[{id:'qa-cost',name:'Mampostería',source:'wallMaterial',material:'Mampostería',manual:0,factor:1,waste:5,price:10,labor:2,unit:'m³'}];p=projectSchema.parse(p);
 const route='/projects/'+p.id;step='save revision 1';assert.equal((await request(route,'PUT',{project:p,expectedRevision:0})).revision,1);
 step='read revision 1';const first=await request(route);assert.equal(first.revision,1);assert.deepEqual(first.project,p);
 const edited=saveWallStyle(p,{...style,layers:style.layers.map((l,i)=>({...l,thickness:i===1?.2:l.thickness}))});
 step='save revision 2';assert.equal((await request(route,'PUT',{project:edited,expectedRevision:1})).revision,2);
 step='reject stale write';await request(route,'PUT',{project:p,expectedRevision:1},409);
 step='logout';await request('/auth/logout','POST',{});cookie='';await request(route,'GET',undefined,401);
 step='new login';await request('/auth/login','POST',{email,password});
 step='recover latest after new session';const restored=await request(route);assert.equal(restored.revision,2);assert.deepEqual(restored.project,edited);assert.deepEqual(materialTakeoff(restored.project),materialTakeoff(edited));
 step='recover historic revision';const historic=await request(route+'/versions/1');assert.equal(historic.revision,1);assert.deepEqual(historic.project,p);
 step='list stored revisions';const versions=await request(route+'/versions');assert.deepEqual(versions.map((v:{revision:number})=>v.revision),[2,1]);
 step='final logout';await request('/auth/logout','POST',{});cookie='';
 console.log(JSON.stringify({ok:true,origin:base.origin,projectId:p.id,revisions:[1,2],checks:['persisted native styles and openings','style update and material quantities','optimistic conflict rejected','new authenticated session recovered revision 2','historic revision 1 recovered'],retained:'Dedicated QA project/account; no production project modified.'},null,2));
}catch(error){
 // Auth response bodies and raw network errors can contain sensitive data. Do not echo them.
 console.error(JSON.stringify({ok:false,step,reason:error instanceof Error&&/^HTTP \d+; expected \d+$/.test(error.message)?error.message:'Integration assertion or network request failed.'}));process.exitCode=1;
}finally{cookie='';}
