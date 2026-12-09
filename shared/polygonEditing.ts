import {projectSchema,uid,type Project,type Point} from './model';
import type {PolygonEntity} from './polygons';
export function parseRingCoordinates(text:string):Point[]{
 return text.trim().split(/\n|;/).filter(s=>s.trim()).map(line=>{
  const parts=line.trim().split(',').map(s=>s.trim());
  if(parts.length!==2||parts.some(s=>s==='')||parts.some(s=>!Number.isFinite(Number(s))))throw Error('Escribe un punto X,Y por línea, con números finitos.');
  return {x:Number(parts[0]),y:Number(parts[1])};
 });
}
function validated(project:Project,id:string){const result=projectSchema.safeParse(project);if(!result.success)throw Error(result.error.issues[0].message);return {project:result.data,id};}
export function createPolygon(p:Project,type:PolygonEntity['type'],points:Point[],levelId:string,name:string,thickness=.18,z=0){
 const layerId=type==='polygonRoom'?'rooms':'drawing',layer=p.layers.find(l=>l.id===layerId);
 if(!layer?.visible||layer.locked)throw Error('Activa y desbloquea la capa de destino.');
 const entity:PolygonEntity={id:uid(),type,levelId,layerId,name,points,holes:[],z,...(type==='polygonSlab'?{thickness}:{})} as PolygonEntity;
 return validated({...p,entities:[...p.entities,entity]},entity.id);
}
export function addPolygonHole(p:Project,id:string,points:Point[]){
 const e=p.entities.find(e=>e.id===id);
 if(!e||(e.type!=='polygonRoom'&&e.type!=='polygonSlab'))throw Error('Selecciona un espacio o una losa poligonal para añadir el hueco.');
 if(!p.layers.some(l=>l.id===e.layerId&&l.visible&&!l.locked))throw Error('Activa y desbloquea la capa del objeto.');
 return validated({...p,entities:p.entities.map(item=>item.id===id?{...e,holes:[...(e.holes||[]),points]}:item)},id);
}
// Removing a ring or changing vertex counts must not silently retarget paper dimensions.
export function invalidatePolygonTopology(previous:Project,next:Project):Project{
 if(!next.sheets?.length)return next;
 const old=new Map(previous.entities.filter(e=>e.type==='polygonRoom'||e.type==='polygonSlab').map(e=>[e.id,e]));
 const current=new Map(next.entities.filter(e=>e.type==='polygonRoom'||e.type==='polygonSlab').map(e=>[e.id,e]));
 return {...next,sheets:next.sheets.map(sheet=>({...sheet,marks:sheet.marks.map(m=>{
  if(m.type!=='dimension'||!m.modelPoints)return m;
  const check=(a:NonNullable<typeof m.modelPoints>['a'])=>{
   const before=a.objectId?old.get(a.objectId):undefined,after=a.objectId?current.get(a.objectId):undefined;
   if(!before||!after||a.ringIndex===undefined)return a;
   const r=a.ringIndex,changed=r>0&&(after.holes?.length||0)<(before.holes?.length||0)||
    (r===0?before.points.length:before.holes?.[r-1]?.length)!==(r===0?after.points.length:after.holes?.[r-1]?.length);
   return changed?{...a,invalidated:true}:a;
  };
  return {...m,modelPoints:{a:check(m.modelPoints.a),b:check(m.modelPoints.b)}};
 })}))};
}
