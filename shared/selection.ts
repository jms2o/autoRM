import type {Entity,Project,Wall} from './model';
import {uid} from './model';
import {lerp,projectPoint,translateEntity} from './geometry';
export function translateSelection(project:Project,ids:string[],dx:number,dy:number,copy=false){
 const selected=project.entities.filter(e=>ids.includes(e.id)&&!project.layers.find(l=>l.id===e.layerId)?.locked);
 if(!selected.length)throw new Error('Selecciona al menos un elemento desbloqueado.');
 const selectedIds=new Set(selected.map(e=>e.id));
 const transform=(e:Entity):Entity=>{
  if(!('wallId'in e))return translateEntity(e,dx,dy);
  if(selectedIds.has(e.wallId))return {...e};
  const wall=project.entities.find((w):w is Wall=>w.id===e.wallId&&w.type==='wall');
  if(!wall)return e;const c=lerp(wall.a,wall.b,e.t);return {...e,t:projectPoint({x:c.x+dx,y:c.y+dy},wall.a,wall.b).t};
 };
 if(!copy)return {project:{...project,entities:project.entities.map(e=>selectedIds.has(e.id)?transform(e):e)},ids:[...selectedIds]};
 const withChildren=[...selected,...project.entities.filter(e=>'wallId'in e&&selectedIds.has(e.wallId)&&!selectedIds.has(e.id))];
 const idMap=new Map(withChildren.map(e=>[e.id,uid()]));
 const copies=withChildren.map(e=>{const next={...transform(e),id:idMap.get(e.id)!};return 'wallId'in next?{...next,wallId:idMap.get(next.wallId)||next.wallId}:next;});
 return {project:{...project,entities:[...project.entities,...copies]},ids:copies.map(e=>e.id)};
}
