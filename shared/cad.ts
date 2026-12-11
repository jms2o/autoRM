import {mapRegion} from './polygons';
import {isPrimitive,mapPrimitive} from './drawing';
import {degrees,onArc} from './shapeMath';
import {projectSchema,uid,type Entity,type Opening,type Point,type Project} from './model';
import {distance,lerp,projectPoint,snapPoint} from './geometry';

export type Segment=Extract<Entity,{type:'line'|'wall'}>;
export type Boundary=Segment|Extract<Entity,{type:'circle'}>;
export type Transform={kind:'rotate';base:Point;angle:number}|{kind:'scale';base:Point;factor:number}|{kind:'mirror';a:Point;b:Point};
export const isBoundary=(e:Entity):e is Boundary=>['line','wall','circle'].includes(e.type);
const EPS=1e-8;
const cross=(a:Point,b:Point)=>a.x*b.y-a.y*b.x;
const sub=(a:Point,b:Point)=>({x:a.x-b.x,y:a.y-b.y});

/** Parameters on an infinite target line, intersecting a finite boundary. */
export function intersections(a:Point,b:Point,boundary:Boundary):number[]{
 const d=sub(b,a),len2=d.x*d.x+d.y*d.y;if(len2<EPS*EPS)return [];
 if(boundary.type==='circle'){
  const q=sub(boundary.center,a),centerT=(q.x*d.x+q.y*d.y)/len2,foot=lerp(a,b,centerT);
  const gap=distance(foot,boundary.center),h2=boundary.radius**2-gap**2,tol=1e-12*Math.max(1,boundary.radius**2,gap**2);
  if(h2<-tol)return [];if(Math.abs(h2)<=tol)return [centerT];
  const dt=Math.sqrt(h2/len2);return [centerT-dt,centerT+dt];
 }
 const s=sub(boundary.b,boundary.a),den=cross(d,s);
 if(Math.abs(den)<=EPS*Math.sqrt(len2*(s.x*s.x+s.y*s.y)))return [];
 const q=sub(boundary.a,a),t=cross(q,s)/den,u=cross(q,d)/den;
 return u>=-EPS&&u<=1+EPS?[t]:[];
}
function editable(p:Project,e:Entity){if(p.layers.find(l=>l.id===e.layerId)?.locked)throw new Error('La operación afecta una capa bloqueada. Desbloquéala primero.');}
function validated(p:Project,ids:string[]){const result=projectSchema.safeParse(p);if(!result.success)throw new Error(result.error.issues[0].message);return {project:result.data,ids};}
function selection(p:Project,ids:string[]){
 const roots=p.entities.filter(e=>ids.includes(e.id));if(!roots.length)throw new Error('Selecciona primero los elementos.');
 for(const e of roots){editable(p,e);if('wallId'in e&&!ids.includes(e.wallId))throw new Error('Para girar, escalar o reflejar una abertura, selecciona también su muro.');}
 const all=p.entities.filter(e=>ids.includes(e.id)||('wallId'in e&&ids.includes(e.wallId)));
 all.forEach(e=>editable(p,e));return all;
}
export function transformPoint(p:Point,t:Transform):Point{
 if(t.kind==='scale')return {x:t.base.x+(p.x-t.base.x)*t.factor,y:t.base.y+(p.y-t.base.y)*t.factor};
 if(t.kind==='rotate'){const a=t.angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a),q=sub(p,t.base);return {x:t.base.x+q.x*c-q.y*s,y:t.base.y+q.x*s+q.y*c};}
 const d=sub(t.b,t.a),len2=d.x*d.x+d.y*d.y;if(len2<.0001)throw new Error('Define un eje de espejo de al menos 0.01 m.');
 const q=sub(p,t.a),u=(q.x*d.x+q.y*d.y)/len2;return {x:2*(t.a.x+u*d.x)-p.x,y:2*(t.a.y+u*d.y)-p.y};
}
export function transformSelection(p:Project,ids:string[],t:Transform){
 if(t.kind==='scale'&&(!Number.isFinite(t.factor)||t.factor<=0||t.factor>1000))throw new Error('El factor debe ser mayor que 0 y como máximo 1000.');
 if(t.kind==='rotate'&&!Number.isFinite(t.angle))throw new Error('Indica un ángulo válido en grados.');
 const chosen=selection(p,ids),chosenIds=new Set(chosen.map(e=>e.id));
 const angle=t.kind==='rotate'?t.angle:t.kind==='mirror'?2*Math.atan2(t.b.y-t.a.y,t.b.x-t.a.x)*180/Math.PI:0;
 if(chosen.some(e=>e.type==='room')&&Math.abs(angle/90-Math.round(angle/90))>1e-8)throw new Error('Los espacios rectangulares solo admiten giros de 90° y espejos que mantengan sus lados horizontales o verticales.');
 const factor=t.kind==='scale'?t.factor:1,mirror=t.kind==='mirror';
 const idMap=new Map(chosen.map(e=>[e.id,mirror?uid():e.id]));
 const changed=chosen.map((e):Entity=>{
  const id=idMap.get(e.id)!;
  if(e.type==='polygonRoom'||e.type==='polygonSlab')return {...mapRegion(e,p=>transformPoint(p,t)),id};
  if(isPrimitive(e))return {...mapPrimitive(e,p=>transformPoint(p,t),factor,mirror),id};
  if(e.type==='block')return {...e,id,at:transformPoint(e.at,t),angle:degrees(t.kind==='rotate'?e.angle+t.angle:mirror?angle-e.angle:e.angle),scale:e.scale*factor,...(e.scaleY?{scaleY:e.scaleY*factor}:{}),mirror:mirror?!e.mirror:e.mirror};
  if('wallId'in e)return {...e,id,wallId:idMap.get(e.wallId)!,width:e.width*factor,flip:mirror?!e.flip:e.flip};
  if('a'in e){const moved={...e,id,a:transformPoint(e.a,t),b:transformPoint(e.b,t)};
   if(moved.type==='wall')return {...moved,thickness:moved.styleId?moved.thickness:moved.thickness*factor,styleFlipped:mirror?!moved.styleFlipped:moved.styleFlipped};
   if(moved.type==='dimension')return {...moved,offset:moved.offset*factor*(mirror?-1:1)};
   return moved;
  }
  throw new Error('Tipo de objeto no compatible.');
 });
 return validated({...p,entities:mirror?[...p.entities,...changed]:p.entities.map(e=>chosenIds.has(e.id)?changed.find(c=>c.id===e.id)!:e)},changed.map(e=>e.id));
}
export function offsetEntity(p:Project,id:string,amount:number,side:Point){
 const e=p.entities.find(e=>e.id===id);if(!e||!isBoundary(e))throw new Error('DESFASE admite líneas, muros rectos y círculos.');editable(p,e);
 if(!Number.isFinite(amount)||amount<.001||amount>10000)throw new Error('La distancia debe estar entre 0.001 y 10000 m.');
 let copy:Entity;
 if(e.type==='circle'){
  const d=distance(side,e.center)-e.radius;if(Math.abs(d)<EPS)throw new Error('Indica el interior o exterior del círculo.');
  const radius=e.radius+(d<0?-amount:amount);if(radius<.001)throw new Error('El desfase interior elimina el radio del círculo.');copy={...e,id:uid(),radius};
 }else{
  const d=sub(e.b,e.a),length=distance(e.a,e.b),sign=cross(d,sub(side,e.a));if(Math.abs(sign)/length<.0001)throw new Error('Marca un punto a un lado del elemento.');
  const shift={x:-d.y/length*amount*Math.sign(sign),y:d.x/length*amount*Math.sign(sign)};
  copy={...e,id:uid(),a:{x:e.a.x+shift.x,y:e.a.y+shift.y},b:{x:e.b.x+shift.x,y:e.b.y+shift.y}};
 }
 // A parallel wall is a new wall; it deliberately has no inherited openings.
 return validated({...p,entities:[...p.entities,copy]},[copy.id]);
}
function boundaries(p:Project,target:Segment,ids:string[]){return p.entities.filter((e):e is Boundary=>e.id!==target.id&&e.levelId===target.levelId&&isBoundary(e)&&p.layers.some(l=>l.id===e.layerId&&l.visible)&&(!ids.length||ids.includes(e.id)));}
function replaceSegments(p:Project,target:Segment,ranges:[number,number][]){
 const pieces=ranges.map(([a,b],i)=>({...target,id:i===0?target.id:uid(),a:lerp(target.a,target.b,a),b:lerp(target.a,target.b,b)}));
 const length=distance(target.a,target.b),children=p.entities.filter((e):e is Opening=>'wallId'in e&&e.wallId===target.id);
 const remapped=new Map<string,Opening>();
 for(const o of children){
  editable(p,o);const half=o.width/(2*length),index=ranges.findIndex(([a,b])=>o.t-half>=a-EPS&&o.t+half<=b+EPS);
  if(index<0)throw new Error('El recorte elimina o atraviesa una puerta o ventana. Muévela o elimínala antes de recortar.');
  const [a,b]=ranges[index];remapped.set(o.id,{...o,wallId:pieces[index].id,t:(o.t-a)/(b-a)});
 }
 const entities=p.entities.flatMap(e=>e.id===target.id?pieces:[remapped.get(e.id)||e]);
 return validated({...p,entities},pieces.map(e=>e.id));
}
export function editSegment(p:Project,id:string,pick:Point,mode:'trim'|'extend',boundaryIds:string[]=[]){
 const e=p.entities.find(e=>e.id===id);if(!e||!['line','wall'].includes(e.type))throw new Error('Recortar y extender admiten líneas y muros rectos.');
 const target=e as Segment;editable(p,target);
 const length=distance(target.a,target.b),epsilon=1e-7/length;
 const hits=boundaries(p,target,boundaryIds).flatMap(b=>intersections(target.a,target.b,b)).filter(Number.isFinite).sort((a,b)=>a-b);
 const ts=hits.filter((t,i)=>i===0||Math.abs(t-hits[i-1])>epsilon),at=projectPoint(pick,target.a,target.b).t;
 if(mode==='extend'){
  const start=at<.5,candidates=ts.filter(t=>start?t<-epsilon:t>1+epsilon);
  if(!candidates.length)throw new Error('No hay un límite en esa dirección. Selecciona límites o usa los elementos visibles.');
  const t=start?Math.max(...candidates):Math.min(...candidates);return replaceSegments(p,target,[[start?t:0,start?1:t]]);
 }
 const cuts=ts.filter(t=>t>epsilon&&t<1-epsilon);if(!cuts.length)throw new Error('No hay intersecciones interiores para recortar.');
 if(cuts.some(t=>Math.abs(t-at)*length<.005))throw new Error('Haz clic dentro del tramo que deseas quitar, separado de la intersección.');
 const lo=[0,...cuts].filter(t=>t<at).pop()??0,hi=[...cuts,1].find(t=>t>at)??1;
 const ranges:[number,number][]=[];if(lo*length>=.001)ranges.push([0,lo]);if((1-hi)*length>=.001)ranges.push([hi,1]);
 return replaceSegments(p,target,ranges);
}

export function cadSnap(p:Point,entities:Entity[],threshold:number,grid:boolean,anchor?:Point,ortho=false){
 const original=snapPoint(p,entities,threshold,grid,anchor,ortho);
 if(original.kind==='Referencia')return original;
 const nearby=entities.filter(isBoundary).filter(e=>e.type==='circle'?Math.abs(distance(p,e.center)-e.radius)<threshold:projectPoint(p,e.a,e.b).distance<threshold);
 let best:Point|undefined,kind='',d=threshold;
 const consider=(q:Point,label:string)=>{const next=distance(p,q);if(next<d&&(!anchor||!ortho||Math.abs(q.x-anchor.x)<EPS||Math.abs(q.y-anchor.y)<EPS)){best=q;d=next;kind=label;}};
 for(let i=0;i<nearby.length;i++){
  const a=nearby[i];if(a.type==='circle')continue;
  if(anchor){const foot=projectPoint(anchor,a.a,a.b);if(foot.t>EPS&&foot.t<1-EPS)consider(foot.point,'Perpendicular');}
  for(let j=0;j<nearby.length;j++){
   const b=nearby[j];if(a.id===b.id||b.type!=='circle'&&j<i)continue;
   for(const t of intersections(a.a,a.b,b))if(t>=-EPS&&t<=1+EPS)consider(lerp(a.a,a.b,t),'Intersección');
  }
 }
 return best?{point:best,kind:'Referencia · '+kind}:original;
}
