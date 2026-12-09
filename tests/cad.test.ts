import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,projectSchema,type Entity,type Opening,type Point,type Project,type Wall} from '../shared/model';
import {cadSnap,editSegment,intersections,offsetEntity,transformSelection,type Segment} from '../shared/cad';
import {distance,lerp,quantities} from '../shared/geometry';
import {toDxf,svgDrawing} from '../src/exporters';

const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const point=(a:Point,b:Point)=>{near(a.x,b.x);near(a.y,b.y);};
const line=(id:string,a:Point,b:Point):Segment=>({id,type:'line',layerId:'drawing',levelId:'ground',a,b});
const wall:Wall={id:'wall',type:'wall',layerId:'walls',levelId:'ground',a:{x:0,y:0},b:{x:10,y:0},height:3,thickness:.2};
const door=(id:string,t:number):Opening=>({id,type:'door',layerId:'openings',levelId:'ground',wallId:'wall',t,width:1,height:2,sill:0,flip:false});
const bound=(id:string,x:number)=>line(id,{x,y:-4},{x,y:4});
function project(...entities:Entity[]):Project{const p=newProject();p.entities=entities;return projectSchema.parse(p);}

test('intersecciones finitas, paralelas, tangentes y dos cortes con círculo',()=>{
 const a={x:0,y:0},b={x:10,y:0};assert.deepEqual(intersections(a,b,bound('cut',3)),[.3]);
 assert.deepEqual(intersections(a,b,line('parallel',{x:0,y:1},{x:10,y:1})),[]);
 assert.deepEqual(intersections(a,b,line('far',{x:3,y:2},{x:3,y:4})),[]);
 const circle:Entity={id:'c',type:'circle',layerId:'drawing',levelId:'ground',center:{x:5,y:0},radius:2};
 const cuts=intersections(a,b,circle);near(cuts[0],.3);near(cuts[1],.7);
 assert.deepEqual(intersections(a,b,{...circle,center:{x:5,y:2}}),[.5]);
});
test('TRIM elimina un extremo y conserva intacto el original',()=>{
 const p=project(line('l',{x:0,y:0},{x:10,y:0}),bound('cut',4)),before=JSON.stringify(p);
 const r=editSegment(p,'l',{x:2,y:0},'trim');const e=r.project.entities.find(e=>e.id==='l') as Segment;
 point(e.a,{x:4,y:0});point(e.b,{x:10,y:0});assert.equal(JSON.stringify(p),before);
});
test('TRIM divide el centro de un muro y reasigna aberturas a los dos fragmentos',()=>{
 const p=project(wall,door('left',.2),door('right',.8),bound('a',4),bound('b',6));
 const r=editSegment(p,'wall',{x:5,y:0},'trim');assert.equal(r.ids.length,2);
 const walls=r.project.entities.filter((e):e is Wall=>e.type==='wall');near(walls.reduce((n,w)=>n+distance(w.a,w.b),0),8);
 for(const o of r.project.entities.filter((e):e is Opening=>'wallId'in e)){const w=walls.find(w=>w.id===o.wallId)!;point(lerp(w.a,w.b,o.t),{x:o.id==='left'?2:8,y:0});}
 assert.equal(p.entities.filter(e=>e.type==='wall').length,1);assert.ok(projectSchema.safeParse(r.project).success);
});
test('TRIM bloquea el recorte que atraviesa o elimina una abertura',()=>{
 const p=project(wall,door('middle',.5),bound('a',4),bound('b',6));
 assert.throws(()=>editSegment(p,'wall',{x:5,y:0},'trim'),/puerta o ventana/);
 assert.throws(()=>editSegment(project(wall,door('d',.4),bound('a',4)),'wall',{x:2,y:0},'trim'),/puerta o ventana/);
});
test('TRIM ignora otros niveles y capas ocultas; respeta límites explícitos',()=>{
 const p=project(line('l',{x:0,y:0},{x:10,y:0}),bound('a',3),bound('b',7));
 p.layers.push({id:'hidden',name:'Oculta',visible:false,locked:false,color:'#ffffff'});p.entities.push({...bound('hiddenCut',5),layerId:'hidden'});
 const r=editSegment(p,'l',{x:1,y:0},'trim',['b']);near((r.project.entities[0] as Segment).a.x,7);
 p.levels.push({id:'other',name:'Otra',elevation:3,height:3});p.entities.push({...bound('otherCut',2),levelId:'other'});
 const all=editSegment(p,'l',{x:1,y:0},'trim');near((all.project.entities[0] as Segment).a.x,3);
});
test('TRIM admite un círculo como borde y rechaza clic ambiguo en intersección',()=>{
 const p=project(line('l',{x:0,y:0},{x:10,y:0}),{id:'c',type:'circle',levelId:'ground',layerId:'drawing',center:{x:5,y:0},radius:2});
 const r=editSegment(p,'l',{x:5,y:0},'trim');assert.equal(r.ids.length,2);
 assert.throws(()=>editSegment(p,'l',{x:3,y:0},'trim'),/dentro del tramo/);
});
test('EXTEND prolonga inicio y fin al borde más próximo sin mover puertas',()=>{
 const p=project(wall,door('d',.3),bound('left',-2),bound('right',12),bound('far',15));
 for(const x of [0,10]){const r=editSegment(p,'wall',{x,y:0},'extend');const w=r.project.entities[0] as Wall,o=r.project.entities[1] as Opening;near(x===0?w.a.x:w.b.x,x===0?-2:12);point(lerp(w.a,w.b,o.t),{x:3,y:0});}
});
test('EXTEND no inventa intersecciones al prolongar límites finitos',()=>{
 const p=project(wall,line('short',{x:12,y:1},{x:12,y:3}));assert.throws(()=>editSegment(p,'wall',{x:9,y:0},'extend'),/No hay un límite/);
});
test('OFFSET conserva distancia perpendicular en un muro inclinado y no copia vanos',()=>{
 const w={...wall,a:{x:0,y:0},b:{x:6,y:8}},p=project(w,door('d',.5));
 const r=offsetEntity(p,'wall',.5,{x:-8,y:6}),copy=r.project.entities[2] as Wall;
 point(copy.a,{x:-.4,y:.3});point(copy.b,{x:5.6,y:8.3});near(distance(copy.a,copy.b),10);assert.equal(r.project.entities.filter(e=>'wallId'in e).length,1);assert.equal(p.entities.length,2);
});
test('OFFSET de círculos interior y exterior y validación de radio',()=>{
 const p=project({id:'c',type:'circle',layerId:'drawing',levelId:'ground',center:{x:0,y:0},radius:2});
 const inner=offsetEntity(p,'c',.5,{x:0,y:0}).project.entities[1],outer=offsetEntity(p,'c',.5,{x:3,y:0}).project.entities[1];
 assert.ok(inner.type==='circle'&&outer.type==='circle');near(inner.radius,1.5);near(outer.radius,2.5);assert.throws(()=>offsetEntity(p,'c',3,{x:0,y:0}),/radio/);
 for(const n of [0,-1,Infinity,NaN])assert.throws(()=>offsetEntity(p,'c',n,{x:3,y:0}));
});
test('ROTATE gira muro y puerta alrededor de una base arbitraria',()=>{
 const p=project(wall,door('d',.2)),r=transformSelection(p,['wall'],{kind:'rotate',base:{x:1,y:1},angle:90});
 const w=r.project.entities[0] as Wall,o=r.project.entities[1] as Opening;point(w.a,{x:2,y:0});point(w.b,{x:2,y:10});point(lerp(w.a,w.b,o.t),{x:2,y:2});near(quantities(r.project).volume,quantities(p).volume);
});
test('MIRROR mantiene originales y refleja apertura de puerta con el host correcto',()=>{
 const p=project(wall,door('d',.3)),r=transformSelection(p,['wall','d'],{kind:'mirror',a:{x:0,y:2},b:{x:10,y:2}});
 assert.equal(r.project.entities.length,4);assert.deepEqual(r.project.entities.slice(0,2),p.entities);
 const w=r.project.entities[2] as Wall,o=r.project.entities[3] as Opening;point(w.a,{x:0,y:4});point(w.b,{x:10,y:4});assert.equal(o.wallId,w.id);assert.equal(o.flip,true);assert.equal(o.t,.3);
});
test('SCALE escala planta, espesores y anchos pero conserva alturas y elevaciones',()=>{
 const p=project(wall,door('d',.3)),r=transformSelection(p,['wall'],{kind:'scale',base:{x:0,y:0},factor:2});
 const w=r.project.entities[0] as Wall,o=r.project.entities[1] as Opening;near(w.b.x,20);near(w.thickness,.4);near(o.width,2);near(w.height,3);near(o.height,2);assert.deepEqual(r.project.levels,p.levels);
});
test('transformaciones rechazan factores inválidos y aberturas sin host seleccionado',()=>{
 const p=project(wall,door('d',.3));for(const factor of [0,-1,Infinity,NaN])assert.throws(()=>transformSelection(p,['wall'],{kind:'scale',base:{x:0,y:0},factor}));
 assert.throws(()=>transformSelection(p,['d'],{kind:'rotate',base:{x:0,y:0},angle:30}),/su muro/);
 assert.throws(()=>transformSelection(p,['wall'],{kind:'mirror',a:{x:0,y:0},b:{x:0,y:0}}),/eje/);
});
test('espacios rectangulares no se deforman con transformaciones incompatibles',()=>{
 const p=project({id:'r',type:'room',levelId:'ground',layerId:'rooms',a:{x:0,y:0},b:{x:4,y:2},name:'Sala'});
 assert.throws(()=>transformSelection(p,['r'],{kind:'rotate',base:{x:0,y:0},angle:45}),/rectangulares/);
 const r=transformSelection(p,['r'],{kind:'rotate',base:{x:0,y:0},angle:90});near(quantities(r.project).area,8);
});
test('MIRROR conserva el lado de la línea de cota cambiando su offset',()=>{
 const p=project({id:'dim',type:'dimension',levelId:'ground',layerId:'annotations',a:{x:0,y:0},b:{x:5,y:0},offset:1});
 const r=transformSelection(p,['dim'],{kind:'mirror',a:{x:0,y:0},b:{x:10,y:0}});assert.equal((r.project.entities[1] as Extract<Entity,{type:'dimension'}>).offset,-1);
});
test('capas bloqueadas protegen objetos y aberturas dependientes',()=>{
 const p=project(wall,door('d',.2),bound('b',6));p.layers.find(l=>l.id==='openings')!.locked=true;
 assert.throws(()=>editSegment(p,'wall',{x:9,y:0},'trim'),/bloqueada/);assert.throws(()=>transformSelection(p,['wall'],{kind:'rotate',base:{x:0,y:0},angle:90}),/bloqueada/);
 p.layers.find(l=>l.id==='walls')!.locked=true;assert.throws(()=>offsetEntity(p,'wall',1,{x:0,y:3}),/bloqueada/);
});
test('referencias nuevas localizan intersección y perpendicular sin romper orto',()=>{
 const es=[line('a',{x:0,y:0},{x:10,y:0}),line('b',{x:3,y:-4},{x:3,y:6})];
 const snap=cadSnap({x:3.04,y:.03},es,.1,false);point(snap.point,{x:3,y:0});assert.match(snap.kind,/Intersección/);
 const foot=cadSnap({x:2.02,y:.02},[es[0]],.1,false,{x:2,y:3});point(foot.point,{x:2,y:0});assert.match(foot.kind,/Perpendicular/);
 const ortho=cadSnap({x:3.02,y:.02},es,.1,false,{x:3.02,y:5},true);near(ortho.point.x,3.02);
});
test('ediciones conservan compatibilidad JSON, SVG y DXF',()=>{
 const p=project(wall,door('d',.2),bound('b',6));const r=editSegment(p,'wall',{x:9,y:0},'trim').project;
 const restored=projectSchema.parse(JSON.parse(JSON.stringify(r)));assert.deepEqual(restored,r);assert.match(toDxf(r,'ground'),/EOF/);assert.match(svgDrawing(r,'ground'),/<svg/);
});
test('intersecciones con círculos pequeños conservan dos raíces en coordenadas grandes',()=>{
 const circle:Entity={id:'c',type:'circle',layerId:'drawing',levelId:'ground',center:{x:0,y:0},radius:.01};
 const cuts=intersections({x:-100000,y:0},{x:100000,y:0},circle);assert.equal(cuts.length,2);near((cuts[1]-cuts[0])*200000,.02);
 assert.deepEqual(intersections({x:-100000,y:.02},{x:100000,y:.02},circle),[]);
});
