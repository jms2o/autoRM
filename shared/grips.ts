import {projectSchema,type Project,type Point} from './model';
import {distance,openingPose,projectPoint,bounds} from './geometry';
import {arcPoint,degrees} from './shapeMath';
export type Grip={key:string;label:string;point:Point;value?:number};
export function grips(p:Project,id:string,scale=45):Grip[]{
 const e=p.entities.find(e=>e.id===id),c=p.components?.find(c=>c.id===id),gap=32/scale,out:Grip[]=[];
 const pt=(key:string,label:string,point:Point)=>out.push({key,label,point});
 const val=(key:string,label:string,value:number,point:Point)=>out.push({key,label,value,point});
 if(!e){if(c){pt('position','Posición',{x:c.x,y:c.y});for(const [i,key] of (['width','depth','height','z','angle'] as const).entries())val(key,({width:'Ancho',depth:'Fondo',height:'Altura',z:'Elevación',angle:'Giro'})[key],c[key],{x:c.x+(i-2)*gap,y:c.y+gap*2});if(c.kind==='stair')val('steps','Peldaños',c.steps??16,{x:c.x+3*gap,y:c.y+gap*2});if(c.kind==='ramp'||c.kind==='roof')val('thickness','Espesor vertical',c.thickness??.15,{x:c.x+3*gap,y:c.y+gap*2});}return out;}
 if(p.layers.find(l=>l.id===e.layerId)?.locked)return [];
 const b=bounds([e],p.blocks),center={x:(b.minX+b.maxX)/2,y:(b.minY+b.maxY)/2};let scalarIndex=0;
 const scalar=(key:string,label:string,value:number)=>val(key,label,value,{x:center.x+(scalarIndex++-1)*gap,y:b.maxY+gap});
 if('a'in e){pt('a','Inicio',e.a);pt('b','Final',e.b);if(e.type==='wall'){if(!e.styleId)scalar('thickness','Espesor',e.thickness);scalar('height','Altura',e.height);}if(e.type==='dimension')scalar('offset','Separación de cota',e.offset);if(e.type==='room'){pt('corner1','Esquina',{x:e.a.x,y:e.b.y});pt('corner2','Esquina',{x:e.b.x,y:e.a.y});}}
 if(e.type==='polygonRoom'||e.type==='polygonSlab'){(e.holes||[]).forEach((h,r)=>h.forEach((p,i)=>pt(`hole:${r}:${i}`,`Hueco ${r+1} · vértice ${i+1}`,p)));scalar('z','Elevación relativa',e.z);if(e.type==='polygonSlab')scalar('thickness','Espesor de losa',e.thickness);}
 if('points'in e)e.points.forEach((point,i)=>pt('vertex:'+i,'Vértice '+(i+1),point));
 if('center'in e){pt('center','Centro',e.center);pt('radius','Radio',arcPoint(e.center,e.radius,e.type==='arc'?e.startAngle+e.sweep/2:0));if(e.type==='arc'){pt('start','Inicio de arco',arcPoint(e.center,e.radius,e.startAngle));pt('end','Fin de arco',arcPoint(e.center,e.radius,e.startAngle+e.sweep));}}
 if('at'in e)pt('at','Posición',e.at);
 if(e.type==='text')scalar('size','Tamaño',e.size);
 if(e.type==='block'){scalar('scale','Escala',e.scale);scalar('angle','Giro',e.angle);}
 if(e.type==='hatch'&&e.pattern!=='solid')scalar('spacing','Separación',e.spacing);
 if(e.type==='line'||e.type==='circle'||e.type==='arc'||e.type==='polyline')scalar('strokeWidth','Grosor de trazo',e.strokeWidth??.025);
 if('wallId'in e){const w=p.entities.find(w=>w.id===e.wallId);if(w?.type==='wall'){const pose=openingPose(e,w);pt('position','Posición en muro',pose.center);for(const [i,key] of (['width','height','sill'] as const).entries())val(key,({width:'Ancho',height:'Altura',sill:'Antepecho'})[key],e[key],{x:pose.center.x+(i-1)*gap,y:pose.center.y+gap*2});}}
 return out;
}
export function dragGrip(p:Project,id:string,key:string,start:Point,end:Point,precise=false){
 const original=p.entities.find(e=>e.id===id),component=p.components?.find(c=>c.id===id),g=grips(p,id).find(g=>g.key===key);if(!g)throw Error('Control no disponible o capa bloqueada.');
 if(original&&'wallId'in original){const host=p.entities.find(e=>e.id===original.wallId);if(host&&p.layers.find(l=>l.id===host.layerId)?.locked)throw Error('El muro anfitrión está bloqueado.');}
 if(original?.type==='wall'&&p.entities.some(e=>'wallId'in e&&e.wallId===id&&p.layers.find(l=>l.id===e.layerId)?.locked))throw Error('Hay aberturas bloqueadas en este muro.');
 const dx=end.x-start.x,dy=end.y-start.y,step=precise?.001:.01,round=(v:number)=>Math.round(v/step)*step,move=(a:Point)=>({x:round(a.x+dx),y:round(a.y+dy)});
 if(dx===0&&dy===0)return p;
 let next:Project;
 if(component){const c={...component};if(key==='position'){c.x=round(c.x+dx);c.y=round(c.y+dy);}else Object.assign(c,{[key]:key==='angle'?degrees(g.value!+dy*30):key==='steps'?Math.round(g.value!+dy*5):round(g.value!+dy)});next={...p,components:p.components?.map(e=>e.id===id?c:e)};}
 else {const e=structuredClone(original!);
 if(g.value!==undefined){const value=key==='angle'?degrees(g.value+dy*30):key==='strokeWidth'?Math.round((g.value+dy*.05)*1000)/1000:round(g.value+dy);Object.assign(e,{[key]:value});}
 else if((key==='a'||key==='b')&&'a'in e)e[key]=move(e[key]);
 else if((key==='corner1'||key==='corner2')&&e.type==='room'){if(key==='corner1'){e.a.x=round(e.a.x+dx);e.b.y=round(e.b.y+dy);}else{e.b.x=round(e.b.x+dx);e.a.y=round(e.a.y+dy);}}
 else if(key.startsWith('hole:')&&(e.type==='polygonRoom'||e.type==='polygonSlab')){const [,r,i]=key.split(':').map(Number);e.holes![r][i]=move(e.holes![r][i]);}
 else if(key.startsWith('vertex:')&&'points'in e){const i=Number(key.split(':')[1]);e.points[i]=move(e.points[i]);}
 else if(key==='at'&&'at'in e)e.at=move(e.at);
 else if(key==='center'&&'center'in e)e.center=move(e.center);
 else if(key==='radius'&&'radius'in e)e.radius=round(distance(e.center,{x:g.point.x+dx,y:g.point.y+dy}));
 else if((key==='start'||key==='end')&&e.type==='arc'){const angle=degrees(Math.atan2(g.point.y+dy-e.center.y,g.point.x+dx-e.center.x)*180/Math.PI),last=degrees(e.startAngle+e.sweep),positive=e.sweep>0,span=(a:number,b:number)=>positive?degrees(b-a):-degrees(a-b);if(key==='start'){e.startAngle=angle;e.sweep=span(angle,last);}else e.sweep=span(e.startAngle,angle);}
 else if(key==='position'&&'wallId'in e){const w=p.entities.find(w=>w.id===e.wallId);if(w?.type==='wall')e.t=projectPoint({x:g.point.x+dx,y:g.point.y+dy},w.a,w.b).t;}
 next={...p,entities:p.entities.map(item=>item.id===id?e:item)};
 }
 const parsed=projectSchema.safeParse(next);if(!parsed.success)throw Error(parsed.error.issues[0].message);return parsed.data;
}
