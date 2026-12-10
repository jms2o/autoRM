import type {Vertex3 as V} from './componentGeometry';
export type Box3={min:V;max:V};
export const sub=(a:V,b:V):V=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z});
export const add=(a:V,b:V):V=>({x:a.x+b.x,y:a.y+b.y,z:a.z+b.z});
export const mul=(a:V,n:number):V=>({x:a.x*n,y:a.y*n,z:a.z*n});
export const dot=(a:V,b:V)=>a.x*b.x+a.y*b.y+a.z*b.z;
export const cross=(a:V,b:V):V=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x});
export const length=(a:V)=>Math.hypot(a.x,a.y,a.z);
export const midpoint=(a:V,b:V)=>mul(add(a,b),.5);
export function bounds3(vertices:V[]):Box3{return {min:{x:Math.min(...vertices.map(p=>p.x)),y:Math.min(...vertices.map(p=>p.y)),z:Math.min(...vertices.map(p=>p.z))},max:{x:Math.max(...vertices.map(p=>p.x)),y:Math.max(...vertices.map(p=>p.y)),z:Math.max(...vertices.map(p=>p.z))}};}
export function boxGap(a:Box3,b:Box3){return Math.hypot(...(['x','y','z'] as const).map(k=>Math.max(0,a.min[k]-b.max[k],b.min[k]-a.max[k])));}
export function mergeBoxes(boxes:Box3[]){return bounds3(boxes.flatMap(b=>[b.min,b.max]));}
const key=(p:V)=>[p.x,p.y,p.z].map(n=>Math.round(n*1e8)).join(',');
function uniqueDirections(input:V[]){const out:V[]=[];for(const v of input){const n=length(v);if(n<1e-10)continue;const u=mul(v,1/n);if(!out.some(q=>length(cross(u,q))<1e-9))out.push(u);}return out;}
export type ConvexBody={triangles:V[][];vertices:V[];edges:[V,V][];directions:V[];normals:V[];box:Box3};
export function convexBody(triangles:V[][]):ConvexBody{
 const vertices=[...new Map(triangles.flat().map(p=>[key(p),p])).values()],edges=new Map<string,{a:V;b:V;normals:V[]}>(),normals:V[]=[];
 for(const t of triangles){const n=cross(sub(t[1],t[0]),sub(t[2],t[0]));if(length(n)<1e-12)continue;normals.push(n);for(let i=0;i<3;i++){const a=t[i],b=t[(i+1)%3],ka=key(a),kb=key(b),id=ka<kb?ka+'>'+kb:kb+'>'+ka;const e=edges.get(id);if(e)e.normals.push(n);else edges.set(id,{a,b,normals:[n]});}}
 const boundary=[...edges.values()].filter(e=>e.normals.length<2||e.normals.some(n=>length(cross(mul(n,1/length(n)),mul(e.normals[0],1/length(e.normals[0]))))>1e-8)).map(e=>[e.a,e.b] as [V,V]);
 if(vertices.length<4||!normals.length||!boundary.length||vertices.some(p=>!Number.isFinite(p.x+p.y+p.z)))throw Error('Sólido degenerado o no finito.');
 return {triangles,vertices,edges:boundary,directions:uniqueDirections(boundary.map(([a,b])=>sub(b,a))),normals:uniqueDirections(normals),box:bounds3(vertices)};
}
function closestTriangle(p:V,[a,b,c]:V[]):V{
 const ab=sub(b,a),ac=sub(c,a),ap=sub(p,a),d1=dot(ab,ap),d2=dot(ac,ap);if(d1<=0&&d2<=0)return a;
 const bp=sub(p,b),d3=dot(ab,bp),d4=dot(ac,bp);if(d3>=0&&d4<=d3)return b;
 const vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0)return add(a,mul(ab,d1/(d1-d3)));
 const cp=sub(p,c),d5=dot(ab,cp),d6=dot(ac,cp);if(d6>=0&&d5<=d6)return c;
 const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0)return add(a,mul(ac,d2/(d2-d6)));
 const va=d3*d6-d5*d4;if(va<=0&&d4-d3>=0&&d5-d6>=0)return add(b,mul(sub(c,b),(d4-d3)/(d4-d3+d5-d6)));
 const denominator=va+vb+vc;if(Math.abs(denominator)<1e-24)return a;return add(a,add(mul(ab,vb/denominator),mul(ac,vc/denominator)));
}
const clamp=(n:number)=>Math.min(1,Math.max(0,n));
function closestSegments(a:V,b:V,c:V,d:V):[V,V]{
 const u=sub(b,a),v=sub(d,c),w=sub(a,c),aa=dot(u,u),bb=dot(u,v),cc=dot(v,v),dd=dot(u,w),ee=dot(v,w);let s=0,t=0;
 if(aa<=1e-24&&cc<=1e-24)return [a,c];if(aa<=1e-24)t=clamp(ee/cc);else if(cc<=1e-24)s=clamp(-dd/aa);else{const den=aa*cc-bb*bb;s=Math.abs(den)>1e-24?clamp((bb*ee-cc*dd)/den):0;t=(bb*s+ee)/cc;if(t<0){t=0;s=clamp(-dd/aa);}else if(t>1){t=1;s=clamp((bb-dd)/aa);}}
 return [add(a,mul(u,s)),add(c,mul(v,t))];
}
/** SAT penetration (per convex piece) and Euclidean feature distance, in metres. */
export function solidContact(a:ConvexBody,b:ConvexBody,needDistance=true){
 const axes=uniqueDirections([...a.normals,...b.normals,...a.directions.flatMap(u=>b.directions.map(v=>cross(u,v)))]),origin=a.vertices[0];let separated=false,penetration=Infinity;
 for(const axis of axes){const pa=a.vertices.map(p=>dot(sub(p,origin),axis)),pb=b.vertices.map(p=>dot(sub(p,origin),axis)),amin=Math.min(...pa),amax=Math.max(...pa),bmin=Math.min(...pb),bmax=Math.max(...pb);if(amax<bmin-1e-9||bmax<amin-1e-9)separated=true;else penetration=Math.min(penetration,Math.max(0,Math.min(amax-bmin,bmax-amin)));}
 if(!separated){const p:V={x:(Math.max(a.box.min.x,b.box.min.x)+Math.min(a.box.max.x,b.box.max.x))/2,y:(Math.max(a.box.min.y,b.box.min.y)+Math.min(a.box.max.y,b.box.max.y))/2,z:(Math.max(a.box.min.z,b.box.min.z)+Math.min(a.box.max.z,b.box.max.z))/2};return {distance:0,penetration:Number.isFinite(penetration)?penetration:0,point:p};}
 if(!needDistance)return {distance:Infinity,penetration:0,point:midpoint(a.vertices[0],b.vertices[0])};
 let distance=Infinity,point=midpoint(a.vertices[0],b.vertices[0]);const consider=(p:V,q:V)=>{const d=length(sub(p,q));if(d<distance){distance=d;point=midpoint(p,q);}};
 for(const p of a.vertices)for(const t of b.triangles)consider(p,closestTriangle(p,t));for(const p of b.vertices)for(const t of a.triangles)consider(p,closestTriangle(p,t));for(const [p,q] of a.edges)for(const [r,s] of b.edges){const [x,y]=closestSegments(p,q,r,s);consider(x,y);}
 return {distance,penetration:0,point};
}
