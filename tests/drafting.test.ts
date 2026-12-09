import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,projectSchema,type Entity,type Point,type Project,type Wall} from '../shared/model';
import {arcPoint,arcThrough,hatchStrokes,signedArea,triangulate,validPolygon} from '../shared/shapeMath';
import {createBlock,explode,filletLines,insertBlock} from '../shared/drafting';
import {expandEntities} from '../shared/drawing';
import {bounds,distance,wallPolygon,scaleBarLength} from '../shared/geometry';
import {transformSelection} from '../shared/cad';
import {translateSelection} from '../shared/selection';
import {insidePolygon,unionPolygons,wallFootprints,wallSlabs} from '../shared/wallJoin';
import {svgDrawing,toDxf} from '../src/exporters';
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const point=(p:Point,q:Point)=>{near(p.x,q.x);near(p.y,q.y);};
const line=(id:string,a:Point,b:Point):Entity=>({id,type:'line',levelId:'ground',layerId:'drawing',a,b});
const wall=(id:string,a:Point,b:Point):Wall=>({id,type:'wall',levelId:'ground',layerId:'walls',a,b,height:3,thickness:.2});
const project=(...entities:Entity[]):Project=>({...newProject(),entities});
const square=[{x:0,y:0},{x:4,y:0},{x:4,y:3},{x:0,y:3}];
test('los planos anteriores reciben biblioteca vacía y unión de muros por defecto',()=>{const p:any=newProject();delete p.blocks;delete p.joinWalls;const restored=projectSchema.parse(p);assert.deepEqual(restored.blocks,[]);assert.equal(restored.joinWalls,true);});
test('arco por tres puntos conserva centro, radio y sentido horario o antihorario',()=>{
 const ccw=arcThrough({x:1,y:0},{x:0,y:1},{x:-1,y:0}),cw=arcThrough({x:1,y:0},{x:0,y:-1},{x:-1,y:0});point(ccw.center,{x:0,y:0});near(ccw.radius,1);near(ccw.sweep,180);near(cw.sweep,-180);assert.throws(()=>arcThrough({x:0,y:0},{x:1,y:0},{x:2,y:0}),/alineados/);
});
test('polilíneas y sombreados rechazan cruces y vértices repetidos',()=>{
 const e:Entity={id:'pl',type:'polyline',levelId:'ground',layerId:'drawing',points:square,closed:true};assert.ok(projectSchema.safeParse(project(e)).success);
 assert.equal(projectSchema.safeParse(project({...e,points:[square[0],square[2],square[1],square[3]]})).success,false);
 assert.equal(projectSchema.safeParse(project({...e,closed:false,points:[square[0],square[0],square[1]]})).success,false);
 assert.equal(validPolygon([{x:0,y:0},{x:2,y:0},{x:1,y:0},{x:1,y:1}]),false);
});
test('sombreado cóncavo recorta trazos y triangula su superficie sin rellenar el hueco exterior',()=>{
 const l=[{x:0,y:0},{x:3,y:0},{x:3,y:1},{x:1,y:1},{x:1,y:3},{x:0,y:3}];near(Math.abs(signedArea(l)),5);near(triangulate(l).reduce((sum,t)=>sum+Math.abs(signedArea(t)),0),5);
 for(const [a,b] of hatchStrokes(l,.2,30,true)){const m={x:(a.x+b.x)/2,y:(a.y+b.y)/2};assert.ok(insidePolygon(m,l)||distance(a,b)<1e-7);}
 assert.throws(()=>hatchStrokes([{x:0,y:0},{x:1000,y:0},{x:1000,y:1000},{x:0,y:1000}],.02,0),/denso/);
});
test('empalme tangente de 90 grados recorta ambas líneas en una sola operación',()=>{
 const p=project(line('a',{x:0,y:0},{x:4,y:0}),line('b',{x:0,y:0},{x:0,y:4}));const r=filletLines(p,'a',{x:3,y:0},'b',{x:0,y:3},1);const arc=r.project.entities[2];assert.ok(arc.type==='arc');point(arc.center,{x:1,y:1});near(arc.radius,1);near(Math.abs(arc.sweep),90);point(arcPoint(arc.center,arc.radius,arc.startAngle),{x:1,y:0});point(arcPoint(arc.center,arc.radius,arc.startAngle+arc.sweep),{x:0,y:1});assert.equal(p.entities.length,2);
 assert.throws(()=>filletLines(p,'a',{x:3,y:0},'b',{x:0,y:3},5),/radio/);
});
test('empalme protege capas bloqueadas y rechaza líneas paralelas',()=>{const p=project(line('a',{x:0,y:0},{x:4,y:0}),line('b',{x:0,y:2},{x:4,y:2}));assert.throws(()=>filletLines(p,'a',{x:2,y:0},'b',{x:2,y:2},.5),/paralelas/);p.layers.find(l=>l.id==='drawing')!.locked=true;assert.throws(()=>filletLines(p,'a',{x:2,y:0},'b',{x:2,y:2},.5),/bloqueada/);});
test('crear bloque, insertar con giro y escala, y descomponer conservan geometría',()=>{
 const p=project(line('a',{x:10,y:10},{x:12,y:10}),{id:'c',type:'circle',layerId:'drawing',levelId:'ground',center:{x:11,y:11},radius:.5});
 const made=createBlock(p,['a','c'],'Símbolo',{x:10,y:10});assert.equal(made.project.blocks.length,1);assert.equal(made.project.entities.length,1);assert.equal(p.entities.length,2);
 const inserted=insertBlock(made.project,made.project.blocks[0].id,{x:2,y:3},'ground',2,90),instance=inserted.project.entities[1];assert.ok(instance.type==='block');
 const expanded=explode(inserted.project,[instance.id]),l=expanded.project.entities.find(e=>e.type==='line');assert.ok(l?.type==='line');point(l.a,{x:2,y:3});point(l.b,{x:2,y:7});const c=expanded.project.entities.find(e=>e.type==='circle');assert.ok(c?.type==='circle');point(c.center,{x:0,y:5});near(c.radius,1);assert.equal(made.project.entities.length,1);
 assert.deepEqual(projectSchema.parse(JSON.parse(JSON.stringify(expanded.project))),expanded.project);
});
test('bloques rechazan referencias inexistentes, objetos arquitectónicos y nombres duplicados',()=>{
 const p=project(wall('w',{x:0,y:0},{x:5,y:0}));assert.throws(()=>createBlock(p,['w'],'Muro',{x:0,y:0}),/Excluye muros/);
 const made=createBlock(project(line('a',{x:0,y:0},{x:2,y:0})),['a'],'Uno',{x:0,y:0});const p2={...made.project,entities:[...made.project.entities,line('b',{x:0,y:2},{x:2,y:2})]};assert.throws(()=>createBlock(p2,['b'],'uno',{x:0,y:2}),/nombre/);assert.throws(()=>insertBlock(p,'missing',{x:0,y:0},'ground'),/biblioteca/);
});
test('mover, copiar, girar y reflejar los objetos nuevos conserva forma y referencias',()=>{
 const arc:Entity={id:'arc',type:'arc',levelId:'ground',layerId:'drawing',...arcThrough({x:1,y:0},{x:0,y:1},{x:-1,y:0})};const pl:Entity={id:'pl',type:'polyline',levelId:'ground',layerId:'drawing',points:square,closed:true};const p=project(arc,pl);
 const moved=translateSelection(p,['arc','pl'],3,4,true);assert.equal(moved.project.entities.length,4);const copy=moved.project.entities[2];assert.ok(copy.type==='arc');point(copy.center,{x:3,y:4});
 const mirrored=transformSelection(p,['arc','pl'],{kind:'mirror',a:{x:0,y:0},b:{x:10,y:0}});const ma=mirrored.project.entities[2];assert.ok(ma.type==='arc');near(ma.sweep,-180);
 const rotated=transformSelection(p,['pl'],{kind:'rotate',base:{x:0,y:0},angle:45});const rp=rotated.project.entities[1];assert.ok(rp.type==='polyline');near(Math.abs(signedArea(rp.points)),12);
});
test('transformar una instancia de bloque no altera su definición ni las otras instancias',()=>{
 const b=createBlock(project(line('a',{x:0,y:0},{x:2,y:0})),['a'],'L',{x:0,y:0});const r=transformSelection(b.project,b.ids,{kind:'mirror',a:{x:1,y:0},b:{x:1,y:2}});assert.deepEqual(r.project.blocks,b.project.blocks);assert.equal(r.project.entities.length,2);const es=expandEntities([r.project.entities[1]],r.project.blocks);assert.ok(es[0].type==='line');point(es[0].a,{x:2,y:0});point(es[0].b,{x:0,y:0});
});
test('SVG y DXF exportan arcos, polilíneas, sombreados y bloques descompuestos',()=>{
 const p=project({id:'a',type:'arc',layerId:'drawing',levelId:'ground',...arcThrough({x:1,y:0},{x:0,y:1},{x:-1,y:0})},{id:'p',type:'polyline',layerId:'drawing',levelId:'ground',points:square,closed:true},{id:'h',type:'hatch',layerId:'drawing',levelId:'ground',points:square,spacing:.2,angle:45,pattern:'solid'});
 const svg=svgDrawing(p,'ground'),dxf=toDxf(p,'ground');assert.match(svg,/<path/);for(const token of ['ARC','POLYLINE','SOLID','EOF'])assert.ok(dxf.includes(token));assert.equal(dxf.includes('NaN'),false);
 const b=createBlock(p,['a','p','h'],'Detalle',{x:0,y:0});assert.match(toDxf(b.project,'ground'),/ARC/);assert.ok(bounds(b.project.entities,b.project.blocks).maxX>=4);
});
test('unión de muros en L resuelve el vértice y conserva una sola silueta',()=>{
 const ws=[wall('a',{x:0,y:0},{x:4,y:0}),wall('b',{x:4,y:0},{x:4,y:3})],r=unionPolygons(wallFootprints(ws));assert.equal(r.loops.length,1);near(r.area,1.4);assert.ok(insidePolygon({x:4.05,y:-.05},r.loops[0]));assert.ok(!insidePolygon({x:3.8,y:.2},r.loops[0]));
});
test('unión en cruz elimina bordes interiores y descuenta el solapamiento',()=>{
 const ws=[wall('a',{x:-2,y:0},{x:2,y:0}),wall('b',{x:0,y:-2},{x:0,y:2})],r=unionPolygons(wallFootprints(ws));assert.equal(r.loops.length,1);near(r.area,1.56);assert.ok(r.edges.every(([a,b])=>!insidePolygon({x:(a.x+b.x)/2,y:(a.y+b.y)/2},[{x:-.09,y:-.09},{x:.09,y:-.09},{x:.09,y:.09},{x:-.09,y:.09}])));
});
test('unión en T, muros colineales y polígonos idénticos no duplican contornos',()=>{
 const t=unionPolygons(wallFootprints([wall('a',{x:0,y:0},{x:4,y:0}),wall('b',{x:2,y:0},{x:2,y:2})]));near(t.area,1.18);assert.equal(t.loops.length,1);
 const c=unionPolygons(wallFootprints([wall('a',{x:0,y:0},{x:3,y:0}),wall('b',{x:2,y:0},{x:5,y:0})]));near(c.area,1);assert.equal(c.loops.length,1);near(unionPolygons([square,square]).area,12);
});
test('unión de perímetro cerrado conserva el hueco de la habitación',()=>{
 const ws=square.map((a,i)=>wall(String(i),a,square[(i+1)%4])),r=unionPolygons(wallFootprints(ws));assert.equal(r.loops.length,2);assert.equal(r.loops.filter(l=>signedArea(l)>0).length,1);near(r.area,2.8);
});
test('malla de muros por alturas conserva vanos y volumen neto',()=>{
 const w=wall('w',{x:0,y:0},{x:10,y:0}),d:Entity={id:'d',type:'door',wallId:'w',levelId:'ground',layerId:'openings',t:.5,width:1,height:2,sill:0,flip:false};const slabs=wallSlabs([w],[w,d]);
 const volume=slabs.reduce((sum,s)=>sum+Math.abs(s.loops.reduce((a,p)=>a+signedArea(p),0))*(s.top-s.bottom),0);near(volume,5.6);assert.equal(slabs.length,2);assert.equal(slabs[0].loops.length,2);assert.equal(slabs[1].loops.length,1);
});
test('unión desactivada conserva geometrías independientes y el archivo original',()=>{
 const ws=[wall('a',{x:0,y:0},{x:4,y:0}),wall('b',{x:4,y:0},{x:4,y:3})],before=JSON.stringify(ws);assert.deepEqual(wallFootprints(ws,false),ws.map(wallPolygon));assert.equal(JSON.stringify(ws),before);
});
test('las instancias no pueden ocultar geometría fuera del rango admitido',()=>{
 const b=createBlock(project(line('a',{x:0,y:0},{x:200,y:0})),['a'],'Grande',{x:0,y:0});assert.throws(()=>insertBlock(b.project,b.project.blocks[0].id,{x:0,y:0},'ground',1000),/límites/);
 const invalid={...b.project,blocks:[{...b.project.blocks[0],entities:[line('zero',{x:0,y:0},{x:0,y:0})]}]};assert.equal(projectSchema.safeParse(invalid).success,false);
});
test('la barra de escala mantiene una longitud física coherente con el zoom',()=>{
 for(const pixelsPerMeter of [2,5,45,300,1500]){const meters=scaleBarLength(pixelsPerMeter),width=meters*pixelsPerMeter;assert.ok(width>=18&&width<=90.000001);assert.ok(meters>0);}
 near(scaleBarLength(45),2);near(scaleBarLength(2),20);
});
