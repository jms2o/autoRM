import {dxfLineweights} from './cadSchema';
import {projectSchema,primitiveSchema,entitySchema,uid,type Entity,type Primitive,type Project,type Point,type BlockDefinition} from './model';

import {polylineExtents} from './cadCurves';

import {expandBlock} from './drawing';

import {aciColor} from './cadAppearance';

import {dxfRecords,headerValue,dxfString,num,str,reportFor,finishReport,unitCodes,unitFactors,type DxfUnit,type Pair,type DxfRecord,type DxfItem} from './dxfExchange';

const degree=(n:number)=>((n%360)+360)%360;

const factors:Record<number,number>={1:.0254,2:.3048,3:1609.344,4:.001,5:.01,6:1,7:1000,8:.0000000254,9:.0000254,10:.9144,11:1e-10,12:1e-9,13:1e-6,14:.1};

export function importDxf(source:string,project:Project,levelId:string,unit:'auto'|DxfUnit='auto'){

 if(!project.levels.some(l=>l.id===levelId))throw Error('Nivel de destino inexistente.');const {records,header}=dxfRecords(source),report=reportFor('import'),version=headerValue(header,'$ACADVER')||'Sin declarar',code=Number(headerValue(header,'$INSUNITS')||0),factor=unit!=='auto'?unitFactors[unit]:code===0?1:factors[code];if(!factor)throw Error('Unidades DXF no admitidas: selecciona una unidad explícita.');const used=unit!=='auto'?unit:(Object.keys(unitCodes) as DxfUnit[]).find(u=>unitCodes[u]===code)||'m';report.sourceVersion=version;report.factor=factor;report.unit=unit==='auto'?code===0?'m (asumidos)':`código ${code}`:unit;if(code===0&&unit==='auto')report.warnings.push('Archivo sin unidades: se asumen metros. Revisa una distancia conocida o selecciona otra unidad antes de aplicar.');report.warnings.push('Sólo geometría 2D en Z=0 del espacio modelo; nada se convierte en objetos arquitectónicos. Recursos, estilos avanzados, metadatos CAD y asociaciones no cubiertos no se conservan.');

 const layers=[...project.layers],blocks=[...project.blocks],entities:Entity[]=[],layerMap=new Map<string,string>(),rawBlocks=new Map<string,{record:DxfRecord;children:DxfRecord[]}>(),built=new Map<string,BlockDefinition|null>(),fonts=new Map<string,string>(),lineTypes=[...(project.cadLineTypes||[])];let totalCreated=0;const partialBlocks=new Set<string>();

 const item=(r:DxfRecord):DxfItem=>({index:r.index,type:r.type,scope:r.scope,handle:str(r.data,5)||undefined,layer:dxfString(str(r.data,8,'0')),status:'preserved',count:0,reasons:[]});

 const warn=(i:DxfItem,reason:string)=>{i.status='approximated';i.reasons.push(reason);};

 function layer(name:string){const key=name.toLocaleLowerCase();if(layerMap.has(key))return layerMap.get(key)!;if(layers.length>=100)throw Error('La importación supera el límite de 100 capas.');const id=uid();layers.push({id,name:(name||'0').slice(0,60),color:'#ffffff',visible:true,locked:false,cad:{name:name||'0',aci:7,lineweight:-3,lineType:'CONTINUOUS'}});layerMap.set(key,id);return id;}

 const point=(d:Pair[],x=10,y=20):Point=>({x:num(d,x)*factor,y:num(d,y)*factor});

 const appearance=(r:DxfRecord,i:DxfItem)=>{const d=r.data,aci=num(d,62,256),trueColor=num(d,420),lineweight=num(d,370,-1),lineType=str(d,6,'BYLAYER');if(!dxfLineweights.includes(lineweight))warn(i,'Lineweight no estándar: conservado como dato; se aproxima al valor DXF más cercano al exportar.');if(d.some(p=>[39,440,347,1001].includes(p.code)))warn(i,'Espesor 3D, transparencia, material CAD o datos extendidos no conservados.');if(!['BYLAYER','BYBLOCK','CONTINUOUS'].includes(lineType)&&!lineTypes.some(t=>t.name===lineType))warn(i,'Tipo de línea no disponible; se representa continuo.');return {aci:Math.abs(aci),...(Number.isFinite(trueColor)?{color:'#'+Math.round(trueColor).toString(16).padStart(6,'0')}:{}),lineweight,lineType,lineTypeScale:num(d,48,1),visible:num(d,60,0)!==1};};

 // Table records are read before any graphical record, preserving layers even when empty.

 for(const r of records.filter(r=>r.scope==='TABLES')){if(r.type==='LAYER'){const name=dxfString(str(r.data,2,'0')),id=layer(name),l=layers.find(l=>l.id===id)!,aci=num(r.data,62,7),color=num(r.data,420),flags=num(r.data,70,0);Object.assign(l,{color:Number.isFinite(color)?'#'+Math.round(color).toString(16).padStart(6,'0'):aciColor(aci),visible:aci>=0&&!(flags&1),locked:!!(flags&4),cad:{name,aci:Math.abs(aci),lineweight:num(r.data,370,-3),lineType:str(r.data,6,'CONTINUOUS'),trueColor:Number.isFinite(color),frozen:!!(flags&1)}});}if(r.type==='STYLE')fonts.set(str(r.data,2),str(r.data,3));if(r.type==='LTYPE'){const name=str(r.data,2),complex=r.data.some(p=>p.code===74&&Number(p.value)!==0);if(complex){report.warnings.push('Tipo de línea complejo '+name+': no se conservan símbolos/textos del patrón.');continue;}const pattern=r.data.filter(p=>p.code===49).map(p=>Number(p.value)*factor*Number(headerValue(header,'$LTSCALE')||1));if(pattern.length>64)continue;const existing=lineTypes.find(t=>t.name===name);if(existing&&JSON.stringify(existing.pattern)!==JSON.stringify(pattern)){report.warnings.push('Conflicto de tipo de línea '+name+': se conserva el patrón existente.');}else if(!existing)lineTypes.push({name,description:str(r.data,3),pattern});}}

 let current:{record:DxfRecord;children:DxfRecord[]}|undefined;

 for(const r of records.filter(r=>r.scope==='BLOCKS')){if(r.type==='BLOCK'){current={record:r,children:[]};rawBlocks.set(str(r.data,2),current);}else if(r.type==='ENDBLK')current=undefined;else current?.children.push(r);}

 function primitive(r:DxfRecord,i:DxfItem,origin=false):Primitive{

  const d=r.data,base={id:uid(),levelId,layerId:layer(dxfString(str(d,8,'0'))),cad:appearance(r,i)};

  if(num(d,67,0)===1||str(d,410,'Model')!=='Model')throw Error('Entidad del espacio papel; no se importa como modelo.');

  if([30,31,38].some(c=>Math.abs(num(d,c,0))>1e-9)||Math.abs(num(d,210,0))+Math.abs(num(d,220,0))>1e-9||Math.abs(num(d,230,1)-1)>1e-9)throw Error('Entidad 3D/elevación/OCS distinto de +Z no soportado; no se proyecta silenciosamente.');

  let e:Primitive;

  if(r.type==='LINE')e={...base,type:'line',a:point(d),b:point(d,11,21)};

  else if(r.type==='CIRCLE')e={...base,type:'circle',center:point(d),radius:num(d,40)*factor};

  else if(r.type==='ARC'){const startAngle=degree(num(d,50)),sweep=degree(num(d,51)-num(d,50));e={...base,type:'arc',center:point(d),radius:num(d,40)*factor,startAngle,sweep};}

  else if(r.type==='LWPOLYLINE'||r.type==='POLYLINE'){const points:Point[]=[],bulges:number[]=[];let vertex:Pair[]=[];const flush=()=>{if(!vertex.length)return;points.push(point(vertex));bulges.push(num(vertex,42,0));vertex=[];};for(const pair of d){if(pair.code===10){flush();vertex=[pair];}else if(vertex.length)vertex.push(pair);}flush();const width=num(d,43,0)*factor;if(d.some(p=>(p.code===40||p.code===41)&&Number(p.value)!==0))warn(i,'Anchos variables de polilínea omitidos; se conserva su eje y bulges.');e={...base,type:'polyline',points,bulges,closed:!!(num(d,70,0)&1),cad:{...base.cad,...(width>0?{polylineWidth:width}:{})}};}

  else if(r.type==='SOLID'||r.type==='TRACE'){const points=[point(d),point(d,11,21),point(d,13,23),point(d,12,22)];if(Math.hypot(points[2].x-points[3].x,points[2].y-points[3].y)<1e-8)points.splice(2,1);e={...base,type:'polyline',points,closed:true};warn(i,'SOLID/TRACE a contorno; no se conserva relleno ni espesor.');}

  else if(['TEXT','MTEXT','ATTRIB'].includes(r.type)){const m=r.type==='MTEXT',raw=m?d.filter(p=>p.code===3||p.code===1).map(p=>p.value).join(''):str(d,1),plain=raw.replace(/\\P/g,'\n');let text=plain;if(m){text=text.replace(/\\[A-Za-z][^;]*;/g,'').replace(/[{}]/g,'').replace(/\\[LlOoKk]/g,'');warn(i,'MTEXT convertido a texto plano: pierde formato enriquecido, columnas, anchura de ajuste y asociación.');}if(r.type==='ATTRIB')warn(i,'Valor de atributo convertido a texto independiente; pierde etiqueta y vínculo de atributo.');text=dxfString(text);const font=fonts.get(str(d,7,'STANDARD'))||'txt';warn(i,'Fuente CAD '+font+' sustituida en pantalla por fuente disponible; se conserva su nombre para DXF.');let at=point(d),h=num(d,72,0),v=num(d,73,0);if(!m&&(h||v)&&d.some(p=>p.code===11))at=point(d,11,21);if(h>2){h=0;warn(i,'Alineación ajustada/encajada de TEXT aproximada como izquierda.');}e={...base,type:'text',at,text,size:num(d,40)*factor,rotation:num(d,50,0),widthFactor:num(d,41,1),alignment:h===1?'center':h===2?'right':'left',vertical:v===3?'top':v===2?'middle':v===1?'bottom':'baseline',textFlags:num(d,71,0)&6,cad:{...base.cad,font,textStyle:str(d,7,'STANDARD')}};if(m){if(d.some(p=>p.code===50)&&!d.some(p=>p.code===11))warn(i,'MTEXT con código 50 sin vector: giro interpretado en grados como en las muestras LibreCAD/ezdxf; verificar con el archivo de origen.');e.rotation=degree(num(d,50,0));e.widthFactor=1;const attach=num(d,71,1);e.alignment=attach%3===2?'center':attach%3===0?'right':'left';e.vertical=attach<=3?'top':attach<=6?'middle':'bottom';e.textFlags=0;if(d.some(p=>p.code===11))e.rotation=Math.atan2(num(d,21,0),num(d,11,1))*180/Math.PI;}}

  else throw Error('Tipo DXF no soportado en el modelo 2D actual.');

  if(e.type==='line'&&Math.hypot(e.b.x-e.a.x,e.b.y-e.a.y)<.000001)throw Error('LINE de longitud menor de 0.000001 m.');if(e.type==='polyline'){if(e.points.slice(1).some((p,j)=>Math.hypot(p.x-e.points[j].x,p.y-e.points[j].y)<.000001))throw Error('Vértices consecutivos repetidos.');polylineExtents(e);}

  const parsed=primitiveSchema.safeParse(e);if(!parsed.success)throw Error('Valores fuera de los límites del modelo: '+parsed.error.issues[0].message);return parsed.data;

 }

 function insert(r:DxfRecord,i:DxfItem,stack:string[]):Entity[]{const d=r.data;if(num(d,67,0)===1||str(d,410,'Model')!=='Model')throw Error('Inserción del espacio papel; no se importa como modelo.');const name=str(d,2),def=buildBlock(name,stack);if(!def)throw Error('Bloque inexistente, externo, cíclico o sin geometría compatible: '+name);if(r.type==='INSERT'&&(num(d,70,1)>1||num(d,71,1)>1))throw Error('Matriz MINSERT no soportada; no se importa una sola celda como si fuera completa.');if(Math.abs(num(d,30,0))>1e-9||Math.abs(num(d,210,0))+Math.abs(num(d,220,0))>1e-9||Math.abs(num(d,230,1)-1)>1e-9)throw Error('Inserción fuera del plano XY.');const sx=num(d,41,1),sy=num(d,42,1);if(!Number.isFinite(sx+sy)||Math.min(Math.abs(sx),Math.abs(sy))<.001||Math.max(Math.abs(sx),Math.abs(sy))>1000)throw Error('Escala de inserción fuera de 0.001–1000.');const dim=r.type==='DIMENSION',e:Extract<Entity,{type:'block'}>={id:uid(),type:'block',levelId,layerId:layer(dxfString(str(d,8,'0'))),cad:appearance(r,i),blockId:def.id,at:dim?{x:0,y:0}:point(d),scale:dim?1:Math.abs(sx),...(dim||Math.abs(sx)===Math.abs(sy)?{}:{scaleY:Math.abs(sy)}),angle:dim?0:degree(num(d,50,0)+(sx<0?180:0)),mirror:!dim&&sx*sy<0};if(partialBlocks.has(name))warn(i,'El bloque contiene entidades aproximadas u omitidas; revisa sus registros BLOCKS.');if(dim)warn(i,'DIMENSION conserva su bloque gráfico, sin asociatividad, estilo de cota ni medición paramétrica.');if(e.scaleY&&e.scaleY!==e.scale&&def.entities.some(p=>['circle','arc','text'].includes(p.type)||p.type==='polyline'&&p.bulges?.some(b=>b)))warn(i,'Escala no uniforme: curvas se muestran con cuerdas de error máximo 0.0001 m; texto puede perder cizallamiento. DXF conserva INSERT y definición exactos.');if(e.scaleY&&e.scaleY!==e.scale&&def.entities.some(p=>p.type==='polyline'&&p.cad?.polylineWidth))warn(i,'Ancho de polilínea con escala no uniforme: visualización aproximada por eje con grosor constante; DXF conserva INSERT.');for(const child of expandBlock(e,def,layers)){if(!primitiveSchema.safeParse(child).success)throw Error('Geometría transformada de INSERT fuera de límites.');}return [e];}

 function buildBlock(name:string,stack:string[]):BlockDefinition|null{if(built.has(name))return built.get(name)!;const raw=rawBlocks.get(name);if(!raw)return null;if(stack.includes(name)||stack.length>=8){report.warnings.push('Bloque cíclico o profundidad >8: '+name);return null;}if(num(raw.record.data,70,0)&(4|8|16)){built.set(name,null);report.warnings.push('Referencia externa no cargada: '+name);return null;}if(Math.abs(num(raw.record.data,30,0))>1e-9){built.set(name,null);report.warnings.push('Bloque con base fuera de XY omitido: '+name);return null;}const primitives:Primitive[]=[];for(let k=0;k<raw.children.length;k++){const r=raw.children[k],i=item(r);report.items.push(i);try{if(r.type==='VERTEX'||r.type==='SEQEND')continue;let result:Primitive[];if(r.type==='INSERT'||r.type==='DIMENSION'){result=insert(r,i,[...stack,name]).flatMap(e=>e.type==='block'?expandBlock(e,blocks.find(b=>b.id===e.blockId)!,layers):[]);warn(i,'Inserción anidada descompuesta dentro de la definición: el anidamiento no se conserva.');}else if(r.type==='POLYLINE'){const merged=mergePolyline(r,raw.children,k);k=merged.end;result=[primitive(merged.record,i)];}else result=[primitive(r,i)];primitives.push(...result);i.count=result.length;if(primitives.length>200)throw Error('Definición supera 200 primitivas.');}catch(error){i.status='omitted';i.count=0;i.reasons.push((error as Error).message);}}

  if(!primitives.length||primitives.length>200){built.set(name,null);return null;}if(blocks.length>=100)throw Error('Máximo 100 definiciones de bloque.');let display=name.slice(0,80)||'Bloque',n=2;while(blocks.some(b=>b.name.toLocaleLowerCase()===display.toLocaleLowerCase()))display=(name.slice(0,65)+' '+n++);if(report.items.some(i=>i.scope==='BLOCKS'&&raw.children.some(c=>c.index===i.index)&&i.status!=='preserved'))partialBlocks.add(name);const def:BlockDefinition={id:uid(),name:display,basePoint:{x:num(raw.record.data,10,0)*factor,y:num(raw.record.data,20,0)*factor},cad:{name,preserveLayers:true},entities:primitives};blocks.push(def);built.set(name,def);return def;

 }

 function mergePolyline(r:DxfRecord,list:DxfRecord[],at:number){const data=r.data.filter(p=>p.code!==10&&p.code!==20);if(num(data,70,0)&(8|16|64))throw Error('POLYLINE 3D/malla no soportada.');let end=at;while(list[end+1]?.type==='VERTEX'){end++;const v=list[end].data;if(Math.abs(num(v,30,0))>1e-9)throw Error('Vértice fuera del plano XY.');data.push(...v.filter(p=>[10,20,42,40,41].includes(p.code)));}if(list[end+1]?.type==='SEQEND')end++;return {record:{...r,data},end};}

 for(const name of rawBlocks.keys())if(!name.startsWith('*Model_Space')&&!name.startsWith('*Paper_Space'))buildBlock(name,[]);

 const top=records.filter(r=>r.scope==='ENTITIES');for(let k=0;k<top.length;k++){const r=top[k];if(r.type==='SEQEND'||r.type==='VERTEX')continue;const i=item(r);report.items.push(i);try{let added:Entity[];if(r.type==='INSERT'||r.type==='DIMENSION')added=insert(r,i,[]);else if(r.type==='POLYLINE'){const merged=mergePolyline(r,top,k);k=merged.end;added=[primitive(merged.record,i)];}else added=[primitive(r,i)];for(const e of added){const check=entitySchema.safeParse(e);if(!check.success)throw Error(check.error.issues[0].message);}if(totalCreated+added.length>10000)throw Error('Máximo 10000 objetos por importación.');entities.push(...added);i.count=added.length;totalCreated+=added.length;if(totalCreated>10000)throw Error('Máximo 10000 objetos por importación.');}catch(error){i.status='omitted';i.count=0;i.reasons.push((error as Error).message);}}

 const candidate=projectSchema.safeParse({...project,dxfUnit:used,cadLineTypes:lineTypes,layers,blocks,entities:[...project.entities,...entities]});if(!candidate.success)throw Error('DXF fuera de límites: '+candidate.error.issues[0].message);report.layers=layers.length-project.layers.length;report.blocks=blocks.length-project.blocks.length;finishReport(report);report.counts.created=entities.length;return {project:candidate.data,ids:entities.map(e=>e.id),imported:entities.length,skipped:report.items.filter(i=>i.scope==='ENTITIES'&&i.status==='omitted').length,unit:report.unit,report};

}
