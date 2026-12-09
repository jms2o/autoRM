import type {Entity,Point} from './model';
import {intersects,signedArea,validPolygon} from './shapeMath';
import {triangulateRings} from './triangulateRings';
export type PolygonEntity=Extract<Entity,{type:'polygonRoom'|'polygonSlab'}>;
export type Region={points:Point[];holes?:Point[][]};
export function insideRing(p:Point,ring:Point[]){
 let inside=false;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const a=ring[i],b=ring[j];
  if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
 }
 return inside;
}
function touch(a:Point[],b:Point[]){return a.some((p,i)=>b.some((q,j)=>intersects(p,a[(i+1)%a.length],q,b[(j+1)%b.length])));}
export function regionError(region:Region):string|undefined{
 const {points,holes=[]}=region,rings=[points,...holes];
 if(rings.some(r=>!validPolygon(r)))return 'Contorno inválido: evita cruces, contactos, vértices repetidos y áreas menores de 0.0001 m².';
 for(let i=0;i<holes.length;i++){
  const h=holes[i];
  if(touch(points,h)||!insideRing(h[0],points))return 'Cada hueco debe quedar estrictamente dentro del contorno exterior, sin tocarlo.';
  for(let j=0;j<i;j++)if(touch(h,holes[j])||insideRing(h[0],holes[j])||insideRing(holes[j][0],h))return 'Los huecos no pueden tocarse, solaparse ni contenerse entre sí.';
 }
 if(regionArea(region)<.0001)return 'El área neta debe ser al menos 0.0001 m².';
}
export function regionArea({points,holes=[]}:Region){return Math.abs(signedArea(points))-holes.reduce((n,h)=>n+Math.abs(signedArea(h)),0);}
export function regionRings(region:Region){return [region.points,...(region.holes||[])];}
export function regionTriangles(region:Region):Point[][]{return triangulateRings(region.points,region.holes||[]);}
export function regionPath(region:Region){return regionRings(region).map(r=>'M '+r.map(p=>`${p.x} ${p.y}`).join(' L ')+' Z').join(' ');}
export function regionLabelPoint(region:Region):Point{
 const triangle=regionTriangles(region).reduce((best,t)=>!best||Math.abs(signedArea(t))>Math.abs(signedArea(best))?t:best,undefined as Point[]|undefined);
 return triangle?{x:triangle.reduce((n,p)=>n+p.x,0)/3,y:triangle.reduce((n,p)=>n+p.y,0)/3}:region.points[0];
}
export function mapRegion<T extends Region>(e:T,map:(p:Point)=>Point):T{return {...e,points:e.points.map(map),holes:e.holes?.map(h=>h.map(map))};}
// Exterior CCW, holes CW: outward side normals point into voids on hole walls.
export function regionSolid(region:Region,bottom:number,thickness:number){
 const out:{x:number;y:number;z:number}[][]=[],top=bottom+thickness;
 const vertex=(p:Point,z:number)=>({...p,z});
 for(const triangle of regionTriangles(region)){
  const t=signedArea(triangle)>0?triangle:[...triangle].reverse();
  out.push(t.map(p=>vertex(p,top)),[...t].reverse().map(p=>vertex(p,bottom)));
 }
 regionRings(region).forEach((r,i)=>{
  const ring=(signedArea(r)>0)===(i===0)?r:[...r].reverse();
  ring.forEach((p,j)=>{const q=ring[(j+1)%ring.length],a=vertex(p,bottom),b=vertex(q,bottom),c=vertex(q,top),d=vertex(p,top);out.push([a,b,c],[a,c,d]);});
 });
 return out;
}
