import {Earcut} from 'three/src/extras/Earcut.js';

/** @param {{x:number,y:number}[]} outer @param {{x:number,y:number}[][]} holes */
export function triangulateRings(outer,holes=[]){
 const points=[...outer,...holes.flat()],indices=[];
 let count=outer.length;
 for(const ring of holes){indices.push(count);count+=ring.length;}
 // Translate near the origin to retain precision on distant projects.
 const origin=outer[0],flat=points.flatMap(p=>[p.x-origin.x,p.y-origin.y]);
 const triangles=Earcut.triangulate(flat,indices,2),result=[];
 for(let i=0;i<triangles.length;i+=3)result.push(triangles.slice(i,i+3).map(j=>points[j]));
 return result;
}
