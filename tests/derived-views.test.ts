import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,projectSchema,type Project,type DerivedView,type Point} from '../shared/model';
import {deriveView,newDerivedView,placeViewLine,viewPoint,viewportForView} from '../shared/derivedViews';
import {signedArea} from '../shared/shapeMath';
import {svgDerivedView} from '../src/DerivedViewDrawing';
import {newSheet} from '../src/LayoutEditor';
import {resolvePaperDimension,type PaperDimension} from '../shared/paperDimensions';
import type {Component} from '../shared/construction';
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const rect=(x:number,y:number,w:number,h:number):Point[]=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
const view=(p:Project):DerivedView=>({...newDerivedView(p),a:{x:-1,y:0},b:{x:11,y:0},depth:10});
const component=(kind:Component['kind'],id:string=kind):Component=>({id,kind,name:kind,levelId:'ground',x:5,y:0,z:0,width:4,depth:4,height:2,angle:0,steps:4,thickness:.2,roofStyle:'gable'});
const area=(loops:Point[][])=>Math.abs(loops.reduce((n,p)=>n+signedArea(p),0));

test('derived definitions, layout references and legacy projects survive schema v1 JSON validation',()=>{
 const p=newProject(),v=view(p);p.views=[v];const sheet=newSheet(p,'ground');sheet.viewport=viewportForView(p,v,sheet.viewport);p.sheets=[sheet];assert.deepEqual(projectSchema.parse(JSON.parse(JSON.stringify(p))),p);
 const old={...p,views:undefined,sheets:undefined};assert.ok(projectSchema.safeParse(old).success);
 for(const patch of [{a:v.b},{depth:0},{depth:Infinity},{scale:0},{levelIds:['missing']},{b:{x:100001,y:0}}])assert.equal(projectSchema.safeParse({...p,views:[{...v,...patch}]}).success,false);
 assert.equal(projectSchema.safeParse({...p,views:[]}).success,false);assert.equal(projectSchema.safeParse({...p,views:[v,v]}).success,false);
});

test('finite view width, direction and depth clip projected objects; facade has no cut material',()=>{
 const p=newProject();p.components=[{...component('column','near'),x:3,y:2,width:1,depth:1},{...component('column','behind'),x:5,y:-3,width:1,depth:1},{...component('column','far'),x:7,y:20,width:1,depth:1},{...component('column','outside'),x:30,y:2,width:1,depth:1}];const v=view(p);
 assert.deepEqual(deriveView(p,v).shapes.map(s=>s.id),['near']);assert.deepEqual(deriveView(p,{...v,direction:'right'}).shapes.map(s=>s.id),['behind']);
 p.components.push(component('slab','cut'));const section=deriveView(p,v).shapes.find(s=>s.id==='cut')!;assert.ok(section.cut.length);assert.ok(section.projected.length);
 const facade=deriveView(p,{...v,kind:'elevation'});assert.ok(facade.shapes.every(s=>!s.cut.length));
 const rotated={...v,a:{x:0,y:0},b:{x:0,y:10}};near(viewPoint({x:-3,y:4,z:2},rotated).x,4);near(viewPoint({x:-3,y:4,z:2},rotated).d,3);
});

test('wall sections retain door/window voids and independently show opening outlines on multiple levels',()=>{
 const p=newProject();p.levels.push({id:'up',name:'Alta',elevation:3,height:3});const wall={id:'w',type:'wall' as const,levelId:'ground',layerId:'walls',a:{x:0,y:0},b:{x:10,y:0},height:3,thickness:.2};p.entities=[wall,{...wall,id:'upwall',levelId:'up',height:2},{id:'door',type:'door',levelId:'ground',layerId:'openings',wallId:'w',t:.3,width:1,height:2,sill:0,flip:false},{id:'window',type:'window',levelId:'ground',layerId:'openings',wallId:'w',t:.7,width:2,height:1,sill:1,flip:false}];
 const v=view(p),result=deriveView(p,v),base=result.shapes.find(s=>s.id==='w')!,upper=result.shapes.find(s=>s.id==='upwall')!;near(area(base.cut),26);near(area(upper.cut),20);assert.equal(result.shapes.filter(s=>s.kind==='opening').length,2);assert.ok(upper.cut.flat().every(p=>p.y>=3));assert.deepEqual(deriveView(p,{...v,levelIds:['up']}).shapes.map(s=>s.id),['upwall']);
 p.layers.find(l=>l.id==='walls')!.visible=false;assert.equal(deriveView(p,v).shapes.length,0);
});

test('polygon slab section leaves its hole empty, including concave polygons and translated levels',()=>{
 const p=newProject();p.levels[0].elevation=4;p.entities=[{id:'slab',type:'polygonSlab',levelId:'ground',layerId:'drawing',name:'Losa con hueco',points:rect(0,-4,10,8),holes:[rect(3,-2,2,4)],thickness:.2,z:1}];
 const v=view(p),shape=deriveView(p,v).shapes[0];near(area(shape.cut),1.6);assert.equal(shape.cut.length,2);assert.ok(shape.cut.flat().every(p=>p.y>=5&&p.y<=5.2));
 const crossingHole=shape.cut.some(r=>r.some(p=>p.x<4-1e-7)&&r.some(p=>p.x>6+1e-7));assert.equal(crossingHole,false);
 const e=p.entities[0];assert.ok(e.type==='polygonSlab');p.entities=[{...e,points:[{x:0,y:-4},{x:10,y:-4},{x:10,y:1},{x:7,y:1},{x:7,y:4},{x:0,y:4}]}];near(area(deriveView(p,v).shapes[0].cut),1.6);
});

test('stair, inclined ramp and mono/gable roof profiles derive real slopes and elevations',()=>{
 for(const kind of ['stair','ramp','roof'] as const){const p=newProject(),c=component(kind);p.components=[c];const v={...view(p),a:{x:5,y:-3},b:{x:5,y:3}};const shape=deriveView(p,v).shapes[0];assert.ok(shape.cut.length);const pts=shape.cut.flat();near(Math.min(...pts.map(p=>p.y)),0);near(Math.max(...pts.map(p=>p.y)),kind==='stair'?2:2.2);
  near(area(shape.cut),kind==='stair'?5:.8);
  const svg=svgDerivedView(p,v);assert.match(svg,/data-cut=/);assert.ok(!svg.includes('NaN'));
  if(kind==='roof'){c.roofStyle='mono';near(area(deriveView(p,v).shapes[0].cut),.8);}
 }
});

test('post-model changes update profiles, levels and SVG while preserving saved definition',()=>{
 const p=newProject(),v=view(p);p.views=[v];p.components=[component('slab')];const before=JSON.stringify(v);near(area(deriveView(p,v).shapes[0].cut),8);
 p.components[0].height=.3;near(area(deriveView(p,v).shapes[0].cut),1.2);p.levels[0].elevation=6;assert.match(svgDerivedView(p,v),/\+6.00 m/);assert.equal(JSON.stringify(v),before);
 const a=svgDerivedView(p,v,50),b=svgDerivedView(p,v,100);assert.match(a,/1:50/);assert.match(b,/1:100/);const wa=Number(a.match(/width="([0-9.]+)mm"/)![1]),wb=Number(b.match(/width="([0-9.]+)mm"/)![1]);near(wa,wb*2);assert.match(a,/Trazo fuerte/);assert.match(a,/Ocultas suprimidas/);
});

test('placing and editing a line is validated, immutable and ready for undo/redo snapshots',()=>{
 const p=newProject(),a={x:0,y:0},b={x:10,y:0};const next=placeViewLine(p,undefined,a,b);assert.equal(p.views,undefined);const id=next.views![0].id;const edited=placeViewLine(next,id,a,{x:8,y:2});assert.deepEqual(next.views![0].b,b);assert.deepEqual(edited.views![0].b,{x:8,y:2});assert.throws(()=>placeViewLine(edited,id,a,a));assert.throws(()=>placeViewLine(p,'missing',a,b));
});

test('layout supports independent derived scales and blocks incorrect plan anchors on vertical views',()=>{
 const p=newProject(),v=view(p),sheet=newSheet(p,'ground');p.views=[v];sheet.viewport=viewportForView(p,v,sheet.viewport);sheet.extraViewports=[{...sheet.viewport,scale:50,w:120,h:90}];p.sheets=[sheet];assert.ok(projectSchema.safeParse(p).success);assert.equal(sheet.viewport.scale,100);assert.equal(sheet.extraViewports[0].scale,50);
 const mark:PaperDimension={id:'d',type:'dimension',x:0,y:0,x2:10,y2:0,offset:5,viewportIndex:0,modelPoints:{a:{point:{x:0,y:0}},b:{point:{x:1,y:0}}}};assert.equal(resolvePaperDimension(mark,sheet,p).broken,true);
});


test('rotating an inclined model and its arbitrary cut line together preserves the section',()=>{
 const p=newProject();p.components=[component('ramp')];const v={...view(p),a:{x:5,y:-3},b:{x:5,y:3}},baseline=deriveView(p,v).shapes[0];
 const angle=37*Math.PI/180,rotate=(p:Point)=>({x:p.x*Math.cos(angle)-p.y*Math.sin(angle)+50,y:p.x*Math.sin(angle)+p.y*Math.cos(angle)-30});
 const at=rotate(p.components[0]);p.components=[{...p.components[0],x:at.x,y:at.y,angle:37}];const result=deriveView(p,{...v,a:rotate(v.a),b:rotate(v.b)}).shapes[0];near(area(result.cut),area(baseline.cut));near(area(result.projected),area(baseline.projected));
});
