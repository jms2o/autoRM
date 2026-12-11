import {dxfLineweights,nearestDxfLineweight} from './cadSchema';
import {openingParts,openingSwingArcs} from './openingGeometry';

import {openingIdentifier} from './openingStyles';

import {wallMaterialOpeningPlan,loopRegions} from './wallMaterials';

import {regionRings,regionLabelPoint,regionArea} from './polygons';

import {componentPlanLines} from './componentGeometry';

import {footprint} from './construction';

import {wallFootprints,unionPolygons} from './wallJoin';

import {degrees,hatchStrokes,triangulate} from './shapeMath';

import {wallPolygon,openingPose,distance} from './geometry';

import {dimensionPoints} from './dimensions';

import {projectSchema,uid,type Entity,type Primitive,type Project,type Wall,type Point} from './model';

import {aciColor} from './cadAppearance';

import {reportFor,finishReport,unitCodes,unitFactors,type DxfUnit,type DxfItem} from './dxfExchange';



export function exportDxf(input:Project,levelId:string,options:{unit?:DxfUnit;includeHidden?:boolean}={}){

 const p=projectSchema.parse(input),report=reportFor('export'),unit=options.unit||p.dxfUnit||'m',factor=unitFactors[unit],includeHidden=options.includeHidden??true;if(!p.levels.some(l=>l.id===levelId))throw Error('Nivel de exportación inexistente.');report.sourceVersion='Trazo Studio';report.unit=unit;report.factor=factor;report.encoding='UTF-8';

 report.warnings.push('DXF 2007 AC1021, texto UTF-8. Sólo planta 2D del nivel elegido, Z=0. JSON es el respaldo editable completo.','No conserva semántica arquitectónica, hojas LAYOUT, bibliotecas paramétricas, enlaces de cotas ni cálculo de cantidades.');

 const weight=(n:number)=>{const value=nearestDxfLineweight(n);if(value!==n)report.warnings.push(`Lineweight no estándar ${n}/100 mm aproximado a ${value}/100 mm.`);return value;};
 const out:string[]=[],pair=(c:number,v:string|number)=>{if(typeof v==='number'&&!Number.isFinite(v))throw Error('Coordenada DXF no finita.');out.push(String(c),typeof v==='number'?String(Number(v.toFixed(12))):v.replace(/[\r\n]/g,' '));},nextHandle=(()=>{let n=256;return ()=> (++n).toString(16).toUpperCase();})(),root=nextHandle(),tables=new Map<string,string>(),layerHandles=new Map<string,string>(),recordHandles=new Map<string,string>();

 const section=(name:string)=>{pair(0,'SECTION');pair(2,name);},end=()=>pair(0,'ENDSEC');

 const entity=(type:string,owner:string,subclass:string)=>{pair(0,type);pair(5,nextHandle());pair(330,owner);pair(100,subclass);};

 const layerNames=new Map<string,string>(),blockNames=new Map<string,string>(),usedNames=new Set<string>();

 const symbol=(name:string,kind:string)=>{const cleaned=(kind==='Bloque'&&/^\*[A-Za-z][0-9]+$/.test(name)?name:name.replace(/[<>/\\":;?*|=,]/g,'_')).slice(0,240)||kind;let value=cleaned,n=2;while(usedNames.has(kind+':'+value.toLocaleLowerCase()))value=cleaned+'_'+n++;usedNames.add(kind+':'+value.toLocaleLowerCase());if(value!==name)report.warnings.push(`${kind} renombrado: ${name} → ${value}`);return value;};

 const selected=p.entities.filter(e=>e.levelId===levelId),accepted=selected.filter(e=>includeHidden||p.layers.some(l=>l.id===e.layerId&&l.visible)&&e.cad?.visible!==false),usedLayers=new Set([...accepted,...p.blocks.flatMap(b=>b.entities)].map(e=>e.layerId)),layers=p.layers.filter(l=>usedLayers.has(l.id)||l.cad);

 for(const layer of layers){const original=layer.cad?.name||layer.name,name=original==='0'&&!usedNames.has('Capa:0')?(usedNames.add('Capa:0'),'0'):symbol(original,'Capa');layerNames.set(layer.id,name);layerHandles.set(name,nextHandle());}if(![...layerNames.values()].includes('0'))layerHandles.set('0',nextHandle());

 recordHandles.set('*Model_Space',nextHandle());recordHandles.set('*Paper_Space',nextHandle());for(const block of p.blocks){const name=symbol(block.cad?.name||block.name,'Bloque');blockNames.set(block.id,name);recordHandles.set(name,nextHandle());}

 const ltypes=new Map<string,{description:string;pattern:number[]}>();for(const type of p.cadLineTypes||[])ltypes.set(type.name,type);for(const name of ['CONTINUOUS','BYLAYER','BYBLOCK'])if(!ltypes.has(name))ltypes.set(name,{description:name,pattern:[]});

 for(const e of [...p.entities,...p.blocks.flatMap(b=>b.entities)])if(e.cad?.lineType&&!ltypes.has(e.cad.lineType)){ltypes.set(e.cad.lineType,{description:'Patrón no disponible',pattern:[]});report.warnings.push('Tipo de línea '+e.cad.lineType+': exportado continuo por falta de definición.');}

 const fonts=new Map<string,string>([['STANDARD','txt']]);for(const e of [...p.entities,...p.blocks.flatMap(b=>b.entities)])if(e.type==='text'&&e.cad?.textStyle)fonts.set(e.cad.textStyle,e.cad.font||'txt');

 const table=(name:string,count:number,body:(handle:string)=>void)=>{const handle=nextHandle();tables.set(name,handle);pair(0,'TABLE');pair(2,name);pair(5,handle);pair(330,'0');pair(100,'AcDbSymbolTable');pair(70,count);body(handle);pair(0,'ENDTAB');};

 section('HEADER');pair(9,'$ACADVER');pair(1,'AC1021');pair(9,'$DWGCODEPAGE');pair(3,'ANSI_1252');pair(9,'$INSUNITS');pair(70,unitCodes[unit]);pair(9,'$MEASUREMENT');pair(70,unit==='in'||unit==='ft'?0:1);pair(9,'$LUNITS');pair(70,2);pair(9,'$LUPREC');pair(70,8);pair(9,'$LTSCALE');pair(40,1);end();

 section('TABLES');

 table('LTYPE',ltypes.size,h=>{for(const [name,type] of ltypes){entity('LTYPE',h,'AcDbSymbolTableRecord');pair(100,'AcDbLinetypeTableRecord');pair(2,name);pair(70,0);pair(3,type.description);pair(72,65);pair(73,type.pattern.length);pair(40,type.pattern.reduce((n,v)=>n+Math.abs(v),0)/factor);for(const v of type.pattern){pair(49,v/factor);pair(74,0);}}});

 table('LAYER',layerHandles.size,h=>{for(const [name,handle] of layerHandles){pair(0,'LAYER');pair(5,handle);pair(330,h);pair(100,'AcDbSymbolTableRecord');pair(100,'AcDbLayerTableRecord');const layer=layers.find(l=>layerNames.get(l.id)===name);pair(2,name);pair(70,(layer?.locked?4:0)|(layer?.cad?.frozen?1:0));pair(62,(layer?.visible===false?-1:1)*(layer?.cad?.aci||7));if(layer&&(!layer.cad||layer.cad.trueColor||layer.color.toLowerCase()!==aciColor(layer.cad.aci||7).toLowerCase()))pair(420,parseInt(layer.color.slice(1),16));pair(6,layer?.cad?.lineType&&ltypes.has(layer.cad.lineType)?layer.cad.lineType:'CONTINUOUS');pair(370,weight(layer?.cad?.lineweight??-3));}});

 table('STYLE',fonts.size,h=>{for(const [name,font] of fonts){entity('STYLE',h,'AcDbSymbolTableRecord');pair(100,'AcDbTextStyleTableRecord');pair(2,name);pair(70,0);pair(40,0);pair(41,1);pair(50,0);pair(71,0);pair(42,1);pair(3,font);pair(4,'');}});

 table('APPID',1,h=>{entity('APPID',h,'AcDbSymbolTableRecord');pair(100,'AcDbRegAppTableRecord');pair(2,'ACAD');pair(70,0);});

 table('BLOCK_RECORD',recordHandles.size,h=>{for(const [name,handle] of recordHandles){pair(0,'BLOCK_RECORD');pair(5,handle);pair(330,h);pair(100,'AcDbSymbolTableRecord');pair(100,'AcDbBlockTableRecord');pair(2,name);pair(70,unitCodes[unit]);pair(280,1);pair(281,0);}});end();

 const attrs=(e:Entity|Primitive,forcedLayer?:string)=>{pair(100,'AcDbEntity');pair(8,forcedLayer||layerNames.get(e.layerId)||'0');const a=e.cad;pair(62,a?.aci??256);if(a?.color)pair(420,parseInt(a.color.slice(1),16));pair(370,weight(a?.lineweight??-1));pair(6,a?.lineType||'BYLAYER');if(a?.lineTypeScale)pair(48,a.lineTypeScale);if(a?.visible===false)pair(60,1);};

 const begin=(type:string,e:Entity|Primitive,owner:string,subclass:string,forcedLayer?:string)=>{if(++emitted>100000)throw Error('La exportación supera 100000 entidades DXF. Divide el modelo.');pair(0,type);pair(5,nextHandle());pair(330,owner);attrs(e,forcedLayer);pair(100,subclass);};

 const textValue=(s:string)=>s.replace(/\\/g,'\\U+005C').replace(/%/g,'\\U+0025');

 const pt=(p:Point,x=10,y=20)=>{pair(x,p.x/factor);pair(y,p.y/factor);pair(x+20,0);};

 let emitted=0;

 function write(e:Entity|Primitive,owner:string,forcedLayer?:string){

  if(e.type==='line'){begin('LINE',e,owner,'AcDbLine',forcedLayer);pt(e.a);pt(e.b,11,21);}

  else if(e.type==='circle'||e.type==='arc'){begin(e.type==='circle'?'CIRCLE':'ARC',e,owner,'AcDbCircle',forcedLayer);pt(e.center);pair(40,e.radius/factor);if(e.type==='arc'){pair(100,'AcDbArc');pair(50,degrees(e.sweep>0?e.startAngle:e.startAngle+e.sweep));pair(51,degrees(e.sweep>0?e.startAngle+e.sweep:e.startAngle));}}

  else if(e.type==='polyline'){begin('LWPOLYLINE',e,owner,'AcDbPolyline',forcedLayer);pair(90,e.points.length);pair(70,e.closed?1:0);if(e.cad?.polylineWidth)pair(43,e.cad.polylineWidth/factor);e.points.forEach((p,i)=>{pair(10,p.x/factor);pair(20,p.y/factor);if(e.bulges?.[i])pair(42,e.bulges[i]);});}

  else if(e.type==='text'){const m=e.text.includes('\n');begin(m?'MTEXT':'TEXT',e,owner,m?'AcDbMText':'AcDbText',forcedLayer);pt(e.at);pair(40,e.size/factor);pair(7,e.cad?.textStyle||'STANDARD');if(m){pair(41,0);pair(71,(e.vertical==='top'?0:e.vertical==='middle'?3:6)+(e.alignment==='center'?2:e.alignment==='right'?3:1));pair(11,Math.cos((e.rotation||0)*Math.PI/180));pair(21,Math.sin((e.rotation||0)*Math.PI/180));pair(31,0);pair(1,textValue(e.text).replace(/\n/g,'\\P'));}else{pair(1,textValue(e.text));pair(50,e.rotation||0);pair(41,e.widthFactor||1);pair(71,e.textFlags||0);pair(72,e.alignment==='center'?1:e.alignment==='right'?2:0);pt(e.at,11,21);pair(100,'AcDbText');pair(73,e.vertical==='top'?3:e.vertical==='middle'?2:e.vertical==='bottom'?1:0);}}

  else if(e.type==='block'){begin('INSERT',e,owner,'AcDbBlockReference',forcedLayer);pair(2,blockNames.get(e.blockId)||'');pt(e.at);pair(41,e.scale);pair(42,(e.scaleY??e.scale)*(e.mirror?-1:1));pair(43,1);pair(50,e.angle);}

  else if(e.type==='hatch'){const base={...e,type:'line' as const};if(e.pattern==='solid'){for(const t of triangulate(e.points)){begin('SOLID',e,owner,'AcDbTrace',forcedLayer);pt(t[0]);pt(t[1],11,21);pt(t[2],12,22);pt(t[2],13,23);}}else for(const [a,b] of hatchStrokes(e.points,e.spacing,e.angle,e.pattern==='cross'))write({...base,a,b},owner,forcedLayer);}

 }

 section('BLOCKS');for(const [name,handle] of recordHandles){entity('BLOCK',handle,'AcDbEntity');pair(8,'0');pair(100,'AcDbBlockBegin');pair(2,name);pair(70,name.startsWith('*')&&!name.includes('_Space')?1:0);const block=p.blocks.find(b=>blockNames.get(b.id)===name);pt(block?.basePoint||{x:0,y:0});pair(3,name);pair(1,'');if(block)for(const child of block.entities)write(child,handle,block.cad?.preserveLayers?undefined:'0');entity('ENDBLK',handle,'AcDbEntity');pair(8,'0');pair(100,'AcDbBlockEnd');}end();

 section('ENTITIES');const model=recordHandles.get('*Model_Space')!;

 const output=(e:Primitive)=>write(e,model);

 const line=(a:Point,b:Point,layer:string)=>output({id:uid(),levelId,layerId:layer,type:'line',a,b});

 const label=(at:Point,text:string,size:number,layer:string)=>output({id:uid(),levelId,layerId:layer,type:'text',at,text,size});

 // Existing architectural projection runs unchanged, with typed output and preserved Unicode.

 const geometryProject={...p,layers:p.layers.map(l=>({...l,visible:includeHidden||l.visible}))};

 function projectArchitecture(p:Project){

 const walls=new Map(p.entities.filter((e):e is Wall=>e.type==='wall').map(w=>[w.id,w]));

 const compound=p.entities.some(e=>e.type==='wall'&&e.levelId===levelId&&e.styleId),visibleWalls=p.entities.filter((e):e is Wall=>e.type==='wall'&&e.levelId===levelId&&p.layers.some(l=>l.id===e.layerId&&l.visible));

 if(compound){for(const r of wallMaterialOpeningPlan(p,visibleWalls)){for(const ring of r.loops)ring.forEach((a,i)=>line(a,ring[(i+1)%ring.length],'walls'));for(const region of loopRegions(r.loops))label(region.points[0],r.material,.08,'walls');}}

 if(!compound&&p.joinWalls){for(const layer of p.layers.filter(l=>l.visible)){const ws=p.entities.filter((e):e is Wall=>e.type==='wall'&&e.levelId===levelId&&e.layerId===layer.id);for(const [a,b] of unionPolygons(wallFootprints(ws)).edges)line(a,b,layer.id);}}

 for(const c of (p.components||[]).filter(c=>c.levelId===levelId)){const ps=footprint(c);ps.forEach((a,i)=>line(a,ps[(i+1)%4],'drawing'));componentPlanLines(c).forEach(([a,b])=>line(a,b,'drawing'));label({x:c.x,y:c.y},c.name,.16,'drawing');}

 for(const e of p.entities.filter(e=>e.levelId===levelId&&p.layers.find(l=>l.id===e.layerId)?.visible)){const layer=e.layerId;

  if(e.type==='wall'){if(compound||p.joinWalls)continue;const ps=wallPolygon(e);ps.forEach((v,i)=>line(v,ps[(i+1)%4],layer));}

  else if(e.type==='polygonRoom'||e.type==='polygonSlab'){for(const ring of regionRings(e))ring.forEach((v,i)=>line(v,ring[(i+1)%ring.length],layer));const at=regionLabelPoint(e);label(at,e.name,.2,layer);label({x:at.x,y:at.y-.3},`${regionArea(e).toFixed(2)} m2`,.16,layer);}

  else if(e.type==='room'){const ps=[e.a,{x:e.b.x,y:e.a.y},e.b,{x:e.a.x,y:e.b.y}];ps.forEach((v,i)=>line(v,ps[(i+1)%4],layer));label({x:(e.a.x+e.b.x)/2,y:(e.a.y+e.b.y)/2},e.name,.2,layer);}

  else if(e.type==='dimension'){const endpoints=dimensionPoints(e,p),d=distance(endpoints.a,endpoints.b),n={x:-(endpoints.b.y-endpoints.a.y)/d,y:(endpoints.b.x-endpoints.a.x)/d},a={x:endpoints.a.x+n.x*e.offset,y:endpoints.a.y+n.y*e.offset},b={x:endpoints.b.x+n.x*e.offset,y:endpoints.b.y+n.y*e.offset};line(endpoints.a,a,layer);line(endpoints.b,b,layer);line(a,b,layer);label({x:(a.x+b.x)/2,y:(a.y+b.y)/2},d.toFixed(2),.18,layer);}

  else if(e.type==='door'||e.type==='window'){const w=walls.get(e.wallId);if(!w)continue;if(e.styleId){for(const part of openingParts(p,e,w))part.plan.forEach((a,i)=>line(a,part.plan[(i+1)%part.plan.length],layer));for(const arc of openingSwingArcs(p,e,w))arc.slice(1).forEach((b,i)=>line(arc[i],b,layer));label(openingPose(e,w).center,openingIdentifier(p,e),.12,layer);continue;}const pose=openingPose(e,w),c=Math.cos(pose.angle),s=Math.sin(pose.angle);const pt=(x:number,y:number)=>({x:pose.center.x+x*c-y*s,y:pose.center.y+x*s+y*c});line(pt(-e.width/2,0),pt(e.width/2,0),layer);if(e.type==='door')line(pt(-e.width/2,0),pt(-e.width/2,e.width*(e.flip?-1:1)),layer);}

 }



 }

 projectArchitecture(geometryProject);

 for(const e of selected){const status=accepted.includes(e)?['line','circle','arc','polyline','text','block'].includes(e.type)?'preserved':'approximated':'omitted';const i:DxfItem={index:report.items.length+1,type:e.type,scope:'MODEL',layer:layerNames.get(e.layerId),handle:e.id,status,count:status==='omitted'?0:1,reasons:[]};if(status==='omitted')i.reasons.push('Capa/entidad oculta excluida por la opción de exportación.');else if(status==='approximated')i.reasons.push(e.type==='dimension'?'Cota descompuesta a líneas y etiqueta fija; pierde asociatividad y estilo.':'Objeto arquitectónico/sombreado convertido a geometría de planta; no conserva semántica, material o parametría.');if(status!=='omitted'&&'strokeWidth'in e&&e.strokeWidth!==undefined){i.status='approximated';i.reasons.push('Grosor histórico en metros no equivale a lineweight físico: se exporta BYLAYER salvo atributo CAD explícito.');}if(status!=='omitted'&&e.type==='text'&&e.annotationStyleId){i.status='approximated';i.reasons.push('Estilo Trazo de texto no se conserva como biblioteca DXF.');}if(status!=='omitted'&&e.cad?.lineweight!==undefined&&!dxfLineweights.includes(e.cad.lineweight)){i.status='approximated';i.reasons.push('Lineweight no estándar convertido al valor DXF más cercano.');}report.items.push(i);if(status!=='omitted'&&['line','circle','arc','polyline','text','block','hatch'].includes(e.type))write(e,model);}

 for(const c of p.components||[])if(c.levelId===levelId)report.items.push({index:report.items.length+1,type:c.kind,scope:'MODEL',status:'approximated',count:1,reasons:['Componente 3D exportado sólo como huella y etiqueta en planta.']});

 for(const b of p.blocks)report.items.push({index:report.items.length+1,type:'BLOCK',scope:'BLOCKS',status:b.entities.some(e=>e.type==='hatch')?'approximated':'preserved',count:b.entities.length,reasons:b.entities.some(e=>e.type==='hatch')?['Sombreado de bloque convertido a trazos/relleno sólido.']:[]});

 end();section('OBJECTS');pair(0,'DICTIONARY');pair(5,root);pair(330,'0');pair(100,'AcDbDictionary');pair(281,1);end();pair(0,'EOF');report.layers=layerHandles.size;report.blocks=p.blocks.length;finishReport(report);report.counts.created=emitted;return {text:out.join('\r\n')+'\r\n',report};

}

export const toDxf=(p:Project,levelId:string)=>exportDxf(p,levelId).text;
