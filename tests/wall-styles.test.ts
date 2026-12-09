import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,projectSchema,type Project,type Wall,type Point} from '../shared/model';
import {newWallStyle,saveWallStyle,assignWallStyle,duplicateWallStyle,wallStyleSchema,wallSkins,styleThickness} from '../shared/wallStyles';
import {wallMaterialPlan,wallMaterialSlabs,wallMaterialOpeningPlan,materialTakeoff,loopRegions} from '../shared/wallMaterials';
import {takeoff,priceRows} from '../shared/construction';
import {regionSolid} from '../shared/polygons';
import {insidePolygon,unionPolygons,wallFootprints} from '../shared/wallJoin';
import {transformSelection} from '../shared/cad';
import {grips} from '../shared/grips';
import {deriveView,newDerivedView,viewportForView} from '../shared/derivedViews';
import {signedArea} from '../shared/shapeMath';
import {svgDrawing,toDxf} from '../src/exporters';
import {svgDerivedView} from '../src/DerivedViewDrawing';
import {newSheet,LayoutEditor} from '../src/LayoutEditor';
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const wall=(id='w',a={x:0,y:0},b={x:6,y:0},thickness=.18):Wall=>({id,type:'wall',levelId:'ground',layerId:'walls',a,b,thickness,height:3});
function fixture(walls=[wall()]){const p=newProject();p.entities=walls;const s=newWallStyle();s.id='style';s.name='Muro 18';return assignWallStyle(saveWallStyle(p,s),walls.map(w=>w.id),s.id);}
const total=(p:Project)=>materialTakeoff(p).reduce((n,r)=>n+r.volume,0);
const area=(loops:Point[][])=>Math.abs(loops.reduce((n,r)=>n+signedArea(r),0));

test('legacy walls remain editable single-layer walls with unchanged JSON and net quantities',()=>{
 const p=newProject();p.entities=[wall('old',undefined,undefined,.2)];const parsed=projectSchema.parse(JSON.parse(JSON.stringify(p)));assert.deepEqual(parsed,p);assert.equal(parsed.wallStyles,undefined);assert.equal(wallSkins(p,p.entities[0] as Wall).length,1);near(total(p),3.6);near(total(p),takeoff(p).wallVolume);assert.ok(grips(p,'old').some(g=>g.key==='thickness'));assert.ok(!svgDrawing(p,'ground').includes('data-wall-material'));
});

test('style edits are atomic snapshots for undo/redo; duplicate, assignment and detachment preserve references',()=>{
 const p=fixture([wall('a'),wall('b',{x:0,y:4},{x:6,y:4})]),before=JSON.stringify(p),style=p.wallStyles![0];
 const changed=saveWallStyle(p,{...style,layers:style.layers.map((l,i)=>({...l,thickness:i===1?.2:l.thickness}))});assert.equal(JSON.stringify(p),before);assert.ok(changed.entities.every(e=>e.type==='wall'&&Math.abs(e.thickness-.23)<1e-9));
 const history=[p,changed],undo=projectSchema.parse(JSON.parse(JSON.stringify(history[0]))),redo=projectSchema.parse(JSON.parse(JSON.stringify(history[1])));near(total(undo),6.48);near(total(redo),8.28);
 const copy=duplicateWallStyle(style);assert.notEqual(copy.id,style.id);assert.notEqual(copy.layers[0].id,style.layers[0].id);copy.layers[0].name='Independiente';assert.notEqual(copy.layers[0].name,style.layers[0].name);
 const assigned=assignWallStyle(saveWallStyle(changed,copy),['a'],copy.id);assert.equal((assigned.entities[0] as Wall).styleId,copy.id);const detached=assignWallStyle(assigned,['a']);assert.equal((detached.entities[0] as Wall).styleId,undefined);near((detached.entities[0] as Wall).thickness,.18);assert.equal(wallSkins(detached,detached.entities[0] as Wall).length,1);
 assert.ok(!grips(p,'a').some(g=>g.key==='thickness'));assert.deepEqual(projectSchema.parse(JSON.parse(JSON.stringify(changed))),changed);
});

test('rejects invalid skins, totals, duplicate names and IDs, missing styles and inconsistent cached thickness',()=>{
 const p=fixture(),s=p.wallStyles![0];for(const layers of [[],[{...s.layers[0],thickness:0}],s.layers.map(l=>({...l,thickness:1})),[{...s.layers[0],color:'red'}],[s.layers[0],s.layers[0]],[{...s.layers[0],thickness:NaN}],[{...s.layers[0],material:' '}]] )assert.equal(wallStyleSchema.safeParse({...s,layers}).success,false);
 assert.equal(projectSchema.safeParse({...p,wallStyles:[]}).success,false);assert.equal(projectSchema.safeParse({...p,entities:[{...p.entities[0],thickness:.5}]}).success,false);assert.throws(()=>saveWallStyle(p,{...duplicateWallStyle(s),name:s.name.toUpperCase()}));assert.throws(()=>assignWallStyle(p,['w'],'missing'));
 const locked={...p,layers:p.layers.map(l=>({...l,locked:l.id==='walls'}))};assert.throws(()=>saveWallStyle(locked,s));assert.throws(()=>assignWallStyle(locked,['w']));
 const withOpening={...p,entities:[...p.entities,{id:'d',type:'door' as const,wallId:'w',levelId:'ground',layerId:'openings',t:.5,width:1,height:2,sill:0,flip:false}],layers:p.layers.map(l=>({...l,locked:l.id==='openings'}))};assert.throws(()=>saveWallStyle(withOpening,s));
});

test('L, T, cross, coincident and oblique encounters partition the existing united volume without material overlap',()=>{
 const cases=[[wall('a'),wall('b',{x:6,y:0},{x:6,y:4})],[wall('a'),wall('b',{x:3,y:0},{x:3,y:4})],[wall('a'),wall('b',{x:3,y:-2},{x:3,y:2})],[wall('a'),wall('b')],[wall('a'),wall('b',{x:6,y:0},{x:8,y:3})]];
 for(const walls of cases){const p=fixture(walls),regions=wallMaterialPlan(p,p.entities as Wall[]),union=unionPolygons(wallFootprints(p.entities as Wall[]));near(regions.reduce((n,r)=>n+r.area,0),union.area);near(total(p),takeoff(p).wallVolume);assert.deepEqual(materialTakeoff({...p,entities:[...p.entities].reverse()}),materialTakeoff(p));
  for(let x=-.23;x<8;x+=.137)for(let y=-2.23;y<4;y+=.139){const q={x,y},count=regions.filter(r=>r.loops.reduce((n,loop)=>n+(insidePolygon(q,loop)?(signedArea(loop)<0?1:-1):0),0)>0).length;assert.ok(count<=1,'two materials own the same point');}
 }
});

test('doors and windows remove their measured void through every skin and keep lintels and sills',()=>{
 const p=fixture();p.entities.push({id:'d',type:'door',wallId:'w',levelId:'ground',layerId:'openings',t:.25,width:1,height:2,sill:0,flip:false},{id:'v',type:'window',wallId:'w',levelId:'ground',layerId:'openings',t:.7,width:1.2,height:1,sill:1,flip:false});
 const quantities=materialTakeoff(p);near(quantities.find(r=>r.material==='Aplanado')!.volume,(18-2-1.2)*.03);near(quantities.find(r=>r.material==='Mampostería')!.volume,(18-2-1.2)*.15);near(total(p),takeoff(p).wallVolume);
 const slabs=wallMaterialSlabs(p,p.entities.filter((e):e is Wall=>e.type==='wall'));assert.deepEqual(slabs.map(s=>[s.bottom,s.top]),[[0,1],[1,2],[2,3]]);
 let volume=0;for(const slab of slabs)for(const r of slab.regions)for(const region of loopRegions(r.loops)){const triangles=regionSolid(region,slab.bottom,slab.top-slab.bottom);for(const [a,b,c] of triangles)volume+=(a.x*(b.y*c.z-b.z*c.y)+a.y*(b.z*c.x-b.x*c.z)+a.z*(b.x*c.y-b.y*c.x))/6;}
 near(Math.abs(volume),total(p));near(wallMaterialOpeningPlan(p,[p.entities[0] as Wall]).reduce((n,r)=>n+r.area,0),(6-2.2)*.18);
});

test('different style thicknesses, upper levels and legacy neighbours retain net totals',()=>{
 let p=fixture([wall('a'),wall('b',{x:3,y:0},{x:3,y:4})]);const s=duplicateWallStyle(p.wallStyles![0]);s.layers[1].thickness=.3;p=assignWallStyle(saveWallStyle(p,s),['b'],s.id);p.levels.push({id:'upper',name:'Alta',elevation:4,height:3});p.entities.push({...wall('old'),levelId:'upper'});near(total(p),takeoff(p).wallVolume);assert.ok(materialTakeoff(p).some(r=>r.material==='Muro genérico'));p.joinWalls=false;near(total(p),takeoff(p).wallVolume);
});

test('mirror reverses physical skin order; scaling styled walls keeps the reusable style thickness',()=>{
 const p=fixture(),s=p.wallStyles![0];s.layers[0].material='Izquierda';s.layers[2].material='Derecha';const mirrored=transformSelection(p,['w'],{kind:'mirror',a:{x:0,y:0},b:{x:6,y:0}}),w=mirrored.project.entities.find(e=>e.id===mirrored.ids[0]) as Wall;assert.equal(w.styleFlipped,true);assert.equal(wallSkins(mirrored.project,w)[0].material,'Derecha');near(total(mirrored.project),total(p));
 const scaled=transformSelection(p,['w'],{kind:'scale',base:{x:0,y:0},factor:2}).project;near((scaled.entities[0] as Wall).thickness,styleThickness(s));near(total(scaled),total(p)*2);
});

test('material budget uses net cubic metres, factor and waste, with no duplicate joined quantities',()=>{
 const p=fixture();p.costRows=[{id:'cost',name:'Núcleo',source:'wallMaterial',material:'Mampostería',manual:0,factor:10,waste:10,price:100,labor:50,unit:'unidad'}];const row=priceRows(p)[0];near(row.quantity,2.7*11);near(row.materials,2970);near(row.laborTotal,1350);assert.equal(projectSchema.safeParse({...p,costRows:[{...p.costRows[0],material:undefined}]}).success,false);near(priceRows({...p,costRows:[{...p.costRows[0],material:'Ausente'}]})[0].quantity,0);
});

test('plan, section, facade, layout and SVG keep appearance and update after style changes; DXF emits layer boundaries',()=>{
 const p=fixture(),v={...newDerivedView(p),a:{x:3,y:-1},b:{x:3,y:1},depth:4};p.views=[v];const cut=deriveView(p,v).shapes.filter(s=>s.kind==='wall');assert.equal(cut.length,2);near(cut.reduce((n,s)=>n+area(s.cut),0),.18*3);assert.ok(cut.every(s=>s.material&&s.color));
 assert.ok(deriveView(p,{...v,kind:'elevation'}).shapes.every(s=>!s.cut.length));const svg=svgDrawing(p,'ground');assert.match(svg,/data-wall-material="Aplanado"/);assert.match(svg,/#bf8264/);assert.match(svg,/patternTransform/);assert.match(svgDerivedView(p,v),/data-material="Mampostería"/);
 const sheet=newSheet(p,'ground');sheet.viewport=viewportForView(p,v,sheet.viewport);p.sheets=[sheet];assert.match(renderToStaticMarkup(createElement(LayoutEditor,{project:p,sheet,update:()=>{},remove:()=>{}})),/data-material="Mampostería"/);const changed=saveWallStyle(p,{...p.wallStyles![0],layers:p.wallStyles![0].layers.map(l=>({...l,thickness:l.thickness*2}))});near(deriveView(changed,v).shapes.filter(s=>s.kind==='wall').reduce((n,s)=>n+area(s.cut),0),.36*3);assert.notEqual(svgDrawing(changed,'ground'),svg);
 const dxf=toDxf(p,'ground');assert.match(dxf,/Mamposteria/);assert.match(dxf,/LINE/);assert.ok(!dxf.includes('NaN'));assert.ok(!dxf.includes('WALLSTYLE'));
});
