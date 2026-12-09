import {z} from 'zod';
import type {Project} from './model';
import {unionPolygons,wallSlabs} from './wallJoin';
import {signedArea} from './shapeMath';
import {distance} from './geometry';
export const componentSchema=z.object({id:z.string(),levelId:z.string(),kind:z.enum(['column','beam','slab','foundation']),name:z.string().min(1).max(80),x:z.number().finite().min(-100000).max(100000),y:z.number().finite().min(-100000).max(100000),z:z.number().finite().min(-100).max(1000),width:z.number().min(.05).max(1000),depth:z.number().min(.05).max(1000),height:z.number().min(.05).max(100),angle:z.number().min(-360).max(360)});
export const costRowSchema=z.object({id:z.string(),name:z.string().min(1).max(100),source:z.enum(['floor','wallVolume','wallFace','components','doors','windows','manual']),manual:z.number().min(0).max(1e9),factor:z.number().min(0).max(1e6),waste:z.number().min(0).max(100),price:z.number().min(0).max(1e9),labor:z.number().min(0).max(1e9),unit:z.string().max(20)});
export type Component=z.infer<typeof componentSchema>;
export type CostRow=z.infer<typeof costRowSchema>;
export const labels={column:'Columna',beam:'Viga',slab:'Losa',foundation:'Zapata'};
export function footprint(c:Component){const a=c.angle*Math.PI/180;return [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([x,y])=>({x:c.x+x*c.width*Math.cos(a)-y*c.depth*Math.sin(a),y:c.y+x*c.width*Math.sin(a)+y*c.depth*Math.cos(a)}));}
export function takeoff(p:Project){let floor=0,wallVolume=0,wallFace=0;for(const level of p.levels){const es=p.entities.filter(e=>e.levelId===level.id),walls=es.filter(e=>e.type==='wall');const rooms=es.filter(e=>e.type==='room').map(e=>[{x:e.a.x,y:e.a.y},{x:e.b.x,y:e.a.y},{x:e.b.x,y:e.b.y},{x:e.a.x,y:e.b.y}]);floor+=unionPolygons(rooms).area;for(const slab of wallSlabs(walls,es))wallVolume+=Math.abs(slab.loops.reduce((n,l)=>n+signedArea(l),0))*(slab.top-slab.bottom);for(const wall of walls){const voids=es.filter(e=>'wallId'in e&&e.wallId===wall.id).reduce((n,e)=>n+('width'in e?e.width*e.height:0),0);wallFace+=Math.max(0,distance(wall.a,wall.b)*wall.height-voids)*2;}}
return {floor,wallVolume,wallFace,components:(p.components||[]).reduce((n,c)=>n+c.width*c.depth*c.height,0),doors:p.entities.filter(e=>e.type==='door').length,windows:p.entities.filter(e=>e.type==='window').length};}
export function priceRows(p:Project){const q=takeoff(p);return (p.costRows||[]).map(r=>{const base=r.source==='manual'?r.manual:q[r.source],net=base*r.factor,quantity=net*(1+r.waste/100);return {...r,base,quantity,materials:quantity*r.price,laborTotal:net*r.labor,total:quantity*r.price+net*r.labor};});}
