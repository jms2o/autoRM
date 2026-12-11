import {newProject,projectSchema,type Project} from '../shared/model';
import {newWallStyle,saveWallStyle,assignWallStyle} from '../shared/wallStyles';
import {newOpeningStyle,saveOpeningStyle,assignOpeningStyle} from '../shared/openingStyles';
export function ifcFixture():Project{
 let p=newProject();p.id='synthetic-ifc-v019';p.dxfUnit='mm';p.name="Ensayo IFC · Muñoz & O'Connor \\ Planta";p.levels=[{id:'ground',name:'Nivel ±0',elevation:-.5,height:3},{id:'upper',name:'Nivel superior',elevation:3.2,height:2.8}];
 p.entities=[
  {id:'wall-main',type:'wall',levelId:'ground',layerId:'walls',a:{x:0,y:0},b:{x:8,y:0},thickness:.18,height:3},
  {id:'wall-angle',type:'wall',levelId:'upper',layerId:'walls',a:{x:12,y:1},b:{x:16,y:4},thickness:.2,height:2.8},
  {id:'wall-join',type:'wall',levelId:'ground',layerId:'walls',a:{x:8,y:0},b:{x:8,y:6},thickness:.18,height:3},
  {id:'door',type:'door',levelId:'ground',layerId:'openings',wallId:'wall-main',t:.25,width:.9,height:2.1,sill:0,flip:true,hand:'right',openRatio:.65,tag:'P-01'},
  {id:'window',type:'window',levelId:'ground',layerId:'openings',wallId:'wall-main',t:.7,width:1.4,height:1.2,sill:1,flip:false,tag:'V-01'},
  {id:'old-door',type:'door',levelId:'upper',layerId:'openings',wallId:'wall-angle',t:.5,width:.8,height:2,sill:0,flip:false},
  {id:'space-rect',type:'room',levelId:'ground',layerId:'rooms',a:{x:0,y:1},b:{x:6,y:5},name:'Espacio rectangular'},
  {id:'slab-hole',type:'polygonSlab',levelId:'upper',layerId:'drawing',points:[{x:0,y:0},{x:8,y:0},{x:8,y:6},{x:0,y:6}],holes:[[{x:2,y:2},{x:2,y:4},{x:4,y:4},{x:4,y:2}]],name:'Losa perforada',z:0,thickness:.2},
  {id:'space-hole',type:'polygonRoom',levelId:'upper',layerId:'rooms',points:[{x:0,y:0},{x:8,y:0},{x:8,y:6},{x:5,y:6},{x:5,y:5},{x:0,y:5}],holes:[[{x:2,y:2},{x:4,y:2},{x:4,y:4},{x:2,y:4}]],name:'Espacio con patio',z:.2},
  {id:'cad',type:'line',levelId:'ground',layerId:'drawing',a:{x:20,y:20},b:{x:21,y:21}},
  {id:'note',type:'text',levelId:'ground',layerId:'annotations',at:{x:1,y:2},text:'No convertir a objeto BIM',size:.2}
 ];
 const style=newWallStyle();style.id='style-wall';style.name='Mampostería y aplanado';style.layers[0].material='Aplanado ñ';p=assignWallStyle(saveWallStyle(p,style),['wall-main'],style.id);
 for(const kind of ['door','window'] as const){const s=newOpeningStyle(kind);s.id='style-'+kind;s.name='Estilo '+kind;p=assignOpeningStyle(saveOpeningStyle(p,s),[kind],s.id);}
 p.components=[
  {id:'slab-rect',kind:'slab',levelId:'ground',name:'Losa rectangular',x:3,y:3,z:-.2,width:8,depth:6,height:.2,angle:15},
  {id:'stairs',kind:'stair',levelId:'ground',name:'Escalera recta',x:10,y:6,z:0,width:1.2,depth:4,height:3,angle:30,steps:15},
  {id:'ramp',kind:'ramp',levelId:'ground',name:'Rampa inclinada',x:-4,y:6,z:.2,width:2,depth:5,height:1,angle:-20,thickness:.2},
  {id:'roof',kind:'roof',levelId:'upper',name:'Cubierta dos aguas',x:3,y:3,z:3,width:8,depth:6,height:1.2,angle:10,thickness:.18,roofStyle:'gable'},
  {id:'roof-mono',kind:'roof',levelId:'upper',name:'Cubierta una agua',x:14,y:7,z:2.8,width:3,depth:4,height:1,angle:45,thickness:.12,roofStyle:'mono'},
  {id:'column-out',kind:'column',levelId:'ground',name:'Columna fuera de alcance',x:20,y:0,z:0,width:.3,depth:.3,height:3,angle:0}
 ];return projectSchema.parse(p);
}
