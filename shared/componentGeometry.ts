import type {Component} from './construction';
import type {Point} from './model';

// Local +Y is the ascent/run direction. Thickness is measured vertically.
export function componentPoint(c:Component,x:number,y:number):Point{
 const a=c.angle*Math.PI/180;
 return {x:c.x+x*Math.cos(a)-y*Math.sin(a),y:c.y+x*Math.sin(a)+y*Math.cos(a)};
}
export function componentPlanLines(c:Component):[Point,Point][]{
 const lines:[Point,Point][]=[];
 const line=(x:number,y:number,x2:number,y2:number)=>lines.push([componentPoint(c,x,y),componentPoint(c,x2,y2)]);
 const w=c.width/2,d=c.depth/2;
 if(c.kind==='stair')for(let i=1;i<(c.steps??16);i++)line(-w,-d+c.depth*i/(c.steps??16),w,-d+c.depth*i/(c.steps??16));
 if(c.kind==='roof'&&c.roofStyle==='gable')line(-w,0,w,0);
 if(c.kind==='stair'||c.kind==='ramp'||c.kind==='roof'){
  const end=c.kind==='roof'&&c.roofStyle==='gable'?0:d*.8,start=-d*.8,head=Math.min(c.width*.2,c.depth*.12);
  line(0,start,0,end);line(0,end,-head,end-head);line(0,end,head,end-head);
 }
 return lines;
}
// Each prism is a convex quadrilateral in the local (run,height) plane.
// Keeping roofs as two prisms avoids triangulating a concave section.
export function componentPrisms(c:Component):Point[][]{
 const d=c.depth/2,t=c.thickness??.15,h=c.height;
 const quad=(y:number,y2:number,b:number,b2:number,top:number,top2:number)=>[{x:y,y:b},{x:y2,y:b2},{x:y2,y:top2},{x:y,y:top}];
 if(c.kind==='stair')return Array.from({length:c.steps??16},(_,i)=>quad(-d+c.depth*i/(c.steps??16),-d+c.depth*(i+1)/(c.steps??16),0,0,h*(i+1)/(c.steps??16),h*(i+1)/(c.steps??16)));
 if(c.kind==='ramp'||c.kind==='roof')return c.kind==='roof'&&c.roofStyle==='gable'?[quad(-d,0,0,h,t,h+t),quad(0,d,h,0,h+t,t)]:[quad(-d,d,0,h,t,h+t)];
 return [quad(-d,d,0,0,h,h)];
}
export function componentQuantities(c:Component){
 const area=c.width*c.depth;
 const volume=c.kind==='stair'?area*c.height*((c.steps??16)+1)/(2*(c.steps??16)):c.kind==='ramp'||c.kind==='roof'?area*(c.thickness??.15):area*c.height;
 const surface=c.kind==='ramp'||c.kind==='roof'?c.width*Math.hypot(c.depth,c.height*(c.kind==='roof'&&c.roofStyle==='gable'?2:1)):area;
 return {volume,surface};
}
export type Vertex3={x:number;y:number;z:number};
// World coordinates (Z up), consumed by Three.js with (x,z,-y).
export function componentTriangles(c:Component,elevation=0):Vertex3[][]{
 const triangles:Vertex3[][]=[];
 for(const section of componentPrisms(c)){
  const vertices=[-c.width/2,c.width/2].flatMap(x=>section.map(p=>({...componentPoint(c,x,p.x),z:elevation+c.z+p.y})));
  for(const face of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]){
   triangles.push([vertices[face[0]],vertices[face[1]],vertices[face[2]]],[vertices[face[0]],vertices[face[2]],vertices[face[3]]]);
  }
 }
 return triangles;
}
