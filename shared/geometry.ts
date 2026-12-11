import {polylineExtents,polylineSegments} from './cadCurves';
import {mapRegion,regionArea,regionRings} from './polygons';
import {footprint,type Component} from './construction';
import {arcPoint,arcPoints} from './shapeMath';
import {expandEntities} from './drawing';
import type {BlockDefinition} from './model';
import type {Entity,Opening,Point,Project,Wall} from './model';
export const distance=(a:Point,b:Point)=>Math.hypot(b.x-a.x,b.y-a.y);
export function scaleBarLength(pixelsPerMeter:number){const target=90/Math.max(.001,pixelsPerMeter),power=10**Math.floor(Math.log10(target)),n=target/power;return (n>=5?5:n>=2?2:1)*power;}
export const lerp=(a:Point,b:Point,t:number):Point=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
export function projectPoint(p:Point,a:Point,b:Point){const dx=b.x-a.x,dy=b.y-a.y,d=dx*dx+dy*dy;const t=d?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/d)):0;const point=lerp(a,b,t);return {point,t,distance:distance(p,point)};}
export function wallPolygon(w:Wall){const d=distance(w.a,w.b)||1;const n={x:-(w.b.y-w.a.y)/d*w.thickness/2,y:(w.b.x-w.a.x)/d*w.thickness/2};return [{x:w.a.x+n.x,y:w.a.y+n.y},{x:w.b.x+n.x,y:w.b.y+n.y},{x:w.b.x-n.x,y:w.b.y-n.y},{x:w.a.x-n.x,y:w.a.y-n.y}];}
export function snapPoint(p:Point,entities:Entity[],threshold:number,grid:boolean,anchor?:Point,ortho=false){
 let q={...p};if(anchor&&ortho){if(Math.abs(p.x-anchor.x)>=Math.abs(p.y-anchor.y))q.y=anchor.y;else q.x=anchor.x;}
 let best:Point|undefined,dist=threshold;
 for(const e of entities){const candidates='a'in e?[e.a,e.b,lerp(e.a,e.b,.5)]:e.type==='polyline'?[...e.points,...polylineSegments(e).map(s=>s.arc?arcPoint(s.arc.center,s.arc.radius,s.arc.startAngle+s.arc.sweep/2):lerp(s.a,s.b,.5))]:e.type==='circle'?[e.center]:e.type==='arc'?[e.center,arcPoint(e.center,e.radius,e.startAngle),arcPoint(e.center,e.radius,e.startAngle+e.sweep/2),arcPoint(e.center,e.radius,e.startAngle+e.sweep)]:('points'in e)?(e.type==='polygonRoom'||e.type==='polygonSlab'?regionRings(e):[e.points]).flatMap(r=>r.flatMap((p,i)=>[p,lerp(p,r[(i+1)%r.length],.5)])):('at'in e)?[e.at]:[];for(const c of candidates){const d=distance(q,c);if(d<dist&&(!anchor||!ortho||Math.abs(c.x-anchor.x)<1e-8||Math.abs(c.y-anchor.y)<1e-8)){best=c;dist=d;}}}
 if(best)return {point:best,kind:'Referencia'};
 if(grid){q={x:Math.round(q.x*10)/10,y:Math.round(q.y*10)/10};if(anchor&&ortho){if(Math.abs(p.x-anchor.x)>=Math.abs(p.y-anchor.y))q.y=anchor.y;else q.x=anchor.x;}}
 return {point:q,kind:grid?'Rejilla 0.10 m':''};
}
export function openingPose(o:Opening,w:Wall){const length=distance(w.a,w.b);return {center:lerp(w.a,w.b,o.t),angle:Math.atan2(w.b.y-w.a.y,w.b.x-w.a.x),start:o.t*length-o.width/2,end:o.t*length+o.width/2};}
export function wallPieces(w:Wall,entities:Entity[]){
 const length=distance(w.a,w.b);const openings=entities.filter((e):e is Opening=>(e.type==='door'||e.type==='window')&&e.wallId===w.id).sort((a,b)=>a.t-b.t);
 const pieces:{start:number,end:number,bottom:number,top:number}[]=[];let end=0;
 for(const o of openings){const pose=openingPose(o,w);if(pose.start>end)pieces.push({start:end,end:pose.start,bottom:0,top:w.height});if(o.sill>0)pieces.push({start:pose.start,end:pose.end,bottom:0,top:o.sill});if(o.sill+o.height<w.height)pieces.push({start:pose.start,end:pose.end,bottom:o.sill+o.height,top:w.height});end=pose.end;}
 if(end<length)pieces.push({start:end,end:length,bottom:0,top:w.height});return pieces;
}
export function removeEntities(p:Project,ids:string[]){return {...p,entities:p.entities.filter(e=>!ids.includes(e.id)&&!('wallId'in e&&ids.includes(e.wallId)))};}
export function translateEntity(e:Entity,dx:number,dy:number):Entity{const shift=(p:Point)=>({x:p.x+dx,y:p.y+dy});if('a'in e)return {...e,a:shift(e.a),b:shift(e.b)};if(e.type==='circle'||e.type==='arc')return {...e,center:shift(e.center)};if(e.type==='polygonRoom'||e.type==='polygonSlab')return mapRegion(e,shift);if('points'in e)return {...e,points:e.points.map(shift)};if('at'in e)return {...e,at:shift(e.at)};return e;}
export function quantities(p:Project,levelId?:string){const es=p.entities.filter(e=>!levelId||e.levelId===levelId);let area=0,length=0,volume=0;for(const e of es){if(e.type==='polygonRoom')area+=regionArea(e);if(e.type==='room')area+=Math.abs((e.b.x-e.a.x)*(e.b.y-e.a.y));if(e.type==='wall'){length+=distance(e.a,e.b);volume+=wallPieces(e,p.entities).reduce((v,s)=>v+(s.end-s.start)*(s.top-s.bottom)*e.thickness,0);}}return {area,length,volume,doors:es.filter(e=>e.type==='door').length,windows:es.filter(e=>e.type==='window').length};}
export function bounds(entities:Entity[],blocks:BlockDefinition[]=[],components:Component[]=[]){const points=expandEntities(entities,blocks).flatMap(e=>'a'in e?[e.a,e.b]:e.type==='circle'?[{x:e.center.x-e.radius,y:e.center.y-e.radius},{x:e.center.x+e.radius,y:e.center.y+e.radius}]:e.type==='arc'?arcPoints(e):e.type==='polyline'?polylineExtents(e):'points'in e?e.points:'at'in e?[e.at]:[]);points.push(...components.flatMap(footprint));if(!points.length)return {minX:-1,minY:-1,maxX:13,maxY:10};let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;for(const p of points){minX=Math.min(minX,p.x);minY=Math.min(minY,p.y);maxX=Math.max(maxX,p.x);maxY=Math.max(maxY,p.y);}return {minX,minY,maxX,maxY};}
