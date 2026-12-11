import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject} from '../shared/model';
import {importDxf} from '../shared/dxfImport';
import {dimensionPoints,dimensionTarget} from '../shared/dimensions';
import {sectionProfiles} from '../src/SectionView';

test('DXF ASCII imports measured geometry in declared millimeters and skips unsupported objects',()=>{
 const project=newProject();const dxf=['0','SECTION','2','HEADER','9','$INSUNITS','70','4','0','ENDSEC','0','SECTION','2','ENTITIES','0','LINE','8','Ejes','10','0','20','0','11','5000','21','0','0','CIRCLE','8','Ejes','10','2000','20','1000','40','500','0','INSERT','2','BLOCK1','0','ENDSEC','0','EOF'].join('\n')+'\n';
 const result=importDxf(dxf,project,'ground');assert.equal(result.imported,2);assert.equal(result.skipped,1);assert.equal(result.project.entities[0].type,'line');if(result.project.entities[0].type==='line')assert.equal(result.project.entities[0].b.x,5);
 assert.equal(result.project.entities[1].type,'circle');if(result.project.entities[1].type==='circle')assert.equal(result.project.entities[1].radius,.5);
});
test('DXF rejects invalid source and now preserves curved bulges rather than omitting them',()=>{
 const project=newProject();assert.throws(()=>importDxf('bad',project,'ground'));
 const dxf=['0','SECTION','2','ENTITIES','0','LWPOLYLINE','90','2','10','0','20','0','42','1','10','1','20','1','0','LINE','10','0','20','0','11','1','21','0','0','ENDSEC','0','EOF'].join('\n');
 const result=importDxf(dxf,project,'ground');assert.equal(result.imported,2);assert.equal(result.skipped,0);assert.equal(result.project.entities[0].type,'polyline');assert.equal(result.project.entities[0].type==='polyline'&&result.project.entities[0].bulges?.[0],1);
});
test('dimension follows a wall and section profile follows wall height',()=>{
 const project=newProject();const wall={id:'wall1',type:'wall' as const,levelId:'ground',layerId:'walls',a:{x:0,y:0},b:{x:5,y:0},thickness:.2,height:3};project.entities=[wall];
 const targetId=dimensionTarget(wall.a,wall.b,project,'ground');assert.equal(targetId,'wall1');const dim={id:'dim1',type:'dimension' as const,levelId:'ground',layerId:'annotations',a:wall.a,b:wall.b,offset:.5,targetId};
 const updated={...project,entities:[{...wall,b:{x:7,y:0}},dim]};assert.equal(dimensionPoints(dim,updated).b.x,7);
 const profiles=sectionProfiles(updated,'x',0,'section');assert.equal(profiles.length,1);assert.equal(profiles[0].h,3);
});
