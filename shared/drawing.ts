import {polylineSegments,sampleArc} from './cadCurves';
import type {Project} from './model';
import {cadColor,cadLineweight} from './cadAppearance';
import type {BlockDefinition,Entity,Point,Primitive} from './model';
import {arcPoint,degrees} from './shapeMath';
export const isPrimitive=(e:Entity):e is Primitive=>['line','circle','arc','polyline','hatch','text'].includes(e.type);
/** Similarity transforms preserve circular arcs and constant hatch spacing. */
export function mapPrimitive(e:Primitive,point:(p:Point)=>Point,factor=1,reflected=false):Primitive{
 if(e.type==='line')return {...e,a:point(e.a),b:point(e.b)};
 if(e.type==='circle')return {...e,center:point(e.center),radius:e.radius*factor};
 if(e.type==='text'){if(e.rotation===undefined&&!e.cad)return {...e,at:point(e.at),size:e.size*factor};const origin=point(e.at),axis=point(arcPoint(e.at,1,e.rotation||0));return {...e,at:origin,size:e.size*factor,rotation:degrees(Math.atan2(axis.y-origin.y,axis.x-origin.x)*180/Math.PI),textFlags:(e.textFlags||0)^(reflected?4:0)};}
 if(e.type==='arc'){const c=point(e.center),s=point(arcPoint(e.center,e.radius,e.startAngle));return {...e,center:c,radius:e.radius*factor,startAngle:degrees(Math.atan2(s.y-c.y,s.x-c.x)*180/Math.PI),sweep:e.sweep*(reflected?-1:1)};}
 if(e.type==='polyline')return {...e,points:e.points.map(point),...(e.cad?.polylineWidth?{cad:{...e.cad,polylineWidth:e.cad.polylineWidth*factor}}:{}),...(e.bulges?{bulges:e.bulges.map(b=>reflected?-b:b)}:{})};
 const origin=e.points[0],a=point(origin),b=point(arcPoint(origin,1,e.angle));
 return {...e,points:e.points.map(point),spacing:e.spacing*factor,angle:degrees(Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI)};
}
export function expandBlock(e:Extract<Entity,{type:'block'}>,definition:BlockDefinition,layers?:Project['layers']):Primitive[]{
 const angle=e.angle*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),sy=(e.scaleY??e.scale)*(e.mirror?-1:1),base=definition.basePoint||{x:0,y:0};
 const point=(p:Point)=>{const x=(p.x-base.x)*e.scale,y=(p.y-base.y)*sy;return {x:e.at.x+x*c-y*s,y:e.at.y+x*s+y*c};};
 const same=Math.abs(Math.abs(sy)-e.scale)<1e-10;
 return definition.entities.flatMap((p,i)=>{
  const layerId=definition.cad?.preserveLayers&&p.layerId!==layers?.find(l=>l.cad?.name==='0')?.id?p.layerId:e.layerId;
  const layer=layers?.find(l=>l.id===e.layerId),attrs=p.cad?.aci===0&&!p.cad.color?{...p.cad,...(e.cad?.aci===7||(!e.cad?.color&&(e.cad?.aci===undefined||e.cad.aci===256)&&layer?.cad?.aci===7&&!layer.cad.trueColor)?{aci:7,color:undefined}:{color:cadColor(e.cad,layer),aci:undefined})}:p.cad;
  const cad=attrs?{...attrs,...(attrs.lineweight===-2?{lineweight:Math.round(cadLineweight(e.cad,layer)*100)}:{}),...(attrs.lineType==='BYBLOCK'?{lineType:e.cad?.lineType&&e.cad.lineType!=='BYLAYER'&&e.cad.lineType!=='BYBLOCK'?e.cad.lineType:layer?.cad?.lineType||'CONTINUOUS'}:{})}:undefined;
  const decorate=(v:Primitive,j=0)=>({...v,id:e.id+'-'+i+(j?'-'+j:''),layerId,levelId:e.levelId,...(cad?{cad}:{})});
  if(same)return [decorate(mapPrimitive(p,point,e.scale,e.mirror))];
  if(p.type==='circle'||p.type==='arc'||p.type==='polyline'&&p.bulges?.some(b=>b)){
   const maxScale=Math.max(e.scale,Math.abs(sy));let points:Point[];
   if(p.type==='polyline')points=polylineSegments(p).flatMap(seg=>seg.arc?sampleArc(seg.arc,maxScale).slice(0,-1):[seg.a]).concat(p.closed?[]:[p.points.at(-1)!]);
   else points=sampleArc({...p,startAngle:p.type==='circle'?0:p.startAngle,sweep:p.type==='circle'?360:p.sweep},maxScale);
   points=points.map(point);if(p.type==='polyline'&&p.closed)points.push(points[0]);const out:Primitive[]=[];for(let j=0;j<points.length-1;j+=255)out.push(decorate({id:p.id,levelId:e.levelId,layerId,type:'polyline',points:points.slice(j,j+256),closed:false,...(cad?{cad}:{})},j));return out;
  }
  if(p.type==='text'){const at=point(p.at),r=(p.rotation||0)*Math.PI/180,axis=point({x:p.at.x+Math.cos(r),y:p.at.y+Math.sin(r)}),vertical=point({x:p.at.x-Math.sin(r),y:p.at.y+Math.cos(r)}),x=Math.hypot(axis.x-at.x,axis.y-at.y),y=Math.hypot(vertical.x-at.x,vertical.y-at.y);return [decorate({...p,at,rotation:degrees(Math.atan2(axis.y-at.y,axis.x-at.x)*180/Math.PI),size:p.size*y,widthFactor:(p.widthFactor??1)*x/y,textFlags:(p.textFlags||0)^(e.mirror?4:0)})];}
  return [decorate(mapPrimitive(p,point,Math.abs(sy),e.mirror))];
 });
}
export function expandEntities(entities:Entity[],blocks:BlockDefinition[]=[]):Entity[]{return entities.flatMap(e=>{if(e.type!=='block')return [e];const def=blocks.find(b=>b.id===e.blockId);return def?expandBlock(e,def):[];});}
