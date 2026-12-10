import test from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {newProject,projectSchema,type Project,type Wall} from '../shared/model';
import type {Component} from '../shared/construction';
import {takeoff} from '../shared/construction';
import {componentTriangles} from '../shared/componentGeometry';
import {convexBody,solidContact} from '../shared/solidContact';
import {reviewInterferences} from '../shared/interferences';
import {defaultReviewOptions,projectFingerprint,reportMatches,interferenceReportSchema,type ReviewOptions} from '../shared/interferenceReport';
import {newOpeningStyle,saveOpeningStyle,assignOpeningStyle} from '../shared/openingStyles';
import {newWallStyle,saveWallStyle,assignWallStyle} from '../shared/wallStyles';
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const cube=(id:string,x=0,y=0,z=0):Component=>({id,name:id,kind:'column',levelId:'ground',x,y,z,width:1,depth:1,height:1,angle:0});
const wall:Wall={id:'wall',type:'wall',levelId:'ground',layerId:'walls',a:{x:0,y:0},b:{x:6,y:0},height:3,thickness:.2};
const opts=(patch:Partial<ReviewOptions>={}):ReviewOptions=>({...defaultReviewOptions(),...patch});
async function run(p:Project,patch:Partial<ReviewOptions>={}){assert.ok(projectSchema.safeParse(p).success);return reviewInterferences(p,opts(patch));}

test('convex distance is Euclidean; SAT detects rotated penetration and excludes overlapping bounding boxes alone',()=>{
 const a=convexBody(componentTriangles(cube('a'))),b=convexBody(componentTriangles(cube('b',1.3,1.4)));near(solidContact(a,b).distance,.5);const clash=solidContact(a,convexBody(componentTriangles({...cube('c',.8),angle:35})));assert.ok(clash.penetration>0);near(clash.distance,0);
 const slim={...cube('s'),width:4,depth:.1,angle:45},parallel={...slim,id:'p',x:-.3,y:.3};const r=solidContact(convexBody(componentTriangles(slim)),convexBody(componentTriangles(parallel)));assert.ok(r.distance>.3);near(r.penetration,0);
});

test('physical collisions and clearances are distinct, measured and identify both objects and approximate location',async()=>{
 const p=newProject();p.components=[cube('a'),cube('b',.8)];const r=await run(p);assert.equal(r.complete,true);assert.equal(r.issues.length,1);assert.equal(r.issues[0].category,'intersection');near(r.issues[0].value,.2);assert.deepEqual(new Set([r.issues[0].a.id,r.issues[0].b.id]),new Set(['a','b']));assert.ok(Number.isFinite(r.issues[0].point.z));
 p.components[1].x=1.03;const clear=await run(p);assert.equal(clear.issues[0].category,'clearance');near(clear.issues[0].value,.03);assert.equal((await run(p,{distance:.02})).issues.length,0);assert.equal((await run(p,{categories:['intersection']})).issues.length,0);
});

test('intended host relations, resolved wall joins and supported slab contacts do not create false warnings',async()=>{
 const p=newProject();p.entities=[wall,{...wall,id:'side',a:{x:6,y:0},b:{x:6,y:3}},{id:'window',type:'window',levelId:'ground',layerId:'openings',wallId:'wall',t:.5,width:1.2,height:1,sill:1,flip:false}];p.components=[{...cube('slab',3,0,3),kind:'slab',width:6,depth:3,height:.2}];const r=await run(p,{categories:['intersection','clearance']});assert.equal(r.issues.length,0);assert.ok(r.ignored.expectedPairs>=2);
 p.components[0].z=2.8;assert.ok((await run(p,{categories:['intersection']})).issues.some(i=>i.a.id==='slab'||i.b.id==='slab'));
 p.components=[];p.joinWalls=false;assert.ok((await run(p,{categories:['intersection']})).issues.some(i=>i.a.kind==='wall'&&i.b.kind==='wall'));
 // A gap between distinct walls is not an already resolved join.
 const gap=newProject();gap.entities=[wall,{...wall,id:'parallel',a:{x:0,y:.23},b:{x:6,y:.23}}];const g=await run(gap);assert.equal(g.issues[0].category,'clearance');near(g.issues[0].value,.03);
});

test('wall voids pass through compound thickness; openings and planned joins remain compatible with older projects',async()=>{
 let p=newProject();p.entities=[wall,{id:'door',type:'door',levelId:'ground',layerId:'openings',wallId:'wall',t:.5,width:1.2,height:2.2,sill:0,flip:false}];p.components=[{...cube('object',3,0,0),width:.3,depth:.15,height:1}];const ws=newWallStyle();p=assignWallStyle(saveWallStyle(p,ws),['wall'],ws.id);const r=await run(p,{categories:['intersection'],kinds:['wall']});assert.equal(r.issues.length,0);p.entities=p.entities.filter(e=>e.id!=='door');assert.ok((await run(p,{categories:['intersection']})).issues.length>0);
 const legacy=newProject();legacy.entities=[wall];const before=JSON.stringify(legacy),report=await run(legacy);assert.equal(JSON.stringify(legacy),before);assert.equal(report.issues.length,0);assert.equal(legacy.wallStyles,undefined);
});

test('polygon slab holes stay empty and inclined solids use their actual shape',async()=>{
 const p=newProject();p.entities=[{id:'slab',type:'polygonSlab',levelId:'ground',layerId:'drawing',name:'Patio',points:[{x:0,y:0},{x:6,y:0},{x:6,y:6},{x:0,y:6}],holes:[[{x:2,y:2},{x:4,y:2},{x:4,y:4},{x:2,y:4}]],z:1,thickness:.2}];p.components=[{...cube('inside',3,3,1),width:.5,depth:.5,height:.1}];assert.equal((await run(p)).issues.length,0);p.components[0].x=1;assert.ok((await run(p)).issues.some(i=>i.category==='intersection'));
 const slope=newProject();slope.components=[{...cube('ramp'),kind:'ramp',width:2,depth:4,height:2,thickness:.15,angle:30},{...cube('under'),width:.2,depth:.2,height:.2}];assert.equal((await run(slope,{categories:['intersection']})).issues.length,0);slope.components[1].z=1;assert.ok((await run(slope,{categories:['intersection']})).issues.length>0);
});

test('door sweep detects actual intermediate poses against modelled furniture and respects side and sliding type',async()=>{
 let p=newProject();p.entities=[wall,{id:'door',type:'door',levelId:'ground',layerId:'openings',wallId:'wall',t:.5,width:1,height:2.1,sill:0,flip:false}];const s=newOpeningStyle('door');s.defaults.width=1;p=assignOpeningStyle(saveOpeningStyle(p,s),['door'],s.id);p.components=[{...cube('chair',2.8,.5),kind:'furniture',width:.2,depth:.2,height:.8}];const r=await run(p,{categories:['sweep']});assert.ok(r.issues.some(i=>i.category==='sweep'&&i.angle!>0&&i.angle!<90));assert.equal(r.issues[0].b.id,'chair');p.entities=p.entities.map(e=>e.id==='door'?{...e,flip:true}:e);assert.equal((await run(p,{categories:['sweep']})).issues.length,0);
 p=saveOpeningStyle(p,{...s,operation:'sliding'});assert.equal((await run(p,{categories:['sweep']})).stats.sweepPoses,0);near(takeoff(p).components,0);assert.equal(projectSchema.parse(JSON.parse(JSON.stringify(p))).components![0].kind,'furniture');
});

test('near-tangent sweep intervals are marked unresolved rather than presented as clear or falsely colliding',async()=>{
 let p=newProject();p.entities=[wall,{id:'door',type:'door',levelId:'ground',layerId:'openings',wallId:'wall',t:.5,width:1,height:2.1,sill:0,flip:false}];const s=newOpeningStyle('door');s.defaults.width=1;s.frame.width=.01;s.panels.thickness=.005;p=assignOpeningStyle(saveOpeningStyle(p,s),['door'],s.id);
 const hinge=2.51,angle=45*Math.PI/180,r=.98+.00005;p.components=[{...cube('edge',hinge+r*Math.cos(angle)+.025,r*Math.sin(angle)+.025),kind:'furniture',width:.05,depth:.05,height:.5}];const review=await run(p,{categories:['sweep']});assert.equal(review.issues.length,0);assert.equal(review.complete,false);assert.ok(review.unresolved.some(c=>c.ids.includes('edge')&&c.reason.includes('Barrido')));
});

test('wide rotated legacy door sweep broad phase includes the far leaf tip',async()=>{
 const p=newProject(),q=Math.SQRT1_2;p.entities=[{...wall,b:{x:20*q,y:20*q}},{id:'wide',type:'door',levelId:'ground',layerId:'openings',wallId:'wall',t:.5,width:8,height:2.1,sill:0,flip:false}];
 p.components=[{...cube('tip',(10-4-7.95)*q,(10-4+7.95)*q),kind:'furniture',width:.1,depth:.1,height:.8}];
 const report=await run(p,{categories:['sweep']});assert.ok(report.issues.some(i=>i.a.id==='wide'&&i.b.id==='tip'&&i.angle===90));
});

test('absolute elevations, level/type filters and hidden layers have explicit scope across storeys',async()=>{
 const p=newProject();p.levels.push({id:'upper',name:'Alta',elevation:3,height:3});p.components=[{...cube('a'),height:4},{...cube('b'),levelId:'upper'}];let r=await run(p,{levelIds:['upper'],kinds:['column']});assert.equal(r.issues.length,1);assert.notEqual(r.issues[0].a.levelId,r.issues[0].b.levelId);p.components[0].height=2;assert.equal((await run(p)).issues.length,0);
 p.entities=[wall];p.components=[{...cube('c',3,0),height:1}];p.layers.find(l=>l.id==='walls')!.visible=false;assert.equal((await run(p,{categories:['intersection']})).issues.length,0);assert.equal((await run(p,{categories:['intersection'],includeHidden:true})).issues.length,1);
 await assert.rejects(()=>reviewInterferences(p,opts({levelIds:['missing']})));await assert.rejects(()=>reviewInterferences(p,opts({distance:-1})));
});

test('report is a separate calculated snapshot; edits invalidate it and undo snapshots recover its identity without recalculation',async()=>{
 const p=newProject();p.components=[cube('a'),cube('b',.8)];const before=JSON.stringify(p),r=await run(p),source=await projectFingerprint(p);assert.equal(JSON.stringify(p),before);assert.equal(reportMatches(r,source,opts()),true);const edited={...p,components:[cube('a'),cube('b',4)]};assert.equal(reportMatches(r,await projectFingerprint(edited),opts()),false);assert.equal(reportMatches(r,await projectFingerprint(JSON.parse(before)),opts()),true);assert.equal(reportMatches(r,source,opts({distance:.2})),false);assert.deepEqual(interferenceReportSchema.parse(JSON.parse(JSON.stringify(r))),r);assert.equal('issues'in projectSchema.parse(p),false);
});

test('large separated scenes use broad phase and unsupported 2D furniture is disclosed',async()=>{
 const p=newProject();p.components=Array.from({length:600},(_,i)=>cube('c'+i,i*2,0));const start=performance.now(),r=await run(p,{categories:['intersection','clearance']});assert.equal(r.complete,true);assert.equal(r.issues.length,0);assert.ok(r.stats.candidates<100);assert.ok(performance.now()-start<5000);
 p.blocks=[{id:'chair-def',name:'Silla 2D',entities:[{id:'line',type:'line',levelId:'ground',layerId:'drawing',a:{x:0,y:0},b:{x:1,y:0}}]}];p.entities=[{id:'chair-2d',type:'block',levelId:'ground',layerId:'drawing',blockId:'chair-def',at:{x:0,y:0},scale:1,angle:0,mirror:false}];const incomplete=await run(p);assert.equal(incomplete.complete,false);assert.ok(incomplete.unresolved.some(x=>x.ids.includes('chair-2d')));
});

test('bounded reports explicitly mark untested remainder instead of claiming a complete review',async()=>{
 const p=newProject();p.components=Array.from({length:70},(_,i)=>cube('overlap'+i));const r=await run(p,{categories:['intersection']});assert.equal(r.complete,false);assert.equal(r.issues.length,2000);assert.ok(r.unresolved.some(c=>c.reason.includes('Límite de resultados')));assert.ok(r.stats.tested<70*69/2);
});
