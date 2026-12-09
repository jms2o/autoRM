import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {newProject,projectSchema,type Project} from '../shared/model';
import {newSheet,PaperMark} from '../src/LayoutEditor';
import {modelAnchors,modelToPaper,paperToModel,pickModelAnchor,resolvePaperDimension,removeSheetViewport,type PaperDimension} from '../shared/paperDimensions';
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function setup(){const p=newProject();p.entities=[{id:'line',type:'line',levelId:'ground',layerId:'drawing',a:{x:2,y:3},b:{x:6,y:3}}];const sheet=newSheet(p,'ground');sheet.viewport={...sheet.viewport,scale:100,centerX:4,centerY:3};const anchors=modelAnchors(p,'ground');const mark:PaperDimension={id:'dim',type:'dimension',x:0,y:0,x2:40,y2:0,offset:5,viewportIndex:0,modelPoints:{a:anchors[0],b:anchors[1]}};sheet.marks=[mark];p.sheets=[sheet];return {p,sheet,mark};}

test('linked dimensions follow model edits while scale and viewport movement only change paper geometry',()=>{
 const {p,sheet,mark}=setup();const old=resolvePaperDimension(mark,sheet,p);assert.equal(old.label,'4.00 m');near(old.x2-old.x,40);
 const changed={...sheet,viewport:{...sheet.viewport,scale:50,x:50,centerX:5,centerY:4}};const next=resolvePaperDimension(mark,changed,p);assert.equal(next.label,'4.00 m');near(next.x2-next.x,80);near(next.y,changed.viewport.y+changed.viewport.h/2+20);
 const e=p.entities[0];assert.ok(e.type==='line');p.entities=[{...e,b:{x:8,y:3}}];const moved=resolvePaperDimension(mark,changed,p);assert.equal(moved.label,'6.00 m');near(moved.x2-moved.x,120);assert.deepEqual(mark.modelPoints!.b.point,{x:6,y:3});
});

test('fixed model points invert projection correctly; snap resolves model vertices, components and openings',()=>{
 const {p,sheet}=setup(),v=sheet.viewport,point={x:3.125,y:-7.5};const paper=modelToPaper(point,v),back=paperToModel(paper,v);near(back.x,point.x);near(back.y,point.y);
 p.components=[{id:'r',kind:'ramp',name:'R',levelId:'ground',x:4,y:3,z:0,width:2,depth:4,height:.4,angle:90}];
 const anchors=modelAnchors(p,'ground',true),corner=anchors.find(a=>a.objectId==='r')!;assert.equal(pickModelAnchor(modelToPaper(corner.point,v),v,anchors).objectId,'r');
 const fixed=pickModelAnchor(modelToPaper({x:4,y:4},v),v,[],2.5);assert.equal(fixed.objectId,undefined);near(fixed.point.y,4);
 p.layers.find(l=>l.id==='drawing')!.visible=false;assert.ok(!modelAnchors(p,'ground',true).some(a=>a.objectId==='line'));assert.ok(modelAnchors(p,'ground').some(a=>a.objectId==='line'));
 p.entities.push({id:'w',type:'wall',levelId:'ground',layerId:'walls',a:{x:0,y:0},b:{x:10,y:0},thickness:.2,height:3},{id:'d',type:'door',levelId:'ground',layerId:'openings',wallId:'w',t:.5,width:1,height:2,sill:0,flip:false});assert.equal(modelAnchors(p,'ground').filter(a=>a.objectId==='d').length,3);
});

test('missing or changed-level references are explicit and keep editable projects valid',()=>{
 const {p,sheet,mark}=setup();p.entities=[];const resolved=resolvePaperDimension(mark,sheet,p);assert.equal(resolved.broken,true);assert.equal(resolved.label,'REF. PERDIDA');assert.ok(projectSchema.safeParse(p).success);assert.match(renderToStaticMarkup(createElement(PaperMark,{mark,sheet,project:p})),/REF. PERDIDA/);
 const again=setup();again.p.levels.push({id:'upper',name:'Alta',elevation:3,height:3});again.sheet.viewport.levelId='upper';assert.equal(resolvePaperDimension(again.mark,again.sheet,again.p).broken,true);
});

test('validates complete references and existing viewports and round-trips optional schema v1 fields',()=>{
 const {p,sheet,mark}=setup();assert.deepEqual(projectSchema.parse(JSON.parse(JSON.stringify(p))),p);
 for(const modelPoints of [{a:{point:{x:0,y:0},objectId:'line'},b:mark.modelPoints!.b},{a:{point:{x:0,y:0},objectId:'line',pointIndex:-1},b:mark.modelPoints!.b}])assert.equal(projectSchema.safeParse({...p,sheets:[{...sheet,marks:[{...mark,modelPoints}]}]}).success,false);
 assert.equal(projectSchema.safeParse({...p,sheets:[{...sheet,marks:[{...mark,viewportIndex:7}]}]}).success,false);
 const old:Project={...p,sheets:undefined,components:undefined};assert.ok(projectSchema.safeParse(old).success);
});

test('removing extra viewports removes their linked dimensions and reindexes remaining associations',()=>{
 const {p,sheet,mark}=setup();sheet.extraViewports=[{...sheet.viewport},{...sheet.viewport,scale:50}];sheet.marks=[mark,{...mark,id:'remove',viewportIndex:1},{...mark,id:'keep',viewportIndex:2},{id:'legacy',type:'dimension',x:10,y:10,x2:20,y2:10,offset:5,viewportIndex:2}];
 const next=removeSheetViewport(sheet,1);assert.equal(next.marks.length,3);assert.equal(next.marks[1].type==='dimension'&&next.marks[1].viewportIndex,1);assert.equal(resolvePaperDimension(next.marks[1] as PaperDimension,next,p).label,'4.00 m');assert.ok(projectSchema.safeParse({...p,sheets:[next]}).success);assert.throws(()=>removeSheetViewport(sheet,0));
});

test('paper dimensions remain independent and the legacy scaled mode remains compatible',()=>{
 const {p,sheet,mark}=setup();const paper={...mark,modelPoints:undefined,viewportIndex:undefined};assert.equal(resolvePaperDimension(paper,sheet,p).label,'40.0 mm');const scaled={...paper,viewportIndex:0};assert.equal(resolvePaperDimension(scaled,sheet,p).label,'4.00 m');sheet.viewport.scale=50;assert.equal(resolvePaperDimension(paper,sheet,p).label,'40.0 mm');assert.equal(resolvePaperDimension(scaled,sheet,p).label,'2.00 m');
});

test('linked SVG uses current model points and reports coincident points without NaN',()=>{
 const {p,sheet,mark}=setup();const line=p.entities[0];assert.ok(line.type==='line');p.entities=[{...line,b:line.a}];const svg=renderToStaticMarkup(createElement(PaperMark,{mark,sheet,project:p}));assert.match(svg,/PUNTOS COINCIDENTES/);assert.ok(!svg.includes('NaN'));assert.match(svg,/stroke-width="1.5"/);
});
