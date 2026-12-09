import {newProject,type Entity,type Project} from './model';
export function demoProject():Project{
 const p=newProject();p.name='Casa Patio · Anteproyecto';
 const wall=(id:string,x:number,y:number,x2:number,y2:number):Entity=>({id,type:'wall',levelId:'ground',layerId:'walls',a:{x,y},b:{x:x2,y:y2},thickness:.18,height:2.8});
 p.entities=[wall('south',0,0,12,0),wall('east',12,0,12,9),wall('north',12,9,0,9),wall('west',0,9,0,0),wall('hall',7,0,7,9),wall('bedrooms',7,4.5,12,4.5),wall('bath',7,6.8,9.2,6.8),wall('bath-side',9.2,6.8,9.2,9),
 ...[{id:'living',name:'SALA / COMEDOR',a:{x:.12,y:.12},b:{x:6.88,y:5.5}},{id:'kitchen',name:'COCINA',a:{x:.12,y:5.6},b:{x:6.88,y:8.88}},{id:'bed1',name:'RECÁMARA PRINCIPAL',a:{x:7.12,y:.12},b:{x:11.88,y:4.38}},{id:'bed2',name:'RECÁMARA 02',a:{x:7.12,y:4.62},b:{x:11.88,y:6.68}},{id:'bathroom',name:'BAÑO',a:{x:7.12,y:6.92},b:{x:9.08,y:8.88}},{id:'storage',name:'VESTIDOR',a:{x:9.32,y:6.92},b:{x:11.88,y:8.88}}].map(r=>({...r,type:'room' as const,levelId:'ground',layerId:'rooms'})),
 ...[{id:'entry',wallId:'south',t:.18,width:1.1,flip:false},{id:'d1',wallId:'hall',t:.22,width:.9,flip:false},{id:'d2',wallId:'hall',t:.62,width:.9,flip:false},{id:'d3',wallId:'bath',t:.5,width:.8,flip:true},{id:'d4',wallId:'bath-side',t:.5,width:.8,flip:false}].map(o=>({...o,type:'door' as const,levelId:'ground',layerId:'openings',height:2.1,sill:0})),
 ...[{id:'w1',wallId:'south',t:.48,width:2.4},{id:'w2',wallId:'east',t:.23,width:2.2},{id:'w3',wallId:'east',t:.63,width:1.4},{id:'w4',wallId:'north',t:.73,width:2.8},{id:'w5',wallId:'west',t:.47,width:2.4}].map(o=>({...o,type:'window' as const,levelId:'ground',layerId:'openings',height:1.2,sill:1,flip:false})),
 {id:'dim1',type:'dimension',levelId:'ground',layerId:'annotations',a:{x:0,y:0},b:{x:12,y:0},offset:-1.15},
 {id:'dim2',type:'dimension',levelId:'ground',layerId:'annotations',a:{x:12,y:0},b:{x:12,y:9},offset:-1.15},
 {id:'dim3',type:'dimension',levelId:'ground',layerId:'annotations',a:{x:0,y:9},b:{x:7,y:9},offset:.8}];
 return p;
}
