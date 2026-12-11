import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,projectSchema,type Project} from '../shared/model';
import {takeoff,priceRows,type Component} from '../shared/construction';
import {componentTriangles,componentQuantities,componentPlanLines,componentPoint} from '../shared/componentGeometry';
import {dragGrip,grips} from '../shared/grips';
import {svgDrawing,toDxf} from '../src/exporters';
import {newSheet} from '../src/LayoutEditor';
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const component=(kind:Component['kind']):Component=>({id:kind,kind,name:kind,levelId:'ground',x:40,y:-30,z:1,width:2,depth:4,height:2,angle:37,steps:10,thickness:.2,roofStyle:'gable'});
function meshVolume(c:Component){return componentTriangles(c,3).reduce((sum,[a,b,d])=>sum+(a.x*(b.y*d.z-b.z*d.y)+a.y*(b.z*d.x-b.x*d.z)+a.z*(b.x*d.y-b.y*d.x))/6,0);}

test('parametric solids preserve JSON, orientation, elevation and measured mesh volume',()=>{
 for(const kind of ['stair','ramp','roof','column'] as const){const c=component(kind),p={...newProject(),components:[c]};assert.deepEqual(projectSchema.parse(JSON.parse(JSON.stringify(p))).components,[c]);near(meshVolume(c),componentQuantities(c).volume);const vertices=componentTriangles(c,3).flat();near(Math.min(...vertices.map(p=>p.z)),4);near(Math.max(...vertices.map(p=>p.z)),6+(kind==='roof'||kind==='ramp'?.2:0));const local=componentPoint({...c,angle:90},0,2);near(local.x,38);near(local.y,-30);}
 const mono={...component('roof'),roofStyle:'mono' as const};near(meshVolume(mono),1.6);near(componentQuantities(mono).surface,2*Math.hypot(4,2));near(componentQuantities(component('roof')).surface,2*Math.hypot(4,4));near(componentQuantities(component('stair')).volume,8.8);
});

test('rejects invalid counts, finite limits, missing levels, duplicate object IDs and excessive detail',()=>{
 const p={...newProject(),components:[component('stair')]};
 for(const patch of [{steps:1},{steps:2.5},{steps:257},{depth:.05},{height:.05},{width:Infinity},{thickness:0},{angle:NaN},{x:100000},{levelId:'missing'}])assert.equal(projectSchema.safeParse({...p,components:[{...p.components[0],...patch}]}).success,false,JSON.stringify(patch));
 assert.equal(projectSchema.safeParse({...p,entities:[{id:'stair',type:'line',levelId:'ground',layerId:'drawing',a:{x:0,y:0},b:{x:1,y:0}}]}).success,false);
 assert.equal(projectSchema.safeParse({...p,components:Array.from({length:40},(_,i)=>({...component('stair'),id:String(i),steps:256,height:3,depth:20}))}).success,false);
 const old=newProject();assert.ok(projectSchema.safeParse(old).success);assert.ok(projectSchema.safeParse({...old,components:[{...component('column'),steps:undefined,thickness:undefined,roofStyle:undefined}]}).success);
});

test('takeoff uses actual solids and sloped areas, price rows use new sources without double counting',()=>{
 const p:Project={...newProject(),components:[component('stair'),component('ramp'),component('roof')],costRows:[{id:'cost',name:'Cubierta',source:'roofSurface',manual:0,factor:1,waste:10,price:100,labor:20,unit:'m²'}]};const q=takeoff(p);near(q.components,12);near(q.stairVolume,8.8);near(q.rampVolume,1.6);near(q.roofVolume,1.6);near(q.roofSurface,2*Math.hypot(4,4));near(priceRows(p)[0].total,q.roofSurface*130);near(q.floor,0);
});

test('plan symbols, exports and sheets include distant components and separate levels',()=>{
 const p={...newProject(),components:[component('stair'),{...component('roof'),id:'upper',levelId:'other'}]};
 p.levels.push({id:'other',name:'Alta',elevation:3,height:3});const svg=svgDrawing(p,'ground'),dxf=toDxf(p,'ground'),sheet=newSheet(p,'ground');assert.match(svg,/stair/);assert.doesNotMatch(svg,/upper/);assert.match(dxf,/stair/);assert.ok(componentPlanLines(component('stair')).length>10);near(sheet.viewport.centerX,40);near(sheet.viewport.centerY,-30);assert.ok((dxf.match(/\r\n0\r\nLINE\r\n/g)||[]).length>10);assert.equal(svg.includes('NaN'),false);
});

test('grips edit stairs and slabs with validation and one immutable result',()=>{
 const p={...newProject(),components:[component('stair'),component('ramp')]},start={x:0,y:0};
 assert.ok(grips(p,'stair').some(g=>g.key==='steps'));assert.ok(grips(p,'ramp').some(g=>g.key==='thickness'));
 const moved=dragGrip(p,'stair','position',start,{x:2,y:3});near(moved.components![0].x,42);near(p.components[0].x,40);
 assert.equal(dragGrip(p,'stair','steps',start,{x:0,y:1}).components![0].steps,15);
 assert.throws(()=>dragGrip(p,'ramp','thickness',start,{x:0,y:-1}));
});
