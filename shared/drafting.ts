import {polylineSegments} from './cadCurves';
import {projectSchema,uid,type Entity,type Point,type Project} from './model';
import {distance} from './geometry';
import {degrees} from './shapeMath';
import {expandBlock,isPrimitive,mapPrimitive} from './drawing';
const valid=(project:Project,ids:string[])=>{const r=projectSchema.safeParse(project);if(!r.success)throw new Error(r.error.issues[0].message);return {project:r.data,ids};};
const unlocked=(p:Project,e:Entity)=>{if(p.layers.some(l=>l.id===e.layerId&&l.locked))throw new Error('El elemento está en una capa bloqueada.');};
export function createBlock(p:Project,ids:string[],name:string,base:Point){
 const entities=p.entities.filter(e=>ids.includes(e.id));if(!entities.length)throw new Error('Selecciona primero los objetos de dibujo 2D.');
 if(entities.some(e=>!isPrimitive(e)))throw new Error('Los bloques admiten líneas, círculos, arcos, polilíneas, sombreados y textos. Excluye muros, aberturas, espacios, cotas y otros bloques.');
 if(new Set(entities.map(e=>e.levelId)).size!==1)throw new Error('Usa objetos de un solo nivel.');
 entities.forEach(e=>unlocked(p,e));if(!name.trim())throw new Error('Indica un nombre para el bloque.');
 if(p.blocks.some(b=>b.name.toLocaleLowerCase()===name.trim().toLocaleLowerCase()))throw new Error('Ya existe un bloque con ese nombre.');
 const def={id:uid(),name:name.trim(),entities:entities.filter(isPrimitive).map(e=>mapPrimitive(e,pt=>({x:pt.x-base.x,y:pt.y-base.y})))};
 const instance:Entity={id:uid(),type:'block',blockId:def.id,at:base,angle:0,scale:1,mirror:false,layerId:entities[0].layerId,levelId:entities[0].levelId};
 return valid({...p,blocks:[...p.blocks,def],entities:[...p.entities.filter(e=>!ids.includes(e.id)),instance]},[instance.id]);
}
export function insertBlock(p:Project,blockId:string,at:Point,levelId:string,scale=1,angle=0){
 if(!p.blocks.some(b=>b.id===blockId))throw new Error('Selecciona un bloque de la biblioteca.');
 const layer=p.layers.find(l=>l.id==='drawing');if(!layer||layer.locked||!layer.visible)throw new Error('Activa y desbloquea la capa Dibujo auxiliar.');
 const e:Entity={id:uid(),type:'block',blockId,at,levelId,layerId:layer.id,scale,angle:degrees(angle),mirror:false};return valid({...p,entities:[...p.entities,e]},[e.id]);
}
export function explode(p:Project,ids:string[]){
 const chosen=p.entities.filter(e=>ids.includes(e.id));if(!chosen.length)throw new Error('Selecciona bloques o polilíneas para descomponer.');
 if(chosen.some(e=>e.type!=='block'&&e.type!=='polyline'))throw new Error('DESCOMPONER admite bloques y polilíneas.');chosen.forEach(e=>unlocked(p,e));
 const newIds:string[]=[];
 const entities=p.entities.flatMap((e):Entity[]=>{
  if(!ids.includes(e.id))return [e];let pieces:Entity[]=[];
  if(e.type==='block'){const def=p.blocks.find(b=>b.id===e.blockId);if(!def)throw new Error('Bloque inexistente.');pieces=expandBlock(e,def,p.layers);}
  if(e.type==='polyline')pieces=polylineSegments(e).map(s=>s.arc?{id:'',type:'arc',...s.arc,cad:e.cad,strokeWidth:e.strokeWidth,layerId:e.layerId,levelId:e.levelId}:{id:'',type:'line',cad:e.cad,strokeWidth:e.strokeWidth,layerId:e.layerId,levelId:e.levelId,a:s.a,b:s.b});
  return pieces.map(piece=>{const id=uid();newIds.push(id);return {...piece,id};});
 });return valid({...p,entities},newIds);
}
export function hatchBoundary(e:Entity):Point[]{
 if(e.type==='polyline'&&e.bulges?.some(b=>b))throw Error('El sombreado no admite contorno con arcos. No se sustituye por sus cuerdas.');
 if(e.type==='polyline'&&e.closed)return e.points.map(p=>({...p}));
 if(e.type==='room')return [e.a,{x:e.b.x,y:e.a.y},e.b,{x:e.a.x,y:e.b.y}].map(p=>({...p}));
 throw new Error('Elige una polilínea cerrada o un espacio, o dibuja el contorno sobre un área vacía.');
}
export function filletLines(p:Project,first:string,pick1:Point,second:string,pick2:Point,radius:number){
 const a=p.entities.find(e=>e.id===first),b=p.entities.find(e=>e.id===second);
 if(!a||!b||a.type!=='line'||b.type!=='line'||a.id===b.id)throw new Error('Selecciona dos líneas distintas. El empalme no modifica muros.');
 if(a.levelId!==b.levelId)throw new Error('Las líneas deben estar en el mismo nivel.');unlocked(p,a);unlocked(p,b);
 if(!Number.isFinite(radius)||radius<.001||radius>10000)throw new Error('El radio debe estar entre 0.001 y 10000 m.');
 const sub=(a:Point,b:Point)=>({x:a.x-b.x,y:a.y-b.y}),cross=(a:Point,b:Point)=>a.x*b.y-a.y*b.x,dot=(a:Point,b:Point)=>a.x*b.x+a.y*b.y;
 const da=sub(a.b,a.a),db=sub(b.b,b.a),den=cross(da,db);if(Math.abs(den)<1e-9*distance(a.a,a.b)*distance(b.a,b.b))throw new Error('No se pueden empalmar líneas paralelas.');
 const t=cross(sub(b.a,a.a),db)/den,corner={x:a.a.x+t*da.x,y:a.a.y+t*da.y};
 const ray=(e:typeof a,pick:Point)=>{const d=sub(e.b,e.a),length=distance(e.a,e.b),q=sub(pick,corner);let sign=Math.sign(dot(d,q));if(Math.abs(dot(d,q))/length<.005)throw new Error('Pulsa en el lado que quieres conservar, separado de la intersección.');return {x:d.x/length*sign,y:d.y/length*sign};};
 const u=ray(a,pick1),v=ray(b,pick2),theta=Math.acos(Math.max(-1,Math.min(1,dot(u,v)))),along=radius/Math.tan(theta/2);
 const tangent=(e:typeof a,u:Point)=>{
  const q={x:corner.x+u.x*along,y:corner.y+u.y*along},len=distance(e.a,e.b),d=sub(e.b,e.a),t=dot(sub(q,e.a),d)/(len*len);
  if(t<-1e-8||t>1+1e-8)throw new Error('El radio no cabe en los segmentos. Reduce el radio o extiende primero las líneas.');
  const far=dot(sub(e.a,corner),u)>dot(sub(e.b,corner),u)?e.a:e.b;
  if(distance(far,q)<.001)throw new Error('El radio elimina una de las líneas. Usa un radio menor.');
  return {q,entity:{...e,a:far,b:q}};
 };
 const ta=tangent(a,u),tb=tangent(b,v),bis={x:u.x+v.x,y:u.y+v.y},bisLen=Math.hypot(bis.x,bis.y),dist=radius/Math.sin(theta/2),center={x:corner.x+bis.x/bisLen*dist,y:corner.y+bis.y/bisLen*dist};
 const angle=(q:Point)=>degrees(Math.atan2(q.y-center.y,q.x-center.x)*180/Math.PI),startAngle=angle(ta.q);let sweep=degrees(angle(tb.q)-startAngle);if(sweep>180)sweep-=360;
 const arc:Entity={id:uid(),type:'arc',strokeWidth:a.strokeWidth,layerId:a.layerId,levelId:a.levelId,center,radius,startAngle,sweep};
 return valid({...p,entities:[...p.entities.map(e=>e.id===a.id?ta.entity:e.id===b.id?tb.entity:e),arc]},[a.id,b.id,arc.id]);
}
