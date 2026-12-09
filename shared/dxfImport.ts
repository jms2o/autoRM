import {projectSchema,uid,type Entity,type Point,type Project} from './model';

type Pair={code:number;value:string};
const numeric=(pairs:Pair[],code:number,fallback=NaN)=>{const raw=pairs.find(p=>p.code===code)?.value;return raw===undefined?fallback:Number(raw);};
const string=(pairs:Pair[],code:number,fallback='')=>pairs.find(p=>p.code===code)?.value||fallback;
const finite=(...values:number[])=>values.every(Number.isFinite);
const point=(pairs:Pair[],x:number,y:number,factor:number):Point=>({x:numeric(pairs,x)*factor,y:numeric(pairs,y)*factor});
const units:Record<number,number>={1:.0254,2:.3048,4:.001,5:.01,6:1,7:1000,14:.1};

/** Reads supported 2D ASCII DXF entities. No blocks, splines, 3D solids or bulge approximation. */
export function importDxf(source:string,project:Project,levelId:string,unit:'auto'|'m'|'mm'='auto'){
 if(source.length>8*1024*1024||source.includes('\0'))throw new Error('Usa un DXF ASCII de hasta 8 MB.');
 const lines=source.replace(/^\uFEFF/,'').split(/\r\n|\n|\r/);if(lines.length%2===1&&lines.at(-1)==='')lines.pop();
 if(lines.length%2||lines.length>500000)throw new Error('El DXF no contiene pares de código y valor válidos.');
 const pairs:Pair[]=[];for(let i=0;i<lines.length;i+=2){const code=Number(lines[i].trim());if(!Number.isInteger(code)||code<0||code>1071)throw new Error('Código DXF no válido.');pairs.push({code,value:lines[i+1].trim()});}
 if(!pairs.some(p=>p.code===0&&p.value==='SECTION')||!pairs.some(p=>p.code===0&&p.value==='EOF'))throw new Error('No es un archivo DXF ASCII completo.');
 const header=pairs.findIndex(p=>p.code===9&&p.value==='$INSUNITS'),declared=header>=0?Number(pairs[header+1]?.value):0;
 const factor=unit==='m'?1:unit==='mm'?.001:declared===0||!Number.isFinite(declared)?1:units[declared];
 if(!factor)throw new Error('Unidad DXF no compatible. Elige metros o milímetros antes de importar.');
 let section='',inside=false,skipped=0;const entities:Entity[]=[],layers=[...project.layers],layerIds=new Map<string,string>();
 function layer(name:string){const label=name.slice(0,60)||'Importado';const key=label.toLowerCase();if(!layerIds.has(key)){const id=uid();layerIds.set(key,id);layers.push({id,name:label,color:'#9bb6cf',visible:true,locked:false});}return layerIds.get(key)!;}
 function push(entity:Entity){if(entities.length>=10000)throw new Error('Máximo 10 000 objetos por importación.');entities.push(entity);}
 for(let i=0;i<pairs.length;){const p=pairs[i];if(p.code===0&&p.value==='SECTION'){section=string(pairs.slice(i+1,i+2),2);i+=2;continue;}if(p.code===0&&p.value==='ENDSEC'){section='';i++;continue;}if(section!=='ENTITIES'||p.code!==0){i++;continue;}
  const type=p.value,start=i+1;let end=start;while(end<pairs.length&&pairs[end].code!==0)end++;const data=pairs.slice(start,end);i=end;
  if(type==='ENDSEC')continue;if(type==='EOF')break;
  const base={id:uid(),levelId,layerId:layer(string(data,8,'0'))},z=numeric(data,30,0);
  if(type==='POLYLINE'){
   const vertices:Point[]=[];let invalid=!!(numeric(data,70,0)&(8|16|64));while(i<pairs.length&&pairs[i].code===0&&pairs[i].value==='VERTEX'){const at=i+1;let to=at;while(to<pairs.length&&pairs[to].code!==0)to++;const v=pairs.slice(at,to);vertices.push(point(v,10,20,factor));if(numeric(v,42,0)!==0||numeric(v,30,0)!==0)invalid=true;i=to;}if(pairs[i]?.value==='SEQEND'){i++;while(i<pairs.length&&pairs[i].code!==0)i++;}
   if(!invalid&&vertices.length>=2&&vertices.length<=256&&vertices.every(v=>finite(v.x,v.y)))push({...base,type:'polyline',points:vertices,closed:!!(numeric(data,70,0)&1)});else skipped++;continue;
  }
  if(z!==0){skipped++;continue;}
  if(type==='LINE'){const a=point(data,10,20,factor),b=point(data,11,21,factor);if(finite(a.x,a.y,b.x,b.y)&&Math.hypot(b.x-a.x,b.y-a.y)>.001)push({...base,type:'line',a,b});else skipped++;}
  else if(type==='CIRCLE'||type==='ARC'){const center=point(data,10,20,factor),radius=numeric(data,40)*factor;if(!finite(center.x,center.y,radius)||radius<=0){skipped++;continue;}if(type==='CIRCLE')push({...base,type:'circle',center,radius});else{const startAngle=numeric(data,50)*Math.PI/180,endAngle=numeric(data,51)*Math.PI/180,sweep=((endAngle-startAngle)%(Math.PI*2)+Math.PI*2)%(Math.PI*2);if(!finite(startAngle,endAngle)||sweep<.00001){skipped++;continue;}push({...base,type:'arc',center,radius,startAngle,sweep});}}
  else if(type==='TEXT'){const at=point(data,10,20,factor),text=string(data,1).slice(0,500),size=numeric(data,40)*factor;if(finite(at.x,at.y,size)&&size>=.05&&size<=10&&text)push({...base,type:'text',at,text,size});else skipped++;}
  else if(type==='LWPOLYLINE'){const xs=data.filter(p=>p.code===10).map(p=>Number(p.value)*factor),ys=data.filter(p=>p.code===20).map(p=>Number(p.value)*factor),bulged=data.some(p=>p.code===42&&Number(p.value)!==0),points=xs.map((x,j)=>({x,y:ys[j]}));if(!bulged&&xs.length===ys.length&&points.length>=2&&points.length<=256&&points.every(v=>finite(v.x,v.y)))push({...base,type:'polyline',points,closed:!!(numeric(data,70,0)&1)});else skipped++;}
  else skipped++;
 }
 if(!entities.length)throw new Error('El DXF no contiene geometría 2D compatible (LINE, CIRCLE, ARC, TEXT o polilíneas).');
 const candidate={...project,layers,entities:[...project.entities,...entities]};const validated=projectSchema.safeParse(candidate);if(!validated.success)throw new Error('DXF incompatible: '+validated.error.issues[0].message);
 return {project:validated.data,ids:entities.map(e=>e.id),imported:entities.length,skipped,unit:unit==='auto'?(declared?`código ${declared}`:'metros asumidos'):unit};
}
