import {materialTakeoff} from './wallMaterials';
import {regionArea,regionTriangles} from './polygons';
import {z} from 'zod';
import type {Project} from './model';
import {unionPolygons,wallSlabs} from './wallJoin';
import {signedArea} from './shapeMath';
import {distance} from './geometry';
import {componentQuantities} from './componentGeometry';
export const componentSchema=z.object({id:z.string().min(1).max(80),levelId:z.string().min(1).max(80),kind:z.enum(['column','beam','slab','foundation','stair','ramp','roof']),name:z.string().trim().min(1).max(80),x:z.number().finite().min(-100000).max(100000),y:z.number().finite().min(-100000).max(100000),z:z.number().finite().min(-100).max(1000),width:z.number().finite().min(.05).max(1000),depth:z.number().finite().min(.05).max(1000),height:z.number().finite().min(.05).max(100),angle:z.number().finite().min(-360).max(360),steps:z.number().int().min(2).max(256).optional(),thickness:z.number().finite().min(.02).max(5).optional(),roofStyle:z.enum(['mono','gable']).optional()}).superRefine((c,ctx)=>{
 const fail=(message:string)=>ctx.addIssue({code:'custom',message});
 if(c.kind==='stair'&&(c.depth/(c.steps??16)<.05||c.height/(c.steps??16)<.01||c.height/(c.steps??16)>1))fail('Escalera: huella mínima 0.05 m y contrahuella entre 0.01 y 1 m.');
 const a=c.angle*Math.PI/180,dx=(Math.abs(c.width*Math.cos(a))+Math.abs(c.depth*Math.sin(a)))/2,dy=(Math.abs(c.width*Math.sin(a))+Math.abs(c.depth*Math.cos(a)))/2;
 if(Math.abs(c.x)+dx>100000||Math.abs(c.y)+dy>100000)fail('El contorno constructivo excede los límites de coordenadas.');
});
export const costRowSchema=z.object({id:z.string(),name:z.string().min(1).max(100),source:z.enum(['floor','wallVolume','wallFace','components','doors','windows','stairVolume','rampVolume','roofVolume','rampSurface','roofSurface','slabArea','slabVolume','wallMaterial','manual']),manual:z.number().min(0).max(1e9),factor:z.number().min(0).max(1e6),waste:z.number().min(0).max(100),price:z.number().min(0).max(1e9),labor:z.number().min(0).max(1e9),unit:z.string().max(20),material:z.string().trim().min(1).max(80).optional()});
export type Component=z.infer<typeof componentSchema>;
export type CostRow=z.infer<typeof costRowSchema>;
export const labels={column:'Columna',beam:'Viga',slab:'Losa',foundation:'Zapata',stair:'Escalera',ramp:'Rampa',roof:'Cubierta'};
export function footprint(c:Component){const a=c.angle*Math.PI/180;return [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([x,y])=>({x:c.x+x*c.width*Math.cos(a)-y*c.depth*Math.sin(a),y:c.y+x*c.width*Math.sin(a)+y*c.depth*Math.cos(a)}));}
export function takeoff(p:Project){let floor=0,wallVolume=0,wallFace=0;for(const level of p.levels){const es=p.entities.filter(e=>e.levelId===level.id),walls=es.filter(e=>e.type==='wall');const rooms=es.filter(e=>e.type==='room').map(e=>[{x:e.a.x,y:e.a.y},{x:e.b.x,y:e.a.y},{x:e.b.x,y:e.b.y},{x:e.a.x,y:e.b.y}]);const polygons=es.filter(e=>e.type==='polygonRoom').flatMap(regionTriangles);floor+=unionPolygons([...rooms,...polygons]).area;for(const slab of wallSlabs(walls,es))wallVolume+=Math.abs(slab.loops.reduce((n,l)=>n+signedArea(l),0))*(slab.top-slab.bottom);for(const wall of walls){const voids=es.filter(e=>'wallId'in e&&e.wallId===wall.id).reduce((n,e)=>n+('width'in e?e.width*e.height:0),0);wallFace+=Math.max(0,distance(wall.a,wall.b)*wall.height-voids)*2;}}
return {floor,wallVolume,wallFace,components:(p.components||[]).reduce((n,c)=>n+componentQuantities(c).volume,0)+p.entities.reduce((n,e)=>n+(e.type==='polygonSlab'?regionArea(e)*e.thickness:0),0),slabArea:(p.components||[]).filter(c=>c.kind==='slab').reduce((n,c)=>n+c.width*c.depth,0)+p.entities.reduce((n,e)=>n+(e.type==='polygonSlab'?regionArea(e):0),0),slabVolume:quantity(p,'slab','volume')+p.entities.reduce((n,e)=>n+(e.type==='polygonSlab'?regionArea(e)*e.thickness:0),0),stairVolume:quantity(p,'stair','volume'),rampVolume:quantity(p,'ramp','volume'),roofVolume:quantity(p,'roof','volume'),rampSurface:quantity(p,'ramp','surface'),roofSurface:quantity(p,'roof','surface'),doors:p.entities.filter(e=>e.type==='door').length,windows:p.entities.filter(e=>e.type==='window').length};}
export function priceRows(p:Project){const q=takeoff(p),materials=(p.costRows||[]).some(r=>r.source==='wallMaterial')?materialTakeoff(p):[];return (p.costRows||[]).map(r=>{const base=r.source==='manual'?r.manual:r.source==='wallMaterial'?(materials.find(m=>m.material===r.material)?.volume||0):q[r.source],net=base*r.factor,quantity=net*(1+r.waste/100);return {...r,base,quantity,materials:quantity*r.price,laborTotal:net*r.labor,total:quantity*r.price+net*r.labor};});}

function quantity(p:Project,kind:Component['kind'],key:'volume'|'surface'){return (p.components||[]).filter(c=>c.kind===kind).reduce((sum,c)=>sum+componentQuantities(c)[key],0);}
