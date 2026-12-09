import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,projectSchema,type Project,type Point} from '../shared/model';
import {regionError,regionArea,regionTriangles,regionSolid,insideRing,regionLabelPoint,type PolygonEntity} from '../shared/polygons';
import {createPolygon,addPolygonHole,parseRingCoordinates,invalidatePolygonTopology} from '../shared/polygonEditing';
import {takeoff,priceRows} from '../shared/construction';
import {signedArea} from '../shared/shapeMath';
import {translateSelection} from '../shared/selection';
import {transformSelection} from '../shared/cad';
import {dragGrip,grips} from '../shared/grips';
import {bounds,snapPoint,quantities} from '../shared/geometry';
import {modelAnchors,resolvePaperDimension,type PaperDimension} from '../shared/paperDimensions';
import {newSheet} from '../src/LayoutEditor';
import {svgDrawing,toDxf} from '../src/exporters';
import {importDxf} from '../shared/dxfImport';
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const rect=(x:number,y:number,w:number,h:number):Point[]=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
const outer=rect(0,0,10,8),hole=rect(2,2,2,3);
const region=(type:PolygonEntity['type']='polygonSlab'):PolygonEntity=>({id:'poly',type,levelId:'ground',layerId:'drawing',points:structuredClone(outer),holes:[structuredClone(hole)],name:'Patio',z:2,...(type==='polygonSlab'?{thickness:.2}:{})} as PolygonEntity);
const project=(e:PolygonEntity):Project=>({...newProject(),entities:[e]});

test('regions validate winding-independent holes and concave exteriors without replacing legacy geometry',()=>{
 const e=region();assert.equal(regionError(e),undefined);near(regionArea(e),74);
 assert.equal(regionError({...e,points:[...e.points].reverse(),holes:e.holes!.map(h=>[...h].reverse())}),undefined);
 const concave={points:[{x:0,y:0},{x:8,y:0},{x:8,y:3},{x:4,y:3},{x:4,y:8},{x:0,y:8}],holes:[rect(1,1,1,1)]};assert.equal(regionError(concave),undefined);near(regionArea(concave),43);
 const saved=project(e);assert.deepEqual(projectSchema.parse(JSON.parse(JSON.stringify(saved))),saved);const old=newProject();old.entities=[{id:'r',type:'room',a:{x:0,y:0},b:{x:4,y:3},name:'R',levelId:'ground',layerId:'rooms'}];assert.deepEqual(projectSchema.parse(old),old);
});

test('rejects crossings, boundary contacts, outside, nested or overlapping holes and geometric limits',()=>{
 const e=region();const invalid=[{...e,points:[outer[0],outer[2],outer[1],outer[3]]},{...e,points:[...outer,outer[0]]},{...e,holes:[rect(9,2,2,2)]},{...e,holes:[rect(0,2,2,2)]},{...e,holes:[hole,rect(3,3,2,2)]},{...e,holes:[hole,rect(2.5,2.5,.5,.5)]},{...e,holes:[hole,rect(4,2,1,1)]},{...e,thickness:0},{...e,z:Infinity},{...e,levelId:'unknown'},{...e,points:[{x:NaN,y:0},...outer.slice(1)]}];
 for(const shape of invalid)assert.equal(projectSchema.safeParse(project(shape as PolygonEntity)).success,false);
 const c={points:[{x:0,y:0},{x:8,y:0},{x:8,y:2},{x:2,y:2},{x:2,y:8},{x:0,y:8}],holes:[[{x:1,y:1},{x:7,y:1},{x:1,y:7}]]};assert.ok(regionError(c));
 assert.equal(projectSchema.safeParse(project({...e,holes:Array.from({length:17},()=>hole)})).success,false);
});

test('triangles and watertight oriented solid match net area and volume, without filling holes',()=>{
 for(const reversed of [false,true]){const e=region();if(reversed){e.points.reverse();e.holes![0].reverse();}
  const triangles=regionTriangles(e);near(triangles.reduce((n,t)=>n+Math.abs(signedArea(t)),0),74);
  for(const t of triangles){const c={x:t.reduce((n,p)=>n+p.x,0)/3,y:t.reduce((n,p)=>n+p.y,0)/3};assert.ok(!insideRing(c,hole));}
  const solid=regionSolid(e,5,.2),volume=solid.reduce((n,[a,b,c])=>n+(a.x*(b.y*c.z-b.z*c.y)+a.y*(b.z*c.x-b.x*c.z)+a.z*(b.x*c.y-b.y*c.x))/6,0);near(volume,14.8);
  const edges=new Map<string,number>();for(const t of solid)t.forEach((a,i)=>{const b=t[(i+1)%3],pa=JSON.stringify(a),pb=JSON.stringify(b),key=[pa,pb].sort().join('|');edges.set(key,(edges.get(key)||0)+1);});assert.ok([...edges.values()].every(n=>n===2));
  const at=regionLabelPoint(e);assert.ok(insideRing(at,e.points)&&!insideRing(at,hole));
 }
});

test('floor union preserves holes while overlapping rooms can fill them; slab prices subtract holes once',()=>{
 const p=project(region('polygonRoom'));near(takeoff(p).floor,74);near(quantities(p).area,74);
 p.entities.push({id:'r',type:'room',a:{x:2,y:2},b:{x:4,y:5},name:'Fill',levelId:'ground',layerId:'rooms'});near(takeoff(p).floor,80);
 p.entities.push({...region(),id:'slab'});p.costRows=[{id:'c',name:'Concreto',source:'slabVolume',manual:0,factor:1,waste:10,price:100,labor:20,unit:'m³'}];near(takeoff(p).slabArea,74);near(takeoff(p).slabVolume,14.8);near(takeoff(p).components,14.8);near(priceRows(p)[0].total,14.8*130);
 p.levels.push({id:'up',name:'Alta',elevation:3,height:3});p.entities.push({...region('polygonRoom'),id:'upper',levelId:'up'});near(takeoff(p).floor,154);
});

test('mouse grips and planar transforms move holes and preserve thickness, elevation and immutable undo snapshots',()=>{
 const p=project(region()),before=JSON.stringify(p),start={x:0,y:0};assert.ok(grips(p,'poly').some(g=>g.key==='hole:0:0'));
 const dragged=dragGrip(p,'poly','hole:0:0',start,{x:.5,y:0});assert.equal((dragged.entities[0] as PolygonEntity).holes![0][0].x,2.5);assert.equal(JSON.stringify(p),before);
 assert.throws(()=>dragGrip(p,'poly','hole:0:0',start,{x:-3,y:0}));
 const moved=translateSelection(p,['poly'],20,30).project.entities[0] as PolygonEntity;near(moved.holes![0][0].x,22);
 const copied=translateSelection(p,['poly'],20,0,true).project;assert.equal(copied.entities.length,2);near((copied.entities[1] as PolygonEntity).holes![0][0].x,22);
 const rotated=transformSelection(p,['poly'],{kind:'rotate',base:start,angle:37}).project.entities[0] as PolygonEntity;near(regionArea(rotated),74);
 const mirrored=transformSelection(p,['poly'],{kind:'mirror',a:start,b:{x:0,y:10}}).project.entities[1] as PolygonEntity;near(regionArea(mirrored),74);assert.equal(regionError(mirrored),undefined);
 const scaled=transformSelection(p,['poly'],{kind:'scale',base:start,factor:2}).project.entities[0] as PolygonEntity;near(regionArea(scaled),296);near(scaled.z,2);assert.ok(scaled.type==='polygonSlab');near(scaled.thickness,.2);
 p.layers.find(l=>l.id==='drawing')!.locked=true;assert.throws(()=>addPolygonHole(p,'poly',rect(6,2,1,1)));assert.throws(()=>dragGrip(p,'poly','vertex:0',start,{x:1,y:0}));
});

test('creation and numeric contours reject malformed input and keep failed operations atomic',()=>{
 assert.deepEqual(parseRingCoordinates('0,0; 10,0\n10,8\n0,8'),outer);for(const raw of ['1,','Infinity,2','1,2,3','x,y'])assert.throws(()=>parseRingCoordinates(raw));
 const made=createPolygon(newProject(),'polygonSlab',outer,'ground','Losa',.25);const withHole=addPolygonHole(made.project,made.id,hole);near(takeoff(withHole.project).slabVolume,18.5);assert.deepEqual((made.project.entities[0] as PolygonEntity).holes,[]);assert.throws(()=>addPolygonHole(withHole.project,made.id,hole));
});

test('SVG, DXF and LAYOUT preserve all contours, labels and distant bounds',()=>{
 const e=region(),p=project(e),svg=svgDrawing(p,'ground');assert.match(svg,/fill-rule="evenodd"/);assert.match(svg,/74.00 m²/);assert.match(svg,/M 2 2/);
 const dxf=toDxf(p,'ground'),loaded=importDxf(dxf,newProject(),'ground');assert.equal(loaded.project.entities.filter(e=>e.type==='line').length,8);assert.ok(!dxf.includes('NaN'));
 const shifted=translateSelection(p,['poly'],500,400).project;const b=bounds(shifted.entities),sheet=newSheet(shifted,'ground');near(b.minX,500);near(sheet.viewport.centerX,505);near(sheet.viewport.centerY,404);
});

test('paper dimensions bind to specific hole vertices and follow edits, scale and deletion warnings',()=>{
 const p=project(region()),sheet=newSheet(p,'ground'),anchors=modelAnchors(p,'ground'),a=anchors.find(a=>a.ringIndex===1&&a.pointIndex===0)!,b=anchors.find(a=>a.ringIndex===1&&a.pointIndex===1)!;
 const mark:PaperDimension={id:'m',type:'dimension',x:0,y:0,x2:0,y2:0,offset:5,viewportIndex:0,modelPoints:{a,b}};sheet.marks=[mark];p.sheets=[sheet];assert.ok(projectSchema.safeParse(p).success);assert.equal(resolvePaperDimension(mark,sheet,p).label,'2.00 m');
 const next=dragGrip(p,'poly','hole:0:1',{x:0,y:0},{x:1,y:0});assert.equal(resolvePaperDimension(mark,sheet,next).label,'3.00 m');sheet.viewport.scale=200;assert.equal(resolvePaperDimension(mark,sheet,next).label,'3.00 m');(next.entities[0] as PolygonEntity).holes=[];assert.equal(resolvePaperDimension(mark,sheet,next).label,'REF. PERDIDA');
 assert.ok(snapPoint({x:2.01,y:2.01},p.entities,.1,false).kind==='Referencia');
});


test('removing a hole cannot silently retarget a paper dimension to the next hole',()=>{
 const e=region();e.holes!.push(rect(6,2,1,1));const p=project(e),sheet=newSheet(p,'ground'),anchors=modelAnchors(p,'ground'),a=anchors.find(a=>a.ringIndex===1&&a.pointIndex===0)!,b=anchors.find(a=>a.ringIndex===1&&a.pointIndex===1)!;
 const mark:PaperDimension={id:'m',type:'dimension',x:0,y:0,x2:0,y2:0,offset:5,viewportIndex:0,modelPoints:{a,b}};sheet.marks=[mark];p.sheets=[sheet];
 const next=invalidatePolygonTopology(p,{...p,entities:[{...e,holes:[e.holes![1]]}]});const updated=next.sheets![0].marks[0] as PaperDimension;
 assert.equal(updated.modelPoints!.a.invalidated,true);assert.equal(resolvePaperDimension(updated,next.sheets![0],next).label,'REF. PERDIDA');assert.ok(projectSchema.safeParse(next).success);assert.equal(mark.modelPoints!.a.invalidated,undefined);
});
