import type {Project,Wall,Point} from './model';
import {wallSkins,type WallSkin} from './wallStyles';
import {wallFootprints,partitionPolygons,insidePolygon} from './wallJoin';
import {distance,wallPieces,lerp} from './geometry';
import {signedArea} from './shapeMath';
export type MaterialRegion={key:string;material:string;color:string;pattern:WallSkin['pattern'];loops:Point[][];area:number};
export const hasCompoundWalls=(p:Project)=>p.entities.some(e=>e.type==='wall'&&e.styleId);
export function wallMaterialPlan(p:Project,walls:Wall[],join=p.joinWalls):MaterialRegion[]{
 if(!walls.length)return [];
 const ordered=[...walls].sort((a,b)=>a.id.localeCompare(b.id,'en')),outer=wallFootprints(ordered,join),meta=new Map<string,Omit<MaterialRegion,'loops'|'area'>>();
 const extension=Math.max(...walls.map(w=>w.thickness))*2;
 const bands:{polygon:Point[];key:string}[]=[],extended:typeof bands=[];
 for(const wall of ordered){const len=distance(wall.a,wall.b),ux=(wall.b.x-wall.a.x)/len,uy=(wall.b.y-wall.a.y)/len,nx=-uy,ny=ux;let edge=wall.thickness/2;
  for(const skin of wallSkins(p,wall)){const low=edge-skin.thickness,key=JSON.stringify([skin.material,skin.color,skin.pattern]);meta.set(key,{key,material:skin.material,color:skin.color,pattern:skin.pattern});
   const polygon=(extension:number)=>[[-extension,low],[len+extension,low],[len+extension,edge],[-extension,edge]].map(([x,y])=>({x:wall.a.x+ux*x+nx*y,y:wall.a.y+uy*x+ny*y}));
   bands.push({polygon:polygon(0),key});extended.push({polygon:polygon(extension),key});edge=low;
  }
 }
 const candidates=[...bands,...extended],fallback=bands[0].key;
 const regions=partitionPolygons([...outer,...candidates.map(b=>b.polygon)],q=>{
  if(!outer.some(r=>insidePolygon(q,r)))return undefined;
  return candidates.find(b=>insidePolygon(q,b.polygon))?.key||fallback;
 });
 return [...regions].map(([key,r])=>({...meta.get(key)!,loops:r.loops,area:r.area})).filter(r=>r.area>1e-10);
}
export function wallMaterialSlabs(p:Project,walls:Wall[],join=p.joinWalls){
 const pieces=walls.flatMap(w=>wallPieces(w,p.entities).map(piece=>({wall:w,...piece}))),heights=[...new Set(pieces.flatMap(p=>[p.bottom,p.top]))].sort((a,b)=>a-b);
 const slabs:{bottom:number;top:number;regions:MaterialRegion[]}[]=[];
 for(let i=0;i<heights.length-1;i++){const bottom=heights[i],top=heights[i+1],z=(bottom+top)/2;
  const active=pieces.filter(p=>p.bottom<z&&p.top>z).map((p,i)=>{const len=distance(p.wall.a,p.wall.b);return {...p.wall,id:p.wall.id+'-piece-'+i,a:lerp(p.wall.a,p.wall.b,p.start/len),b:lerp(p.wall.a,p.wall.b,p.end/len)};});
  if(active.length)slabs.push({bottom,top,regions:wallMaterialPlan(p,active,join)});
 }
 return slabs;
}
export function loopRegions(loops:Point[][]){
 const outer=loops.filter(r=>signedArea(r)<0).map(points=>({points,holes:[] as Point[][]}));
 for(const hole of loops.filter(r=>signedArea(r)>0)){const parent=outer.filter(o=>insidePolygon(hole[0],o.points)).sort((a,b)=>Math.abs(signedArea(a.points))-Math.abs(signedArea(b.points)))[0];if(parent)parent.holes.push(hole);}
 return outer;
}
export function materialTakeoff(p:Project){
 const map=new Map<string,number>();
 for(const level of p.levels){const walls=p.entities.filter((e):e is Wall=>e.type==='wall'&&e.levelId===level.id);for(const slab of wallMaterialSlabs(p,walls,true))for(const r of slab.regions)map.set(r.material,(map.get(r.material)||0)+r.area*(slab.top-slab.bottom));}
 return [...map].sort(([a],[b])=>a.localeCompare(b,'es')).map(([material,volume])=>({material,volume}));
}

// Plan convention: full-width symbolic opening gaps, independently of sill height.
export function wallMaterialOpeningPlan(p:Project,walls:Wall[]){
 const virtual={...p,entities:p.entities.map(e=>{if(e.type!=='door'&&e.type!=='window')return e;const host=walls.find(w=>w.id===e.wallId);return host?{...e,sill:0,height:host.height}:e;})};
 return wallMaterialSlabs(virtual,walls)[0]?.regions||[];
}
