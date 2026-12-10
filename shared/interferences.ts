import type {Project,Wall,Opening} from './model';
import {componentTriangles,type Vertex3 as V} from './componentGeometry';
import {wallPieces,distance,lerp,openingPose} from './geometry';
import {openingParts} from './openingGeometry';
import {openingStyle,openingIdentifier} from './openingStyles';
import {regionSolid,regionTriangles} from './polygons';
import {wallFootprints} from './wallJoin';
import {convexBody,solidContact,boxGap,mergeBoxes,type ConvexBody} from './solidContact';
import {projectFingerprint,reviewOptionsSchema,type ReviewOptions,type ReviewObject,type InterferenceReport,type InterferenceIssue} from './interferenceReport';
const TOL=1e-5,SUPPORT=.001;
type Body=ReviewObject&{pieces:ConvexBody[];hostId?:string;opening?:Opening};
class Limit extends Error{}
export async function reviewInterferences(project:Project,input:ReviewOptions,onProgress?:(message:string)=>void):Promise<InterferenceReport>{
 const options=reviewOptionsSchema.parse(input);if(options.levelIds.some(id=>!project.levels.some(l=>l.id===id)))throw Error('Nivel de revisión inexistente.');
 const sourceHash=await projectFingerprint(project),start=performance.now(),report:InterferenceReport={format:'trazo-interferences-v1',projectId:project.id,projectName:project.name,sourceHash,createdAt:new Date().toISOString(),options,complete:true,issues:[],unresolved:[],ignored:{nonSolids:0,hidden:0,expectedPairs:0},stats:{objects:0,pieces:0,candidates:0,tested:0,sweepPoses:0,milliseconds:0}};
 const bodies:Body[]=[],layers=new Map(project.layers.map(l=>[l.id,l])),levels=new Map(project.levels.map(l=>[l.id,l])),walls=new Map(project.entities.filter((e):e is Wall=>e.type==='wall').map(w=>[w.id,w]));let checks=0,lastProgress=0;
 const check=()=>{if(++checks>200000)throw new Limit('Límite de pruebas entre piezas (200000); quedaron pares sin revisar.');if(performance.now()-start>15000)throw new Limit('Límite de tiempo (15 s); quedaron pares o intervalos sin revisar.');};
 const progress=(message:string)=>{if(performance.now()-lastProgress>100){lastProgress=performance.now();onProgress?.(message);}};
 const unresolved=(ids:string[],reason:string)=>{report.complete=false;if(report.unresolved.length<2000)report.unresolved.push({ids,reason});else if(report.unresolved.length===2000)report.unresolved.push({ids:[],reason:'Lista truncada: hay casos adicionales sin resolver. '+reason});};
 const meta=(b:Body):ReviewObject=>({id:b.id,name:b.name,kind:b.kind,levelId:b.levelId,levelName:b.levelName,box:b.box});
 const addIssue=(category:InterferenceIssue['category'],a:Body,b:Body,value:number,point:V,measure:string,reason:string,angle?:number)=>{if(report.issues.length>=2000)throw new Limit('Límite de resultados (2000); quedaron pares sin revisar.');report.issues.push({id:category+':'+a.id+':'+b.id,category,a:meta(a),b:meta(b),value,point,measure,reason,...(angle===undefined?{}:{angle})});};
 function add(id:string,name:string,kind:Body['kind'],levelId:string,meshes:V[][][],fields:Partial<Pick<Body,'hostId'|'opening'>>={}){
  check();if(!meshes.length){unresolved([id],'Objeto sin piezas sólidas analizables.');return;}
  if(meshes.length>2048||report.stats.pieces+meshes.length>20000)throw new Limit('Límite de geometría (2048 piezas por objeto / 20000 totales). Hay objetos sin resolver.');
  try{const pieces=meshes.map(convexBody);bodies.push({id,name,kind,levelId,levelName:levels.get(levelId)?.name||levelId,pieces,box:mergeBoxes(pieces.map(p=>p.box)),...fields});report.stats.pieces+=pieces.length;}catch{unresolved([id],'No se pudo construir un sólido convexo válido; revisa dimensiones y contornos.');}
 }
 const prismParts=(mesh:V[][])=>Array.from({length:mesh.length/12},(_,i)=>mesh.slice(i*12,i*12+12));
 const visible=(layerId:string)=>options.includeHidden||!!layers.get(layerId)?.visible;
 const matches=(b:Body)=>(!options.levelIds.length||options.levelIds.includes(b.levelId))&&options.kinds.includes(b.kind);
 const pairMatches=(a:Body,b:Body)=>matches(a)||matches(b);
 const expected=(a:Body,b:Body)=>a.hostId===b.id||b.hostId===a.id;
 function contact(a:Body,b:Body,needDistance:boolean){
  let minimum=Infinity,penetration=0,point:V={x:0,y:0,z:0},distancePoint=point;
  for(const x of a.pieces)for(const y of b.pieces){check();if(boxGap(x.box,y.box)>Math.min(minimum,needDistance?options.distance:0)+TOL)continue;const r=solidContact(x,y,needDistance);if(r.distance<minimum){minimum=r.distance;distancePoint=r.point;}if(r.penetration>penetration){penetration=r.penetration;point=r.point;}}
  return {distance:minimum,penetration,point:penetration>TOL?point:distancePoint};
 }
 // Horizontal bearing contact is permitted, but a slab penetrating deeply into a wall is not.
 const support=(a:Body,b:Body,r:ReturnType<typeof contact>)=>{const slab=a.kind==='slab'||a.kind==='polygonSlab'?a:b.kind==='slab'||b.kind==='polygonSlab'?b:null,wall=a.kind==='wall'?a:b.kind==='wall'?b:null;return !!slab&&!!wall&&r.distance<=SUPPORT&&r.penetration<=SUPPORT&&Math.abs(slab.box.min.z-wall.box.max.z)<=SUPPORT;};
 try{
  progress('Preparando sólidos y huecos…');
  for(const c of project.components||[])add(c.id,c.name,c.kind,c.levelId,prismParts(componentTriangles(c,levels.get(c.levelId)?.elevation||0)));
  for(const e of project.entities){check();if(!visible(e.layerId)){report.ignored.hidden++;continue;}const z=levels.get(e.levelId)?.elevation||0;
   if(e.type==='wall'){
    const len=distance(e.a,e.b),angle=Math.atan2(e.b.y-e.a.y,e.b.x-e.a.x)*180/Math.PI;
    add(e.id,'Muro '+e.id.slice(0,8),'wall',e.levelId,wallPieces(e,project.entities).map(p=>{const at=lerp(e.a,e.b,(p.start+p.end)/(2*len));return componentTriangles({id:e.id,name:'Muro',kind:'beam',levelId:e.levelId,x:at.x,y:at.y,z:p.bottom,width:p.end-p.start,depth:e.thickness,height:p.top-p.bottom,angle},z);}));
   }else if(e.type==='polygonSlab')add(e.id,e.name,e.type,e.levelId,regionTriangles(e).map(t=>regionSolid({points:t},z+e.z,e.thickness)));
   else if(e.type==='door'||e.type==='window'){
    const host=walls.get(e.wallId);if(!host){unresolved([e.id],'Vano sin muro anfitrión.');continue;}if(!visible(host.layerId)){report.ignored.hidden++;continue;}
    const at=openingPose(e,host),meshes=e.styleId?openingParts(project,e,host).map(p=>p.triangles):[componentTriangles({id:e.id,name:'Vano',kind:'beam',levelId:e.levelId,x:at.center.x,y:at.center.y,z:e.sill,width:e.width,depth:.045,height:e.height,angle:at.angle*180/Math.PI},z)];
    add(e.id,openingIdentifier(project,e),e.type,e.levelId,meshes,{hostId:host.id,opening:e});
   }else{report.ignored.nonSolids++;if(e.type==='block')unresolved([e.id],'Símbolo 2D sin volumen: si representa mobiliario u obstáculo, modélalo como Mueble / obstáculo 3D.');}
  }
  // Existing joined-wall miter patches, split by opening heights, belong to a stable host wall.
  if(project.joinWalls){const wallBodies=new Map(bodies.filter(b=>b.kind==='wall').map(b=>[b.id,b]));const nodes=new Map<string,Wall[]>();for(const w of walls.values())if(wallBodies.has(w.id))for(const q of [w.a,w.b]){const k=w.levelId+':'+q.x.toFixed(7)+':'+q.y.toFixed(7);nodes.set(k,[...(nodes.get(k)||[]),w]);}
   for(const list of nodes.values())for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){check();const a=list[i],b=list[j],z=levels.get(a.levelId)?.elevation||0,pa=wallPieces(a,project.entities),pb=wallPieces(b,project.entities),heights=[...new Set([...pa,...pb].flatMap(p=>[p.bottom,p.top]))].sort((a,b)=>a-b),owner=wallBodies.get(a.id<b.id?a.id:b.id)!;
    for(let k=0;k<heights.length-1;k++){const bottom=heights[k],top=heights[k+1],middle=(bottom+top)/2,fragments=(w:Wall,pieces:typeof pa)=>pieces.filter(p=>p.bottom<middle&&p.top>middle).map(p=>({...w,a:lerp(w.a,w.b,p.start/distance(w.a,w.b)),b:lerp(w.a,w.b,p.end/distance(w.a,w.b))}));
     const fa=fragments(a,pa),fb=fragments(b,pb);for(const x of fa)for(const y of fb)for(const patch of (check(),wallFootprints([x,y],true)).slice(2))for(const triangle of regionTriangles({points:patch})){owner.pieces.push(convexBody(regionSolid({points:triangle},z+bottom,top-bottom)));report.stats.pieces++;if(report.stats.pieces>20000||owner.pieces.length>2048)throw new Limit('Límite de detalle de uniones; hay esquinas sin revisar.');}
    }owner.box=mergeBoxes(owner.pieces.map(p=>p.box));
   }
  }
  report.stats.objects=bodies.length;
  if(options.categories.some(c=>c!=='sweep')){
   const ordered=[...bodies].sort((a,b)=>a.box.min.x-b.box.min.x||a.id.localeCompare(b.id)),clearance=options.categories.includes('clearance')?options.distance:0;
   for(let i=0;i<ordered.length;i++)for(let j=i+1;j<ordered.length&&ordered[j].box.min.x<=ordered[i].box.max.x+clearance+TOL;j++){
    check();const a=ordered[i],b=ordered[j];if(!pairMatches(a,b)||boxGap(a.box,b.box)>clearance+TOL)continue;if(++report.stats.candidates>50000)throw new Limit('Límite de pares candidatos (50000). Usa filtros o divide el proyecto.');if(expected(a,b)){report.ignored.expectedPairs++;continue;}
    const r=contact(a,b,clearance>0);report.stats.tested++;if(support(a,b,r)||(project.joinWalls&&a.kind==='wall'&&b.kind==='wall'&&a.levelId===b.levelId&&r.distance<=SUPPORT)){report.ignored.expectedPairs++;continue;}
    if(r.penetration>TOL){if(options.categories.includes('intersection'))addIssue('intersection',a,b,r.penetration,r.point,'Penetración por pieza convexa (m)','Solapamiento físico sin relación prevista reconocida. La magnitud es la máxima profundidad SAT entre piezas, no volumen ni penetración global de la unión.');}
    else if(clearance>0&&r.distance<clearance-TOL)addIssue('clearance',a,b,r.distance,r.point,'Distancia mínima (m)',`Separación geométrica menor de ${clearance} m; no es una exigencia normativa.`);
    progress(`Revisando pares: ${report.stats.tested}…`);
   }
  }
  if(options.categories.includes('sweep')){
   for(const door of bodies.filter(b=>b.kind==='door'&&b.opening)){
    const o=door.opening!,host=walls.get(o.wallId)!,style=openingStyle(project,o);if(style&&style.operation!=='hinged')continue;
    const angle=Math.atan2(host.b.y-host.a.y,host.b.x-host.a.x)*180/Math.PI,center=openingPose(o,host).center,z=(levels.get(o.levelId)?.elevation||0)+o.sill;
    // Motion is bounded about the hinge, but broad-phase bounds are centred on the opening.
    const radius=o.width+.15,extent=o.width*1.5+.15,sweepBox={min:{x:center.x-extent,y:center.y-extent,z},max:{x:center.x+extent,y:center.y+extent,z:z+o.height}};
    for(const other of bodies){check();if(other.id===door.id||expected(door,other)||!pairMatches(door,other)||boxGap(sweepBox,other.box)>TOL)continue;if(++report.stats.candidates>50000)throw new Limit('Límite de pares candidatos de barrido (50000).');
     const poses=new Map<number,ReturnType<typeof contact>>();let hit:{r:ReturnType<typeof contact>;angle:number}|undefined,uncertain=false;
     const evaluate=(degrees:number)=>{const cached=poses.get(degrees);if(cached)return cached;check();if(++report.stats.sweepPoses>50000)throw new Limit('Límite de posiciones de barrido (50000).');const ratio=degrees/90;
      const meshes=style?openingParts(project,{...o,openRatio:ratio},host).filter(p=>p.role==='panel').map(p=>p.triangles):[componentTriangles({id:o.id,name:'Hoja genérica',kind:'beam',levelId:o.levelId,x:center.x-Math.cos(angle*Math.PI/180)*o.width/2+Math.cos((angle+(o.flip?-1:1)*degrees)*Math.PI/180)*o.width/2,y:center.y-Math.sin(angle*Math.PI/180)*o.width/2+Math.sin((angle+(o.flip?-1:1)*degrees)*Math.PI/180)*o.width/2,z:o.sill,width:o.width,depth:.045,height:o.height,angle:angle+(o.flip?-1:1)*degrees},levels.get(o.levelId)?.elevation||0)];
      const pieces=meshes.map(convexBody);let d=Infinity,penetration=0,point:V=center as V;for(const a of pieces)for(const b of other.pieces){check();const bound=boxGap(a.box,b.box);if(bound>d)continue;const r=solidContact(a,b,true);if(r.distance<d){d=r.distance;point=r.point;}if(r.penetration>penetration){penetration=r.penetration;point=r.point;}}
      const result={distance:d,penetration,point};poses.set(degrees,result);if(d<=TOL)hit={r:result,angle:degrees};return result;
     };
     evaluate(0);evaluate(options.sweepAngle);const intervals:[number,number][]=[[0,options.sweepAngle]];
     while(intervals.length&&!hit){check();const [a,b]=intervals.pop()!,ra=evaluate(a),rb=evaluate(b),movement=2*radius*Math.sin((b-a)*Math.PI/720);if(Math.min(ra.distance,rb.distance)>movement+TOL)continue;if(b-a<=.25||poses.size>=512){uncertain=true;continue;}const mid=(a+b)/2;evaluate(mid);intervals.push([a,mid],[mid,b]);}
     if(hit){const h=hit as {r:ReturnType<typeof contact>;angle:number};addIssue('sweep',door,other,h.r.penetration,h.r.point,'Penetración en una posición del barrido (m)',`Contacto o intersección confirmado de una hoja a ${h.angle.toFixed(2)}°. Se revisa de 0 a ${options.sweepAngle}°, independientemente de la apertura actual.`,h.angle);}
     else if(uncertain)unresolved([door.id,other.id],'Barrido no resuelto entre posiciones separadas hasta 0.25° o 512 poses. No se garantiza ausencia de contacto en esos intervalos.');
     progress(`Revisando barridos: ${report.stats.sweepPoses} posiciones…`);
    }
   }
  }
 }catch(error){unresolved([],error instanceof Limit?error.message:'No se pudo completar la geometría; los resultados parciales no cubren todos los objetos.');}
 report.stats.objects=bodies.length;report.stats.milliseconds=Math.round(performance.now()-start);return report;
}
