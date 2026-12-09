import type {BlockDefinition,Entity,Point,Primitive} from './model';
import {arcPoint,degrees} from './shapeMath';
export const isPrimitive=(e:Entity):e is Primitive=>['line','circle','arc','polyline','hatch','text'].includes(e.type);
/** Similarity transforms preserve circular arcs and constant hatch spacing. */
export function mapPrimitive(e:Primitive,point:(p:Point)=>Point,factor=1,reflected=false):Primitive{
 if(e.type==='line')return {...e,a:point(e.a),b:point(e.b)};
 if(e.type==='circle')return {...e,center:point(e.center),radius:e.radius*factor};
 if(e.type==='text')return {...e,at:point(e.at),size:e.size*factor};
 if(e.type==='arc'){const c=point(e.center),s=point(arcPoint(e.center,e.radius,e.startAngle));return {...e,center:c,radius:e.radius*factor,startAngle:degrees(Math.atan2(s.y-c.y,s.x-c.x)*180/Math.PI),sweep:e.sweep*(reflected?-1:1)};}
 if(e.type==='polyline')return {...e,points:e.points.map(point)};
 const origin=e.points[0],a=point(origin),b=point(arcPoint(origin,1,e.angle));
 return {...e,points:e.points.map(point),spacing:e.spacing*factor,angle:degrees(Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI)};
}
export function expandBlock(e:Extract<Entity,{type:'block'}>,definition:BlockDefinition):Primitive[]{
 const angle=e.angle*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
 const point=(p:Point)=>{const x=p.x*e.scale,y=p.y*e.scale*(e.mirror?-1:1);return {x:e.at.x+x*c-y*s,y:e.at.y+x*s+y*c};};
 return definition.entities.map((p,i)=>({...mapPrimitive(p,point,e.scale,e.mirror),id:e.id+'-'+i,layerId:e.layerId,levelId:e.levelId}));
}
export function expandEntities(entities:Entity[],blocks:BlockDefinition[]=[]):Entity[]{return entities.flatMap(e=>{if(e.type!=='block')return [e];const def=blocks.find(b=>b.id===e.blockId);return def?expandBlock(e,def):[];});}
