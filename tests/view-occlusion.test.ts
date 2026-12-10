import {execFileSync} from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {newProject,projectSchema,type Project,type DerivedView,type Point,type Wall} from '../shared/model';
import {deriveView,newDerivedView} from '../shared/derivedViews';
import {resolveOcclusion,type ProjectionSolid} from '../shared/viewOcclusion';
import {signedArea} from '../shared/shapeMath';
import {insidePolygon} from '../shared/wallJoin';
import {newWallStyle,saveWallStyle,assignWallStyle} from '../shared/wallStyles';
import {newOpeningStyle,saveOpeningStyle,assignOpeningStyle} from '../shared/openingStyles';
import {svgDerivedView} from '../src/DerivedViewDrawing';
import {LayoutEditor,newSheet} from '../src/LayoutEditor';
import type {Component} from '../shared/construction';
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-5,`${a} != ${b}`);
const area=(loops:Point[][])=>Math.abs(loops.reduce((n,p)=>n+signedArea(p),0));
const contains=(loops:Point[][],p:Point)=>loops.reduce((n,r)=>n+(insidePolygon(p,r)?(signedArea(r)<0?1:-1):0),0)>0;
const box=(id:string,x:number,y:number,width=2,height=3):Component=>({id,name:id,levelId:'ground',kind:'column',x,y,z:0,width,depth:1,height,angle:0});
const view=(p:Project):DerivedView=>({...newDerivedView(p),a:{x:0,y:0},b:{x:10,y:0},depth:20,kind:'elevation',showLabels:false,showLevels:false});
const shape=(p:Project,v:DerivedView,id:string)=>deriveView(p,v).shapes.find(s=>s.id===id)!;
const wall:Wall={id:'wall',type:'wall',levelId:'ground',layerId:'walls',a:{x:1,y:2},b:{x:9,y:2},height:3,thickness:.18};

test('front solid clips only overlapping portions of a deeper surface and divides visible/hidden edges',()=>{
 const p=newProject();p.components=[box('near',5,2),box('far',5,5,4)];const v=view(p),r=deriveView(p,v);assert.equal(r.warning,undefined);near(area(r.shapes[0].projected),6);near(area(r.shapes[1].projected),6);const far=r.shapes[1];assert.equal(contains(far.projected,{x:5,y:1}),false);assert.equal(contains(far.projected,{x:3.5,y:1}),true);assert.ok(far.hiddenEdges.some(([a,b])=>Math.abs(a.y)<1e-6&&Math.abs(b.y)<1e-6&&Math.abs(a.x-b.x)>1.9));assert.ok(far.visibleEdges.every(([a,b])=>!((a.x+b.x)/2>4.01&&(a.x+b.x)/2<5.99)));
 p.components[0].width=5;near(area(shape(p,v,'far').projected),0);assert.ok(shape(p,v,'far').hiddenEdges.length);p.components[0].x=20;near(area(shape(p,v,'far').projected),12);
});

test('depth crossings on sloped planar faces split visibility geometrically instead of sorting entire objects',()=>{
 const quad=(id:string,d:(x:number)=>number):ProjectionSolid=>({id,caps:[],parts:[[[{x:0,y:0,d:d(0)},{x:4,y:0,d:d(4)},{x:4,y:2,d:d(4)}],[{x:0,y:0,d:d(0)},{x:4,y:2,d:d(4)},{x:0,y:2,d:d(0)}]]]});
 const r=resolveOcclusion([quad('slope',x=>1+x),quad('flat',()=>3)],4,10,false);assert.equal(r.warning,undefined);const sum=(id:string)=>area(r.projected.get(id)||[]);near(sum('slope'),4);near(sum('flat'),4);assert.ok(r.visibleEdges.get('slope')!.some(([a,b])=>Math.min(a.x,b.x)<1));
});

test('direction, near clipping and depth limit participate in occlusion and caps close clipped solids',()=>{
 const p=newProject();p.components=[box('near',5,2),box('far',5,5,4),box('behind',5,-3)];const v=view(p);assert.equal(deriveView(p,{...v,depth:3}).shapes.some(s=>s.id==='far'),false);assert.deepEqual(deriveView(p,{...v,direction:'right'}).shapes.map(s=>s.id),['behind']);
 p.components=[box('straddle',5,0,2),box('far',5,3,4)];near(area(shape(p,v,'straddle').projected),6);near(area(shape(p,v,'far').projected),6);const section={...v,kind:'section' as const};near(area(shape(p,section,'straddle').cut),6);
});

test('wall openings expose deeper geometry while closed panels occlude it; compound cut patterns remain',()=>{
 let p=newProject();p.entities=[wall,{id:'door',type:'door',wallId:wall.id,levelId:'ground',layerId:'openings',t:.5,width:2,height:2.2,sill:0,flip:false}];p.components=[box('behind-door',5,5,2,2)];const ws=newWallStyle();p=assignWallStyle(saveWallStyle(p,ws),['wall'],ws.id);const style=newOpeningStyle('door');style.defaults.width=2;p=assignOpeningStyle(saveOpeningStyle(p,style),['door'],style.id);const v=view(p);
 // Default styled door is open through 90 degrees: a rear object is visible in its free aperture.
 assert.ok(area(shape(p,v,'behind-door').projected)>3.5);p.entities=p.entities.map(e=>e.id==='door'?{...e,openRatio:0}:e);near(area(shape(p,v,'behind-door').projected),0);p.entities=p.entities.map(e=>e.id==='door'?{...e,openRatio:1}:e);
 const cut={...v,a:{x:5,y:0},b:{x:5,y:4},kind:'section' as const};const svg=svgDerivedView(p,cut);assert.match(svg,/data-material="Mampostería"/);assert.match(svg,/patternTransform/);assert.ok(!svg.includes('NaN'));
});

test('slab holes and concavity remain transparent to sight rays, including inclined and upper level geometry',()=>{
 const p=newProject();p.levels.push({id:'upper',name:'Alta',elevation:4,height:3});p.entities=[{id:'slab',type:'polygonSlab',name:'Patio',levelId:'ground',layerId:'drawing',points:[{x:1,y:1},{x:9,y:1},{x:9,y:5},{x:1,y:5}],holes:[[{x:3,y:2},{x:7,y:2},{x:7,y:4},{x:3,y:4}]],z:1,thickness:.3}];p.components=[{...box('rear',5,3.5,8,.3),z:1,depth:.5},{...box('up',5,7,8,1),levelId:'upper'},{...box('ramp',5,6,3,.8),kind:'ramp',depth:4,thickness:.15,angle:25}];
 // Horizontal sight cannot see through the front rim of the hole; a cut inside it can see an object inside the void before its rear rim.
 const v={...view(p),a:{x:0,y:3},b:{x:10,y:3},kind:'section' as const},r=deriveView(p,v);assert.equal(r.warning,undefined);assert.ok(area(r.shapes.find(s=>s.id==='rear')!.projected)>0);assert.ok(r.shapes.find(s=>s.id==='up')!.projected.flat().every(p=>p.y>=4));const noHole={...p,entities:p.entities.map(e=>e.id==='slab'?{...e,holes:[]}:e)};near(area(shape(noHole,v,'rear').projected),0);assert.ok(area(shape(p,v,'rear').projected)>area(shape(noHole,v,'rear').projected));
});

test('hidden layers and level filters remove both drawings and occluders; ties are stable under entity reordering',()=>{
 const p=newProject();p.entities=[wall];p.components=[box('rear',5,5)];const v=view(p);near(area(shape(p,v,'rear').projected),0);p.layers.find(l=>l.id==='walls')!.visible=false;near(area(shape(p,v,'rear').projected),6);
 p.components=[box('b',5,2),box('a',5,2)];const first=deriveView(p,v);near(area(first.shapes.find(s=>s.id==='a')!.projected),6);near(area(first.shapes.find(s=>s.id==='b')!.projected),0);p.components.reverse();const second=deriveView(p,v);for(const id of ['a','b'])assert.deepEqual(first.shapes.find(s=>s.id===id),second.shapes.find(s=>s.id===id));
 p.levels.push({id:'upper',name:'PA',elevation:0,height:3});p.components[0].levelId='upper';const filtered=deriveView(p,{...v,levelIds:['ground']});assert.equal(filtered.shapes.length,1);near(area(filtered.shapes[0].projected),6);
});

test('stairs, inclined ramp and roof features survive coplanar cancellation without triangulation diagonals',()=>{
 for(const kind of ['stair','ramp','roof'] as const){const p=newProject();p.components=[{...box(kind,5,3,3,2),kind,depth:5,angle:33,steps:12,thickness:.2,roofStyle:'gable'},box('back',5,9,4)];const result=deriveView(p,view(p));assert.equal(result.warning,undefined);const target=result.shapes.find(s=>s.id===kind)!;assert.ok(target.visibleEdges.length>3);assert.ok(area(target.projected)>0);assert.ok(result.shapes.find(s=>s.id==='back')!.hiddenEdges.length>0);assert.ok(result.stats.faces<200);}
});

test('per-view hidden mode persists optionally, supports snapshots and produces matching preview/layout/export paths',()=>{
 const p=newProject();p.components=[box('near',5,2),box('far',5,5,4)];const v=view(p);delete v.hiddenLines;p.views=[v];assert.ok(projectSchema.safeParse(p).success);const next={...p,views:[{...v,hiddenLines:'dashed' as const}]};const before=JSON.stringify(p),restored=projectSchema.parse(JSON.parse(JSON.stringify(next)));assert.equal(restored.views![0].hiddenLines,'dashed');assert.equal(JSON.stringify(p),before);assert.equal(projectSchema.safeParse({...p,views:[{...v,hiddenLines:'xray'}]}).success,false);
 const normal=svgDerivedView(p,v),dashed=svgDerivedView(next,next.views[0]);assert.ok(!normal.includes('data-hidden='));assert.match(dashed,/data-hidden="far"/);assert.match(dashed,/stroke-dasharray=/);const sheet=newSheet(next,'ground');sheet.viewport.viewId=v.id;next.sheets=[sheet];const layout=renderToStaticMarkup(createElement(LayoutEditor,{project:next,sheet,update:()=>{},remove:()=>{}}));const visible=deriveView(next,next.views[0]).shapes.find(s=>s.id==='far')!.visibleEdges;assert.ok(visible.length);assert.match(layout,/data-hidden="far"/);const path=(svg:string)=>svg.match(/data-visible="far" d="([^"]*)"/)![1];assert.equal(path(dashed),path(layout));p.components[0].x=20;assert.notEqual(path(svgDerivedView(p,v)),path(normal));
});

test('complexity fallback suppresses unverified geometry and includes a persistent exported warning',()=>{
 const p=newProject();p.components=Array.from({length:7},(_,i)=>({...box('stair'+i,5,3),kind:'stair' as const,steps:256,depth:16,height:3}));assert.ok(projectSchema.safeParse(p).success);const v=view(p),result=deriveView(p,v);assert.match(result.warning!,/Vista no resuelta/);assert.ok(result.shapes.every(s=>!s.projected.length&&!s.cut.length&&!s.visibleEdges.length));assert.match(svgDerivedView(p,v),/data-visibility-warning=/);assert.match(svgDerivedView(p,v),/Vista no resuelta/);
});

test('spatially separated solids keep bounded work and interactive-sized geometry output',()=>{
 const p=newProject();p.components=Array.from({length:60},(_,i)=>box('c'+i,i*2+1,3,1));const v={...view(p),b:{x:122,y:0}},start=performance.now(),result=deriveView(p,v);assert.equal(result.warning,undefined);assert.equal(result.shapes.length,60);assert.ok(result.stats.work<50000);assert.ok(performance.now()-start<5000,'60 simple solids should not require seconds of pairwise clipping');
});

test('mixed inclined solids against a compound facade avoid fragmentation from disjoint clipping polygons',()=>{
 let p=newProject();p.components=[box('near',5,2),box('far',5,5,4),{...box('stair',15,4,3,2),kind:'stair',steps:12,depth:5,angle:25},{...box('ramp',21,4,3,1),kind:'ramp',depth:5,angle:30,thickness:.2},{...box('roof',27,4,3,2),kind:'roof',depth:5,angle:20,thickness:.2,roofStyle:'gable'}];p.entities=[{...wall,a:{x:10,y:8},b:{x:29,y:8}}];const s=newWallStyle();p=assignWallStyle(saveWallStyle(p,s),['wall'],s.id);const result=deriveView(p,{...view(p),b:{x:30,y:0}});assert.equal(result.warning,undefined);assert.ok(result.stats.work<100000);near(area(result.shapes.find(s=>s.id==='far')!.projected),6);assert.ok(result.shapes.some(s=>s.material==='Aplanado'&&s.projected.length));
});

test('derived geometry can initialize first in a fresh native ESM process without schema cycles',()=>{
 const result=execFileSync(process.execPath,['--import','tsx','--input-type=module','-e',"await import('./shared/derivedViews.ts');const {projectSchema,newProject}=await import('./shared/model.ts');if(!projectSchema.safeParse(newProject()).success)process.exit(1);console.log('initialized');"],{encoding:'utf8',timeout:15000});assert.equal(result.trim(),'initialized');
});
