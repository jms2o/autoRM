import type {Entity,Point,Wall} from './model';
import {distance,lerp,wallPieces,wallPolygon} from './geometry';
import {signedArea} from './shapeMath';
type Edge=[Point,Point];
const sub=(a:Point,b:Point)=>({x:a.x-b.x,y:a.y-b.y}),cross=(a:Point,b:Point)=>a.x*b.y-a.y*b.x;
const key=(p:Point)=>`${Math.round(p.x*1e7)},${Math.round(p.y*1e7)}`;
export function insidePolygon(p:Point,poly:Point[]){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;}return inside;}
const box=(ps:Point[])=>({x0:Math.min(...ps.map(p=>p.x)),x1:Math.max(...ps.map(p=>p.x)),y0:Math.min(...ps.map(p=>p.y)),y1:Math.max(...ps.map(p=>p.y))});
const overlaps=(a:ReturnType<typeof box>,b:ReturnType<typeof box>)=>a.x0<=b.x1+1e-7&&b.x0<=a.x1+1e-7&&a.y0<=b.y1+1e-7&&b.y0<=a.y1+1e-7;
/** Exposed edges of the union; outer loops are clockwise, holes counterclockwise. */
export function unionPolygons(input:Point[][]){
 const polys=input.filter(p=>p.length>=3&&Math.abs(signedArea(p))>1e-10).map(p=>signedArea(p)>0?[...p].reverse():p),boxes=polys.map(box),edges:Edge[]=[],seen=new Set<string>();
 for(let n=0;n<polys.length;n++){
  const poly=polys[n],near=polys.map((p,i)=>({p,i})).filter(q=>overlaps(boxes[n],boxes[q.i]));
  for(let k=0;k<poly.length;k++){
   const a=poly[k],b=poly[(k+1)%poly.length],d=sub(b,a),length=distance(a,b),len2=length*length;if(length<1e-8)continue;const ts=[0,1];
   for(const {p,i} of near){if(i===n)continue;for(let j=0;j<p.length;j++){
    const c=p[j],e=p[(j+1)%p.length],s=sub(e,c),q=sub(c,a),den=cross(d,s);
    if(Math.abs(den)>1e-10*length*distance(c,e)){const t=cross(q,s)/den,u=cross(q,d)/den;if(t>1e-9&&t<1-1e-9&&u>=-1e-9&&u<=1+1e-9)ts.push(t);}
    else if(Math.abs(cross(q,d))/length<1e-7)for(const pt of [c,e]){const t=((pt.x-a.x)*d.x+(pt.y-a.y)*d.y)/len2;if(t>1e-9&&t<1-1e-9)ts.push(t);}
   }}
   ts.sort((a,b)=>a-b);const unique=ts.filter((t,i)=>!i||Math.abs(t-ts[i-1])*length>1e-7);
   for(let j=0;j<unique.length-1;j++){
    const u=lerp(a,b,unique[j]),v=lerp(a,b,unique[j+1]),m=lerp(u,v,.5),eps=Math.min(1e-6,distance(u,v)*.01),normal={x:-d.y/length*eps,y:d.x/length*eps};
    const left=near.some(q=>insidePolygon({x:m.x+normal.x,y:m.y+normal.y},q.p)),right=near.some(q=>insidePolygon({x:m.x-normal.x,y:m.y-normal.y},q.p));
    if(left===right)continue;const edge:Edge=right?[u,v]:[v,u],id=key(edge[0])+'>'+key(edge[1]);if(!seen.has(id)){seen.add(id);edges.push(edge);}
   }
  }
 }
 const outgoing=new Map<string,number[]>();edges.forEach((e,i)=>outgoing.set(key(e[0]),[...(outgoing.get(key(e[0]))||[]),i]));
 const used=new Set<number>(),loops:Point[][]=[];
 for(let i=0;i<edges.length;i++){
  if(used.has(i))continue;let current=i;const loop:Point[]=[];let closed=false;
  for(let guard=0;guard<=edges.length;guard++){
   if(used.has(current))break;used.add(current);const e=edges[current];loop.push(e[0]);if(key(e[1])===key(loop[0])){closed=true;break;}
   const candidates=(outgoing.get(key(e[1]))||[]).filter(n=>!used.has(n));if(!candidates.length)break;
   const incoming=Math.atan2(e[1].y-e[0].y,e[1].x-e[0].x);candidates.sort((a,b)=>{const turn=(i:number)=>((incoming-Math.atan2(edges[i][1].y-edges[i][0].y,edges[i][1].x-edges[i][0].x))%(2*Math.PI)+2*Math.PI)%(2*Math.PI);return turn(a)-turn(b);});current=candidates[0];
  }
  if(closed&&loop.length>=3)loops.push(loop);
 }
 return {edges,loops,area:Math.abs(loops.reduce((sum,p)=>sum+signedArea(p),0))};
}
function hull(points:Point[]){const ps=[...new Map(points.map(p=>[key(p),p])).values()].sort((a,b)=>a.x-b.x||a.y-b.y);const turn=(a:Point,b:Point,c:Point)=>cross(sub(b,a),sub(c,b));const half=(ps:Point[])=>{const out:Point[]=[];for(const p of ps){while(out.length>1&&turn(out[out.length-2],out[out.length-1],p)<=1e-10)out.pop();out.push(p);}return out;};return [...half(ps).slice(0,-1),...half([...ps].reverse()).slice(0,-1)];}
export function wallFootprints(walls:Wall[],join=true):Point[][]{
 const polygons=walls.map(wallPolygon);if(!join)return polygons;
 const nodes=new Map<string,Wall[]>();for(const wall of walls)for(const point of [wall.a,wall.b]){const k=key(point);nodes.set(k,[...(nodes.get(k)||[]),wall]);}
 for(const list of nodes.values())for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
  const a=list[i],b=list[j],node=[a.a,a.b].find(p=>key(p)===key(b.a)||key(p)===key(b.b))!,da=sub(a.b,a.a),db=sub(b.b,b.a),la=distance(a.a,a.b),lb=distance(b.a,b.b),den=cross(da,db);if(Math.abs(den)<1e-8*la*lb)continue;
  const na={x:-da.y/la*a.thickness/2,y:da.x/la*a.thickness/2},nb={x:-db.y/lb*b.thickness/2,y:db.x/lb*b.thickness/2},points:Point[]=[];
  for(const sa of [-1,1])for(const sb of [-1,1]){const pa={x:node.x+na.x*sa,y:node.y+na.y*sa},pb={x:node.x+nb.x*sb,y:node.y+nb.y*sb},t=cross(sub(pb,pa),db)/den,p={x:pa.x+t*da.x,y:pa.y+t*da.y};points.push(pa,pb);if(distance(node,p)<=Math.max(a.thickness,b.thickness)*2)points.push(p);}
  const patch=hull(points);if(patch.length>2)polygons.push(patch);
 }
 return polygons;
}
export function wallSlabs(walls:Wall[],entities:Entity[]){
 const pieces=walls.flatMap(w=>wallPieces(w,entities).map(p=>({wall:w,...p}))),heights=[...new Set(pieces.flatMap(p=>[p.bottom,p.top]))].sort((a,b)=>a-b),slabs:{bottom:number;top:number;loops:Point[][]}[]=[];
 for(let i=0;i<heights.length-1;i++){
  const bottom=heights[i],top=heights[i+1],z=(bottom+top)/2;
  const active=pieces.filter(p=>p.bottom<z&&p.top>z).map((p,k)=>{const len=distance(p.wall.a,p.wall.b);return {...p.wall,id:p.wall.id+'-'+k,a:lerp(p.wall.a,p.wall.b,p.start/len),b:lerp(p.wall.a,p.wall.b,p.end/len)};});
  if(active.length)slabs.push({bottom,top,loops:unionPolygons(wallFootprints(active)).loops});
 }
 return slabs;
}

/** Partition a planar arrangement into non-overlapping labelled regions. */
export function partitionPolygons(input:Point[][],classify:(p:Point)=>string|undefined){
 const polys=input.filter(p=>p.length>=3&&Math.abs(signedArea(p))>1e-12),boxes=polys.map(box),groups=new Map<string,{edges:Edge[];seen:Set<string>}>();
 const add=(label:string|undefined,a:Point,b:Point)=>{if(label===undefined)return;let group=groups.get(label);if(!group){group={edges:[],seen:new Set()};groups.set(label,group);}const id=key(a)+'>'+key(b);if(!group.seen.has(id)){group.seen.add(id);group.edges.push([a,b]);}};
 for(let n=0;n<polys.length;n++)for(let k=0;k<polys[n].length;k++){
  const a=polys[n][k],b=polys[n][(k+1)%polys[n].length],d=sub(b,a),length=distance(a,b),len2=length*length;if(length<1e-8)continue;const ts=[0,1];
  for(let i=0;i<polys.length;i++){if(i===n||!overlaps(boxes[n],boxes[i]))continue;const p=polys[i];for(let j=0;j<p.length;j++){
   const c=p[j],e=p[(j+1)%p.length],s=sub(e,c),q=sub(c,a),den=cross(d,s);
   if(Math.abs(den)>1e-10*length*distance(c,e)){const t=cross(q,s)/den,u=cross(q,d)/den;if(t>1e-9&&t<1-1e-9&&u>=-1e-9&&u<=1+1e-9)ts.push(t);}
   else if(Math.abs(cross(q,d))/length<1e-7)for(const pt of [c,e]){const t=((pt.x-a.x)*d.x+(pt.y-a.y)*d.y)/len2;if(t>1e-9&&t<1-1e-9)ts.push(t);}
  }}
  ts.sort((a,b)=>a-b);const unique=ts.filter((t,i)=>!i||Math.abs(t-ts[i-1])*length>1e-7);
  for(let i=0;i<unique.length-1;i++){const u=lerp(a,b,unique[i]),v=lerp(a,b,unique[i+1]),m=lerp(u,v,.5),eps=Math.min(1e-6,distance(u,v)*.01),normal={x:-d.y/length*eps,y:d.x/length*eps},left=classify({x:m.x+normal.x,y:m.y+normal.y}),right=classify({x:m.x-normal.x,y:m.y-normal.y});if(left!==right){add(right,u,v);add(left,v,u);}}
 }
 return new Map([...groups].map(([label,g])=>[label,tracePartition(g.edges)]));
}
function tracePartition(edges:Edge[]){
 const outgoing=new Map<string,number[]>();edges.forEach((e,i)=>outgoing.set(key(e[0]),[...(outgoing.get(key(e[0]))||[]),i]));
 const used=new Set<number>(),loops:Point[][]=[];
 for(let i=0;i<edges.length;i++){
  if(used.has(i))continue;let current=i;const loop:Point[]=[];let closed=false;
  for(let guard=0;guard<=edges.length;guard++){
   if(used.has(current))break;used.add(current);const e=edges[current];loop.push(e[0]);if(key(e[1])===key(loop[0])){closed=true;break;}
   const candidates=(outgoing.get(key(e[1]))||[]).filter(n=>!used.has(n));if(!candidates.length)break;
   const incoming=Math.atan2(e[1].y-e[0].y,e[1].x-e[0].x);candidates.sort((a,b)=>{const turn=(i:number)=>((incoming-Math.atan2(edges[i][1].y-edges[i][0].y,edges[i][1].x-edges[i][0].x))%(2*Math.PI)+2*Math.PI)%(2*Math.PI);return turn(a)-turn(b);});current=candidates[0];
  }
  if(closed&&loop.length>=3)loops.push(loop);
 }
 return {edges,loops,area:Math.abs(loops.reduce((sum,p)=>sum+signedArea(p),0))};
}
