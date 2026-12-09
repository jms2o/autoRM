import test from 'node:test';
import assert from 'node:assert/strict';
import {commandCatalog,resolveCommand,suggestCommands,parsePointInput,parseToggle} from '../shared/commands';
import {parseLayout,visibleLayout} from '../shared/layout';
import {translateSelection} from '../shared/selection';
import {newProject,projectSchema,type Wall,type Opening} from '../shared/model';

test('los comandos admiten alias en español, inglés y prefijo global',()=>{
 for(const name of ['LINE','L','línea','_line'])assert.equal(resolveCommand(name)?.definition.tool,'line');
 assert.equal(resolveCommand('co')?.definition.tool,'copy');assert.equal(resolveCommand('Z E')?.definition.action,'zoom');assert.deepEqual(resolveCommand('Z E')?.args,['E']);assert.equal(resolveCommand('TRIM')?.definition.tool,'trim');assert.equal(resolveCommand('FILLET')?.definition.tool,'fillet');assert.equal(resolveCommand('SPLINE'),null);assert.deepEqual(suggestCommands('2'),[]);
});
test('el catálogo no contiene alias ambiguos ni comandos sin acción',()=>{
 const aliases=new Map<string,string>();for(const c of commandCatalog){assert.ok(!!c.tool!==!!c.action);for(const a of [c.name,...c.aliases]){const key=a.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();assert.ok(!aliases.has(key)||aliases.get(key)===c.name);aliases.set(key,c.name);}}
 assert.ok(suggestCommands('cop').some(c=>c.name==='COPY'));assert.deepEqual(suggestCommands('@5,0'),[]);
});
test('coordenadas absolutas, relativas y polares conservan precisión',()=>{
 assert.deepEqual(parsePointInput('-.5, +.25',null,null),{x:-.5,y:.25});
 assert.deepEqual(parsePointInput('@5,0',{x:2,y:3},null),{x:7,y:3});
 const p=parsePointInput('@5<90',{x:2,y:3},null);assert.ok(Math.abs(p.x-2)<1e-10);assert.ok(Math.abs(p.y-8)<1e-10);
 assert.deepEqual(parsePointInput('2.5',{x:0,y:0},null),{x:2.5,y:0});
});
test('la distancia numérica sigue la dirección del cursor y rechaza entradas inválidas',()=>{
 const p=parsePointInput('4',{x:1,y:1},{x:1,y:9});assert.ok(Math.abs(p.x-1)<1e-10);assert.equal(p.y,5);
 for(const input of ['@2,3','@5<90','5'])assert.throws(()=>parsePointInput(input,null,null));
 for(const input of ['NaN,0','Infinity,2','100001,0','-2','0'])assert.throws(()=>parsePointInput(input,{x:0,y:0},null));
});
test('ON y OFF son explícitos; una opción inválida no alterna el estado',()=>{
 assert.equal(parseToggle([],true),false);assert.equal(parseToggle(['ON'],false),true);assert.equal(parseToggle(['OFF'],true),false);assert.throws(()=>parseToggle(['maybe'],true));
});
test('el modo ampliado conserva los paneles preferidos para restaurarlos',()=>{
 const layout=parseLayout('{"left":true,"right":false,"tools":true}');
 assert.deepEqual(visibleLayout(layout,true),{left:false,right:false,tools:false});
 assert.deepEqual(visibleLayout(layout,false),layout);assert.equal(layout.left,true);assert.equal(parseLayout('invalid').right,true);assert.equal(parseLayout('{"left":"false"}').left,false);
});
const wall:Wall={id:'wall',type:'wall',levelId:'ground',layerId:'walls',a:{x:0,y:0},b:{x:10,y:0},height:3,thickness:.2};
const door:Opening={id:'door',type:'door',levelId:'ground',layerId:'openings',wallId:'wall',t:.5,width:1,height:2,sill:0,flip:false};
test('COPY conserva originales y crea aberturas asociadas al nuevo muro',()=>{
 const p=newProject();p.entities=[wall,door];const result=translateSelection(p,['wall'],3,4,true);
 assert.equal(p.entities.length,2);assert.equal(result.project.entities.length,4);assert.deepEqual(result.project.entities[0],wall);
 const newWall=result.project.entities.find(e=>e.type==='wall'&&e.id!=='wall') as Wall;
 const newDoor=result.project.entities.find(e=>e.type==='door'&&e.id!=='door') as Opening;
 assert.deepEqual(newWall.a,{x:3,y:4});assert.equal(newDoor.wallId,newWall.id);assert.equal(newDoor.t,door.t);assert.ok(projectSchema.safeParse(result.project).success);
});
test('COPY no duplica dos veces una abertura seleccionada junto con su muro',()=>{
 const p=newProject();p.entities=[wall,door];assert.equal(translateSelection(p,['wall','door'],0,4,true).project.entities.length,4);
});
test('MOVE respeta capas bloqueadas y desplaza una abertura a lo largo de su muro',()=>{
 const p=newProject();p.entities=[wall,door];p.layers.find(l=>l.id==='walls')!.locked=true;
 assert.throws(()=>translateSelection(p,['wall'],4,0));
 const result=translateSelection(p,['door'],2,0);assert.equal((result.project.entities[1] as Opening).t,.7);assert.deepEqual(result.project.entities[0],wall);
});
