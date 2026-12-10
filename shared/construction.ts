import {materialTakeoff} from './wallMaterials';
import {regionArea,regionTriangles} from './polygons';
import type {Component,CostRow} from './constructionSchema';
export {componentSchema,costRowSchema,type Component,type CostRow} from './constructionSchema';
import type {Project} from './model';
import {unionPolygons,wallSlabs} from './wallJoin';
import {signedArea} from './shapeMath';
import {distance} from './geometry';
import {componentQuantities} from './componentGeometry';
export const labels={column:'Columna',beam:'Viga',slab:'Losa',foundation:'Zapata',stair:'Escalera',ramp:'Rampa',roof:'Cubierta',furniture:'Mueble / obstáculo'};
export function footprint(c:Component){const a=c.angle*Math.PI/180;return [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([x,y])=>({x:c.x+x*c.width*Math.cos(a)-y*c.depth*Math.sin(a),y:c.y+x*c.width*Math.sin(a)+y*c.depth*Math.cos(a)}));}
export function takeoff(p:Project){let floor=0,wallVolume=0,wallFace=0;for(const level of p.levels){const es=p.entities.filter(e=>e.levelId===level.id),walls=es.filter(e=>e.type==='wall');const rooms=es.filter(e=>e.type==='room').map(e=>[{x:e.a.x,y:e.a.y},{x:e.b.x,y:e.a.y},{x:e.b.x,y:e.b.y},{x:e.a.x,y:e.b.y}]);const polygons=es.filter(e=>e.type==='polygonRoom').flatMap(regionTriangles);floor+=unionPolygons([...rooms,...polygons]).area;for(const slab of wallSlabs(walls,es))wallVolume+=Math.abs(slab.loops.reduce((n,l)=>n+signedArea(l),0))*(slab.top-slab.bottom);for(const wall of walls){const voids=es.filter(e=>'wallId'in e&&e.wallId===wall.id).reduce((n,e)=>n+('width'in e?e.width*e.height:0),0);wallFace+=Math.max(0,distance(wall.a,wall.b)*wall.height-voids)*2;}}
return {floor,wallVolume,wallFace,components:(p.components||[]).filter(c=>c.kind!=='furniture').reduce((n,c)=>n+componentQuantities(c).volume,0)+p.entities.reduce((n,e)=>n+(e.type==='polygonSlab'?regionArea(e)*e.thickness:0),0),slabArea:(p.components||[]).filter(c=>c.kind==='slab').reduce((n,c)=>n+c.width*c.depth,0)+p.entities.reduce((n,e)=>n+(e.type==='polygonSlab'?regionArea(e):0),0),slabVolume:quantity(p,'slab','volume')+p.entities.reduce((n,e)=>n+(e.type==='polygonSlab'?regionArea(e)*e.thickness:0),0),stairVolume:quantity(p,'stair','volume'),rampVolume:quantity(p,'ramp','volume'),roofVolume:quantity(p,'roof','volume'),rampSurface:quantity(p,'ramp','surface'),roofSurface:quantity(p,'roof','surface'),doors:p.entities.filter(e=>e.type==='door').length,windows:p.entities.filter(e=>e.type==='window').length};}
export function priceRows(p:Project){const q=takeoff(p),materials=(p.costRows||[]).some(r=>r.source==='wallMaterial')?materialTakeoff(p):[];return (p.costRows||[]).map(r=>{const base=r.source==='manual'?r.manual:r.source==='wallMaterial'?(materials.find(m=>m.material===r.material)?.volume||0):q[r.source],net=base*r.factor,quantity=net*(1+r.waste/100);return {...r,base,quantity,materials:quantity*r.price,laborTotal:net*r.labor,total:quantity*r.price+net*r.labor};});}

function quantity(p:Project,kind:Component['kind'],key:'volume'|'surface'){return (p.components||[]).filter(c=>c.kind===kind).reduce((sum,c)=>sum+componentQuantities(c)[key],0);}
