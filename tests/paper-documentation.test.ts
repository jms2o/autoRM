import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,projectSchema,type Opening} from '../shared/model';
import {newSheet,paperDimensionLabel} from '../src/LayoutEditor';
import {openingRows} from '../src/PaperDocumentation';

test('la tabla agrupa vanos por tipo y medidas en el nivel de la ventana',()=>{
 const project=newProject();
 const wall={id:'w',type:'wall' as const,levelId:'ground',layerId:'walls',a:{x:0,y:0},b:{x:10,y:0},thickness:.2,height:3};
 const door=(id:string,t:number):Opening=>({id,type:'door',levelId:'ground',layerId:'openings',wallId:'w',t,width:.9,height:2.1,sill:0,flip:false});
 project.entities=[wall,door('d1',.2),door('d2',.4),{...door('v1',.7),type:'window',width:1.2,height:1.1,sill:.9}];
 assert.deepEqual(openingRows(project,'ground').map(r=>[r.type,r.width,r.count]),[['door',.9,2],['window',1.2,1]]);
 assert.deepEqual(openingRows(project,'other'),[]);
});

test('cajetín, tabla y cota de papel sobreviven validación y serialización',()=>{
 const project=newProject(),sheet=newSheet(project,'ground');
 sheet.titleBlock={enabled:true,projectName:'Casa Norte',client:'Cliente',author:'Arquitecta',revision:'B',date:'2026-12-09'};
 sheet.openingSchedule={enabled:true,x:280,y:20};
 const modelDimension={id:'m',type:'dimension' as const,x:20,y:20,x2:120,y2:20,offset:5,viewportIndex:0};
 const paperDimension={id:'p',type:'dimension' as const,x:10,y:10,x2:110,y2:10,offset:5};
 sheet.marks=[modelDimension,paperDimension];
 project.sheets=[sheet];
 const restored=projectSchema.parse(JSON.parse(JSON.stringify(project)));
 assert.equal(restored.sheets?.[0].titleBlock?.projectName,'Casa Norte');
 assert.equal(restored.sheets?.[0].openingSchedule?.enabled,true);
 assert.equal(paperDimensionLabel(modelDimension,sheet),`${(100*sheet.viewport.scale/1000).toFixed(2)} m`);
 assert.equal(paperDimensionLabel(paperDimension,sheet),'100.0 mm');
 assert.equal(projectSchema.safeParse({...project,sheets:[{...sheet,orientation:undefined,margins:undefined,openingSchedule:{enabled:true,x:400,y:20}}]}).success,false);
});
