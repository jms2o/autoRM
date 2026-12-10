import type {Point} from './model';
import {signedArea} from './shapeMath';
import {unionPolygons} from './wallJoin';
import {loopRegions} from './wallMaterials';
import {regionTriangles} from './polygons';

export type DepthPoint=Point&{d:number};
export type ProjectionSolid={id:string;parts:DepthPoint[][][];caps:Point[][]};
export type ViewEdge=[Point,Point];
const EPS=1e-7,AREA=1e-10;
type Plane={x:number;y:number;d:number;a:number;b:number};
const depth=(f:Plane,p:Point)=>f.d+f.a*(p.x-f.x)+f.b*(p.y-f.y);
const box=(p:Point[])=>({x0:Math.min(...p.map(p=>p.x)),x1:Math.max(...p.map(p=>p.x)),y0:Math.min(...p.map(p=>p.y)),y1:Math.max(...p.map(p=>p.y))});
type Box=ReturnType<typeof box>;
const overlap=(a:Box,b:Box)=>a.x0<=b.x1+EPS&&a.x1>=b.x0-EPS&&a.y0<=b.y1+EPS&&a.y1>=b.y0-EPS;
const pointKey=(p:Point)=>`${Math.round(p.x/EPS)},${Math.round(p.y/EPS)}`;
const ccw=(p:Point[])=>signedArea(p)>0?p:[...p].reverse();
const cross=(a:Point,b:Point,p:Point)=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);
function half(poly:Point[],f:(p:Point)=>number){
 const out:Point[]=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=f(a),db=f(b),inside=da>=0;if(inside)out.push(a);if(inside!==(db>=0)){const t=da/(da-db);out.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});}}
 return out.filter((p,i)=>!i||Math.hypot(p.x-out[i-1].x,p.y-out[i-1].y)>1e-9);
}
function subtract(subject:Point[],clip:Point[]){
 if(!overlap(box(subject),box(clip)))return [subject];
 let intersection=subject;for(let i=0;i<clip.length&&intersection.length>=3;i++){const a=clip[i],b=clip[(i+1)%clip.length];intersection=half(intersection,p=>cross(a,b,p));}if(intersection.length<3||Math.abs(signedArea(intersection))<=AREA)return [subject];
 const result:Point[][]=[];let remaining=subject;
 for(let i=0;i<clip.length&&remaining.length>=3;i++){const a=clip[i],b=clip[(i+1)%clip.length],outside=half(remaining,p=>-cross(a,b,p));if(outside.length>=3&&Math.abs(signedArea(outside))>AREA)result.push(outside);remaining=half(remaining,p=>cross(a,b,p));}
 return result;
}
function clipped(poly:DepthPoint[],key:'x'|'d',value:number,greater:boolean){
 const out:DepthPoint[]=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=(a[key]-value)*(greater?1:-1),db=(b[key]-value)*(greater?1:-1);if(da>=0)out.push(a);if((da>=0)!==(db>=0)){const t=da/(da-db);out.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,d:a.d+(b.d-a.d)*t});}}return out;
}
function plane(t:DepthPoint[]):Plane|undefined{
 const [p,q,r]=t,dx=q.x-p.x,dy=q.y-p.y,ex=r.x-p.x,ey=r.y-p.y,den=dx*ey-dy*ex;if(Math.abs(den)<1e-11)return;
 return {x:p.x,y:p.y,d:p.d,a:((q.d-p.d)*ey-(r.d-p.d)*dy)/den,b:(dx*(r.d-p.d)-ex*(q.d-p.d))/den};
}
type Face={owner:string;plane:Plane;poly:Point[];box:Box;cut:boolean;min:number;max:number};
type Group={owner:string;plane:Plane;positive:Point[][];negative:Point[][];cut:boolean};
class Complexity extends Error{}
/** Exact vector clipping for the existing planar solids, within explicit numeric/work limits. */
export function resolveOcclusion(solids:ProjectionSolid[],width:number,limitDepth:number,section:boolean){
 let work=0,fragments=0;
 const tick=(n=1)=>{work+=n;if(work>800000)throw new Complexity('Límite de intersecciones de la vista (800000). Reduce niveles, profundidad o detalle.');};
 try{
  const groups=new Map<string,Group>();let triangles=0;
  const add=(owner:string,f:Plane,poly:Point[],cut:boolean,positive:boolean)=>{
   if(poly.length<3||Math.abs(signedArea(poly))<=AREA)return;
   // Plane coefficients quantized only for coplanar grouping; depths retain full precision.
   const key=JSON.stringify([owner,cut,...[f.a,f.b,f.d-f.a*f.x-f.b*f.y].map(n=>Math.round(n*1e7))]);let g=groups.get(key);if(!g){g={owner,plane:f,positive:[],negative:[],cut};groups.set(key,g);}(positive?g.positive:g.negative).push(ccw(poly));
  };
  for(const solid of solids){for(const part of solid.parts)for(const t of part){if(++triangles>20000)throw new Complexity('Límite de caras de entrada (20000). Simplifica el modelo o filtra niveles.');const f=plane(t);if(!f)continue;const poly=clipped(clipped(clipped(clipped(t,'d',0,true),'d',limitDepth,false),'x',0,true),'x',width,false);add(solid.id,f,poly,false,signedArea(t)>0);}
   for(const cap of solid.caps)add(solid.id,{x:0,y:0,d:0,a:0,b:0},cap,section,true);
  }
  const merge=(polys:Point[][])=>{tick(polys.length**2);const u=unionPolygons(polys);if(u.loops.reduce((n,l)=>n+l.length,0)!==u.edges.length)throw new Complexity('Contornos numéricamente ambiguos. Ajusta la línea o separa superficies casi coincidentes.');return u;};
  const faces:Face[]=[],edges:{owner:string;plane:Plane;a:Point;b:Point;box:Box}[]=[];
  for(const g of groups.values()){
   const external:Point[][]=[];
   // Cancel opposite coplanar faces between adjacent prisms before extracting edges.
   for(const [polys,opposite] of [[g.positive,g.negative],[g.negative,g.positive]])for(const p of polys){let pieces=[p];for(const q of opposite){if(!overlap(box(p),box(q)))continue;tick(pieces.length);pieces=pieces.flatMap(r=>subtract(r,q));if(!pieces.length)break;}external.push(...pieces);}
   if(!external.length)continue;const united=merge(external);
   for(const [a,b] of united.edges)if(Math.hypot(a.x-b.x,a.y-b.y)>EPS)edges.push({owner:g.owner,plane:g.plane,a,b,box:box([a,b])});
   for(const region of loopRegions(united.loops)){
    const points=ccw(region.points),convex=!region.holes.length&&points.every((p,i)=>cross(p,points[(i+1)%points.length],points[(i+2)%points.length])>=-1e-10);
    for(const poly of convex?[points]:regionTriangles(region)){const ds=poly.map(p=>depth(g.plane,p));faces.push({owner:g.owner,plane:g.plane,poly:ccw(poly),box:box(poly),cut:g.cut,min:Math.min(...ds),max:Math.max(...ds)});}
   }
  }
  if(faces.length>3000||edges.length>12000)throw new Complexity('Límite de detalle visible (3000 caras / 12000 aristas). Reduce niveles o detalle.');
  // Spatial index avoids comparisons against distant parts of the drawing.
  const all=faces.flatMap(f=>f.poly),bounds=all.length?box(all):{x0:0,x1:width,y0:0,y1:1},gridSize=Math.min(48,Math.max(1,Math.ceil(Math.sqrt(faces.length)))),dx=Math.max(.01,(bounds.x1-bounds.x0)/gridSize),dy=Math.max(.01,(bounds.y1-bounds.y0)/gridSize),grid=new Map<string,number[]>();
  const cells=(b:Box)=>{const out:string[]=[];for(let x=Math.max(0,Math.floor((b.x0-bounds.x0)/dx));x<=Math.min(gridSize,Math.floor((b.x1-bounds.x0)/dx));x++)for(let y=Math.max(0,Math.floor((b.y0-bounds.y0)/dy));y<=Math.min(gridSize,Math.floor((b.y1-bounds.y0)/dy));y++)out.push(x+','+y);return out;};
  faces.forEach((f,i)=>cells(f.box).forEach(key=>grid.set(key,[...(grid.get(key)||[]),i])));
  const near=(b:Box)=>[...new Set(cells(b).flatMap(key=>grid.get(key)||[]))].map(i=>faces[i]).filter(f=>overlap(b,f.box)).sort((a,b)=>a.min-b.min||a.owner.localeCompare(b.owner,'en'));
  const projected=new Map<string,Point[][]>(),cuts=new Map<string,Point[][]>(),visibleEdges=new Map<string,ViewEdge[]>(),hiddenEdges=new Map<string,ViewEdge[]>();
  const append=<T>(map:Map<string,T[]>,id:string,items:T[])=>map.set(id,[...(map.get(id)||[]),...items]);
  for(const f of faces){let pieces=[f.poly];for(const other of near(f.box)){tick();if(other===f||other.min>f.max+EPS)continue;
    const delta=(p:Point)=>depth(f.plane,p)-depth(other.plane,p),values=other.poly.map(delta),tied=values.every(v=>Math.abs(v)<=EPS);
    if(tied&&(other.owner>=f.owner||other.owner===f.owner))continue;
    const clip=tied?other.poly:half(other.poly,p=>delta(p));if(clip.length<3||Math.abs(signedArea(clip))<=AREA)continue;
    tick(pieces.length);const before=pieces;pieces=pieces.flatMap(p=>subtract(p,clip));fragments+=pieces.filter(p=>!before.includes(p)).length;if(fragments>100000)throw new Complexity('Límite de fragmentación (100000). Reduce el detalle de esta vista.');if(!pieces.length)break;
   }append(projected,f.owner,pieces);if(f.cut)append(cuts,f.owner,pieces);
  }
  const at=(a:Point,b:Point,t:number)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
  for(const e of edges){let intervals:[number,number][]=[];
   for(const f of near(e.box)){tick();let lo=0,hi=1;
    const constrain=(v0:number,v1:number)=>{if(v0<0&&v1<0){hi=-1;return;}if(v0>=0&&v1>=0)return;const t=v0/(v0-v1);if(v0<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);};
    for(let i=0;i<f.poly.length&&lo<hi;i++){const a=f.poly[i],b=f.poly[(i+1)%f.poly.length];constrain(cross(a,b,e.a)+1e-10,cross(a,b,e.b)+1e-10);}
    if(lo>=hi)continue;const d0=depth(e.plane,e.a)-depth(f.plane,e.a),d1=depth(e.plane,e.b)-depth(f.plane,e.b),tied=Math.abs(d0)<=EPS&&Math.abs(d1)<=EPS;
    if(tied){if(f.owner>=e.owner)continue;}else constrain(d0-EPS,d1-EPS);
    if(lo<hi)intervals.push([Math.max(0,lo),Math.min(1,hi)]);
   }
   intervals.sort((a,b)=>a[0]-b[0]);const merged:[number,number][]=[];for(const interval of intervals){const previous=merged.at(-1);if(previous&&interval[0]<=previous[1]+1e-8)previous[1]=Math.max(previous[1],interval[1]);else merged.push([...interval]);}
   let end=0;for(const [a,b] of merged){if(a-end>1e-8)append(visibleEdges,e.owner,[[at(e.a,e.b,end),at(e.a,e.b,a)]]);if(b-a>1e-8)append(hiddenEdges,e.owner,[[at(e.a,e.b,a),at(e.a,e.b,b)]]);end=b;}if(1-end>1e-8)append(visibleEdges,e.owner,[[at(e.a,e.b,end),e.b]]);
  }
  const unique=(edges:ViewEdge[])=>[...new Map(edges.map(e=>{const a=pointKey(e[0]),b=pointKey(e[1]);return [a<b?a+'>'+b:b+'>'+a,e];})).values()];
  for(const [id,polys] of projected)projected.set(id,polys.length?merge(polys).loops:[]);for(const [id,polys] of cuts)cuts.set(id,polys.length?merge(polys).loops:[]);
  for(const [id,edges] of visibleEdges)visibleEdges.set(id,unique(edges));for(const [id,edges] of hiddenEdges)hiddenEdges.set(id,unique(edges));
  return {projected,cuts,visibleEdges,hiddenEdges,warning:undefined as string|undefined,stats:{faces:faces.length,edges:edges.length,work}};
 }catch(error){if(!(error instanceof Complexity))throw error;return {projected:new Map<string,Point[][]>(),cuts:new Map<string,Point[][]>(),visibleEdges:new Map<string,ViewEdge[]>(),hiddenEdges:new Map<string,ViewEdge[]>(),warning:'Vista no resuelta: '+error.message,stats:{faces:0,edges:0,work}};}
}
