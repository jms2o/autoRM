import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {newProject,projectSchema,type Project,type Wall,type Opening} from '../shared/model';
import {newOpeningStyle,saveOpeningStyle,assignOpeningStyle,duplicateOpeningStyle,openingStyleSchema,openingIdentifier} from '../shared/openingStyles';
import {openingParts,openingSwingArcs} from '../shared/openingGeometry';
import {openingRows,schedulePage} from '../shared/openingSchedule';
import {newWallStyle,saveWallStyle,assignWallStyle} from '../shared/wallStyles';
import {materialTakeoff,wallMaterialSlabs} from '../shared/wallMaterials';
import {takeoff,priceRows} from '../shared/construction';
import {transformSelection,transformPoint} from '../shared/cad';
import {translateSelection} from '../shared/selection';
import {deriveView,newDerivedView} from '../shared/derivedViews';
import {newSheet,LayoutEditor} from '../src/LayoutEditor';
import {PaperOpeningSchedule} from '../src/PaperDocumentation';
import {svgDerivedView} from '../src/DerivedViewDrawing';
import {svgDrawing,toDxf} from '../src/exporters';
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const wall:Wall={id:'wall',type:'wall',levelId:'ground',layerId:'walls',a:{x:0,y:0},b:{x:10,y:0},height:3,thickness:.18};
const door:Opening={id:'d',type:'door',wallId:'wall',levelId:'ground',layerId:'openings',t:.25,width:.9,height:2.1,sill:0,flip:false};
const window:Opening={...door,id:'v',type:'window',t:.7,width:1.2,height:1.2,sill:1};
function fixture(){let p=newProject();p.entities=[wall,door,window];for(const kind of ['door','window'] as const){const s=newOpeningStyle(kind);s.id=kind;s.name=kind;p=assignOpeningStyle(saveOpeningStyle(p,s),[kind==='door'?'d':'v'],s.id);}return p;}
const opening=(p:Project,id='d')=>p.entities.find(e=>e.id===id) as Opening;
const volume=(p:Project)=>materialTakeoff(p).reduce((n,m)=>n+m.volume,0);

test('legacy openings preserve native documents, quantities and symbols without synthesized styles',()=>{
 const p=newProject();p.entities=[wall,door,window];const before=JSON.stringify(p),restored=projectSchema.parse(JSON.parse(before));assert.deepEqual(restored,p);assert.equal(restored.openingStyles,undefined);assert.deepEqual(openingParts(p,door,wall),[]);assert.equal(takeoff(p).doors,1);assert.equal(takeoff(p).windows,1);assert.ok(!svgDrawing(p,'ground').includes('data-opening-style'));assert.equal(openingRows(p,'ground').reduce((n,r)=>n+r.count,0),2);assert.equal(JSON.stringify(p),before);
});

test('appearance updates are shared, dimensions are instance values unless explicitly applied, and copies are independent',()=>{
 const p=fixture(),s=p.openingStyles![0],before=JSON.stringify(p),edited={...s,frame:{...s.frame,width:.08},defaults:{...s.defaults,width:1.3}};
 const next=saveOpeningStyle(p,edited);near(opening(next).width,.9);near(opening(next).openRatio!,1);assert.notDeepEqual(openingParts(next,opening(next),wall),openingParts(p,opening(p),wall));near(opening(saveOpeningStyle(p,edited,true)).width,1.3);assert.equal(JSON.stringify(p),before);
 const duplicate=duplicateOpeningStyle(s);duplicate.frame.material.name='Independiente';assert.notEqual(duplicate.id,s.id);assert.notEqual(duplicate.frame.material.name,s.frame.material.name);const assigned=assignOpeningStyle(saveOpeningStyle(p,duplicate),['d'],duplicate.id,true);assert.equal(opening(assigned).styleId,duplicate.id);assert.equal(opening(assignOpeningStyle(assigned,['d'])).styleId,undefined);
 assert.deepEqual(projectSchema.parse(JSON.parse(JSON.stringify(next))),next);
});

test('style changes reject close neighbours, ends and host heights atomically; undo/redo snapshots retain all data',()=>{
 const p=fixture();p.entities.push({...door,id:'d2',t:.35});assert.ok(projectSchema.safeParse(p).success);const before=JSON.stringify(p),s=p.openingStyles![0];assert.throws(()=>saveOpeningStyle(p,{...s,defaults:{...s.defaults,width:2}},true),/superpuestas/);assert.throws(()=>saveOpeningStyle(p,{...s,defaults:{...s.defaults,height:4}},true),/altura/);assert.equal(JSON.stringify(p),before);
 const end={...p,entities:p.entities.map(e=>e.id==='d'?{...door,t:.045,styleId:'door'}:e)};assert.throws(()=>saveOpeningStyle(end,{...s,defaults:{...s.defaults,width:1.2}},true),/sobrepasa/);
 const next=saveOpeningStyle(p,{...s,panels:{...s.panels,material:{name:'Roble',color:'#a67c52'}}});const history=[p,next],undo=projectSchema.parse(JSON.parse(JSON.stringify(history[0]))),redo=projectSchema.parse(JSON.parse(JSON.stringify(history[1])));assert.equal(openingRows(undo,'ground')[0].material.includes('Roble'),false);assert.ok(openingRows(redo,'ground').some(r=>r.material.includes('Roble')));
});

test('validates style type, frame fit, finite geometry, counts, unique references and locked layers',()=>{
 const p=fixture(),s=p.openingStyles![0];for(const patch of [{panels:{...s.panels,count:0}},{panels:{...s.panels,count:3}},{frame:{...s.frame,width:Infinity}},{frame:{...s.frame,width:.2},defaults:{...s.defaults,width:.2}},{operation:'fixed'},{defaults:{...s.defaults,sill:1}}])assert.equal(openingStyleSchema.safeParse({...s,...patch}).success,false);
 assert.throws(()=>assignOpeningStyle(p,['d'],'window'));assert.throws(()=>assignOpeningStyle(p,['d'],'absent'));assert.throws(()=>saveOpeningStyle(p,{...duplicateOpeningStyle(s),name:s.name.toUpperCase()}));assert.equal(projectSchema.safeParse({...p,openingStyles:[]}).success,false);assert.equal(projectSchema.safeParse({...p,entities:p.entities.map(e=>e.id==='d'?{...e,styleId:'window'}:e)}).success,false);
 for(const layer of ['walls','openings']){const locked={...p,layers:p.layers.map(l=>({...l,locked:l.id===layer}))};assert.throws(()=>assignOpeningStyle(locked,['d']));assert.throws(()=>saveOpeningStyle(locked,s));}
 const tiny={...p,entities:p.entities.map(e=>e.id==='v'?{...e,width:.2}:e)};assert.equal(projectSchema.safeParse(tiny).success,false);
});

test('panel geometry, closed frames and opening states distinguish hinged, sliding and fixed products',()=>{
 const p=fixture(),o=opening(p),base=openingParts(p,{...o,openRatio:0},wall);assert.equal(base.filter(p=>p.role==='frame').length,3);assert.equal(base.filter(p=>p.role==='panel').length,1);const opened=openingParts(p,{...o,openRatio:1},wall);assert.ok(Math.max(...opened.find(p=>p.role==='panel')!.plan.map(p=>p.y))>.7);assert.ok(base.flatMap(p=>p.plan).every(p=>Math.abs(p.y)<=.06+1e-8));assert.equal(openingSwingArcs(p,{...o,openRatio:0},wall).length,0);
 const vs=p.openingStyles![1],vo=opening(p,'v'),sliding=openingParts(p,{...vo,openRatio:1},wall),closed=openingParts(p,{...vo,openRatio:0},wall);assert.notDeepEqual(sliding.filter(p=>p.role==='panel').map(p=>p.plan),closed.filter(p=>p.role==='panel').map(p=>p.plan));assert.equal(closed.filter(p=>p.role==='frame').length,4);assert.equal(closed.filter(p=>p.glass).length,2);
 const fixed=saveOpeningStyle(p,{...vs,operation:'fixed',panels:{...vs.panels,count:3}});assert.equal(openingParts(fixed,vo,wall).filter(p=>p.role==='frame').length,6);assert.deepEqual(openingParts(fixed,{...vo,openRatio:0},wall),openingParts(fixed,{...vo,openRatio:1},wall));
 const double=saveOpeningStyle(p,{...p.openingStyles![0],panels:{...p.openingStyles![0].panels,count:2}});const leaves=openingParts(double,{...o,openRatio:0},wall).filter(p=>p.role==='panel');near(Math.max(...leaves[0].plan.map(p=>p.x)),Math.min(...leaves[1].plan.map(p=>p.x)));
 for(const part of opened)assert.ok(part.triangles.flat().every(v=>Number.isFinite(v.x+v.y+v.z)));
});

test('flip, hand, mirror and arbitrary host rotation transform actual panel vertices consistently',()=>{
 const p=fixture(),o={...opening(p),openRatio:.7},original=openingParts(p,o,wall).flatMap(p=>p.triangles.flat());const flipped=openingParts(p,{...o,flip:true},wall).flatMap(p=>p.triangles.flat());const keys=(vertices:typeof original)=>[...new Set(vertices.map(v=>[v.x,v.y,v.z].map(n=>Math.round(n*1e6)/1e6||0).join(',')))].sort();assert.deepEqual(keys(flipped),keys(original.map(v=>({...v,y:-v.y}))));
 assert.notDeepEqual(openingParts(p,{...o,hand:'right'},wall),openingParts(p,o,wall));p.entities=p.entities.map(e=>e.id==='d'?o:e);
 const transform={kind:'rotate' as const,base:{x:0,y:0},angle:37},rotated=transformSelection(p,['wall'],transform).project,rw=rotated.entities.find(e=>e.id==='wall') as Wall,vertices=openingParts(rotated,opening(rotated),rw).flatMap(p=>p.triangles.flat());original.forEach((a,i)=>{const b=transformPoint(a,transform);near(vertices[i].x,b.x);near(vertices[i].y,b.y);near(vertices[i].z,a.z);});
 const mirrored=transformSelection(p,['wall'],{kind:'mirror',a:{x:0,y:0},b:{x:10,y:0}});const mw=mirrored.project.entities.find(e=>e.type==='wall'&&mirrored.ids.includes(e.id)) as Wall,mo=mirrored.project.entities.find(e=>(e.type==='door')&&'wallId'in e&&e.wallId===mw.id) as Opening;assert.equal(mo.styleId,o.styleId);assert.equal(mo.flip,true);assert.equal(mo.openRatio,.7);const mv=openingParts(mirrored.project,mo,mw).flatMap(p=>p.triangles.flat());assert.deepEqual(keys(mv),keys(original.map(v=>({...v,y:-v.y}))));
});

test('compound joined walls retain every skin void and net quantities when product appearance or orientation changes',()=>{
 let p=fixture();p.entities.push({...wall,id:'cross',a:{x:5,y:-2},b:{x:5,y:3}});const ws=newWallStyle();p=assignWallStyle(saveWallStyle(p,ws),['wall','cross'],ws.id);const before=volume(p);near(before,takeoff(p).wallVolume);p=saveOpeningStyle(p,{...p.openingStyles![0],frame:{...p.openingStyles![0].frame,width:.08}});near(volume(p),before);p.entities=p.entities.map(e=>e.id==='d'?{...opening(p),flip:true,hand:'right',openRatio:.3}:e);near(volume(p),before);
 const host=p.entities[0] as Wall,isolated={...p,entities:p.entities.filter(e=>e.id!=='cross')},q=materialTakeoff(isolated);near(q.find(r=>r.material==='Mampostería')!.volume,(30-.9*2.1-1.2*1.2)*.15);assert.ok(wallMaterialSlabs(p,[host]).length>=3);assert.equal(takeoff(p).doors,1);assert.equal(takeoff(p).windows,1);
 p.costRows=[{id:'r',name:'Puertas',source:'doors',manual:0,factor:1,waste:0,price:100,labor:10,unit:'pza'}];near(priceRows(p)[0].quantity,1);const copied=translateSelection(p,['wall'],0,10,true).project;assert.equal(takeoff(copied).doors,2);assert.equal(openingRows(copied,'ground').find(r=>r.type==='door')!.count,2);
});

test('schedule groups product marks with actual sizes, follows style/material changes and independently selects levels',()=>{
 const p=fixture();p.entities.push({...opening(p),id:'d2',t:.4});p.levels.push({id:'up',name:'PA',height:3,elevation:3});p.entities.push({...wall,id:'upper',levelId:'up'},{...door,id:'upper-door',wallId:'upper',levelId:'up',tag:'P-PA'});const rows=openingRows(p,'ground');assert.equal(rows.find(r=>r.type==='door')!.count,2);assert.ok(rows.every(r=>r.identifier&&r.style&&r.material));const sheet=newSheet(p,'ground');sheet.marks=[{id:'note',type:'text',x:15,y:190,text:'Anotación conservada',size:4}];sheet.openingSchedule={enabled:true,x:280,y:15,levelId:'up'};p.sheets=[sheet];assert.equal(schedulePage(p,sheet).items.length,1);assert.equal(schedulePage(p,sheet).items[0].row.identifier,'P-PA');assert.ok(projectSchema.safeParse(p).success);
 const svg=renderToStaticMarkup(createElement(PaperOpeningSchedule,{project:p,sheet,w:420,h:297}));assert.match(svg,/P-PA/);assert.match(svg,/PA/);assert.ok(!svg.includes('Madera'));const layout=renderToStaticMarkup(createElement(LayoutEditor,{project:p,sheet,update:()=>{},remove:()=>{}}));assert.match(layout,/Anotación conservada/);assert.equal(projectSchema.safeParse({...p,sheets:[{...sheet,openingSchedule:{...sheet.openingSchedule,levelId:'missing'}}]}).success,false);
 const changed=saveOpeningStyle(p,{...p.openingStyles![0],name:'Roble nuevo',panels:{...p.openingStyles![0].panels,material:{name:'Roble',color:'#aa7755'}}});assert.ok(openingRows(changed,'ground').some(r=>r.style==='Roble nuevo'&&r.material.includes('Roble')));assert.equal(openingRows(p,'ground').some(r=>r.material.includes('Roble')),false);assert.deepEqual(projectSchema.parse(JSON.parse(JSON.stringify(p))).sheets,p.sheets);
});

test('schedule pagination never drops rows and safely clamps old positions and page indices',()=>{
 const p=newProject();for(let i=0;i<60;i++){p.entities.push({...wall,id:'w'+i,a:{x:0,y:i},b:{x:10,y:i}},{...door,id:'d'+i,wallId:'w'+i,tag:'P-'+i});}const sheet=newSheet(p,'ground');sheet.openingSchedule={enabled:true,x:280,y:190,page:20000};const data=schedulePage(p,sheet);assert.ok(data.pages>1);let rows=0;for(let page=0;page<data.pages;page++){sheet.openingSchedule.page=page;const d=schedulePage(p,sheet);rows+=d.items.length;assert.ok(d.height<=175);const svg=renderToStaticMarkup(createElement(PaperOpeningSchedule,{project:p,sheet,w:297,h:210}));assert.ok(!svg.includes('NaN'));}assert.equal(rows,60);assert.equal(data.page,data.pages-1);
});

test('plan, 3D-derived cuts and facade profiles update from the same parts; SVG/layout retain data and DXF is geometry only',()=>{
 const p=fixture(),v={...newDerivedView(p),a:{x:-1,y:0},b:{x:11,y:0},depth:4};p.views=[v];assert.match(svgDrawing(p,'ground'),/data-opening-style="door"/);assert.match(svgDrawing(p,'ground'),/data-opening-part="frame"/);const parts=deriveView(p,v).shapes.filter(s=>s.id.startsWith('v-'));assert.ok(parts.some(s=>s.cut.length));assert.ok(parts.some(s=>s.material==='Aluminio'));const facade=deriveView(p,{...v,kind:'elevation'});assert.ok(facade.shapes.filter(s=>s.id.startsWith('v-')).every(s=>!s.cut.length));
 const changed=saveOpeningStyle(p,{...p.openingStyles![1],frame:{...p.openingStyles![1].frame,width:.08}});assert.notEqual(svgDerivedView(p,v),svgDerivedView(changed,v));const dxf=toDxf(p,'ground');assert.match(dxf,/LINE/);assert.match(dxf,new RegExp(openingIdentifier(p,opening(p))));assert.ok(!dxf.includes('openingStyles'));assert.ok(!dxf.includes('NaN'));
});
