import {cadSchema,layerCadSchema,dxfUnits} from './cadSchema';
import {polylineExtents} from './cadCurves';
import {plotStyleSchema,textStyleSchema,dimensionStyleSchema} from './documentationSchema';
import {openingStyleSchema,openingFit} from './openingStyleSchema';
import { z } from 'zod';
import {componentSchema,costRowSchema} from './constructionSchema';
import {validPolygon,hatchStrokes} from './shapeMath';
import {expandBlock} from './drawing';
import {regionError} from './polygons';
import {wallStyleSchema,styleThickness} from './wallStyleSchema';

const coord=z.number().finite().min(-100000).max(100000);
export const pointSchema=z.object({x:coord,y:coord});
const id=z.string().min(1).max(80);
const base={id,levelId:id,layerId:id,cad:cadSchema.optional()};
const stroke={strokeWidth:z.number().min(.001).max(2).optional()};
const segment={a:pointSchema,b:pointSchema};
const region={points:z.array(pointSchema).min(3).max(256),holes:z.array(z.array(pointSchema).min(3).max(128)).max(16).optional(),name:z.string().trim().min(1).max(120),z:z.number().finite().min(-100).max(1000)};
const primitiveSchemas=[
 z.object({...base,...stroke,type:z.literal('line'),...segment}),
 z.object({...base,...stroke,type:z.literal('circle'),center:pointSchema,radius:z.number().positive().max(10000)}),
 z.object({...base,...stroke,type:z.literal('arc'),center:pointSchema,radius:z.number().min(.001).max(10000),startAngle:z.number().finite().min(-360).max(360),sweep:z.number().finite().min(-359.9999).max(359.9999).refine(n=>Math.abs(n)>=.001,'El arco necesita un ángulo distinto de cero.')}),
 z.object({...base,...stroke,type:z.literal('polyline'),bulges:z.array(z.number().finite().min(-1000).max(1000)).max(256).optional(),points:z.array(pointSchema).min(2).max(256),closed:z.boolean()}),
 z.object({...base,type:z.literal('hatch'),points:z.array(pointSchema).min(3).max(256),pattern:z.enum(['diagonal','cross','solid']),spacing:z.number().min(.02).max(20),angle:z.number().finite().min(-360).max(360)}),
 z.object({...base,annotationStyleId:id.optional(),type:z.literal('text'),at:pointSchema,text:z.string().min(1).max(500),size:z.number().finite().min(.0001).max(10),rotation:z.number().finite().min(-360).max(360).optional(),widthFactor:z.number().finite().min(.0001).max(10000).optional(),alignment:z.enum(['left','center','right']).optional(),vertical:z.enum(['baseline','bottom','middle','top']).optional(),textFlags:z.number().int().min(0).max(6).optional()})
] as const;
export const primitiveSchema=z.discriminatedUnion('type',primitiveSchemas);
export const entitySchema=z.discriminatedUnion('type',[
 ...primitiveSchemas,
 z.object({...base,type:z.literal('wall'),...segment,thickness:z.number().min(.05).max(2),height:z.number().min(.1).max(30),styleId:id.optional(),styleFlipped:z.boolean().optional()}),
 z.object({...base,annotationStyleId:id.optional(),type:z.literal('dimension'),...segment,offset:z.number().min(-100).max(100),targetId:id.optional()}),
 z.object({...base,type:z.literal('room'),...segment,name:z.string().min(1).max(120)}),
 z.object({...base,...region,type:z.literal('polygonRoom')}),
 z.object({...base,...region,type:z.literal('polygonSlab'),thickness:z.number().finite().min(.02).max(5)}),
 z.object({...base,type:z.literal('block'),scaleY:z.number().finite().min(.001).max(1000).optional(),blockId:id,at:pointSchema,angle:z.number().finite().min(-360).max(360),scale:z.number().min(.001).max(1000),mirror:z.boolean()}),
 z.object({...base,type:z.enum(['door','window']),wallId:id,t:z.number().min(0).max(1),width:z.number().min(.2).max(10),height:z.number().min(.2).max(10),sill:z.number().min(0).max(10),flip:z.boolean(),styleId:id.optional(),tag:z.string().trim().min(1).max(24).optional(),hand:z.enum(['left','right']).optional(),openRatio:z.number().finite().min(0).max(1).optional()})
]);
export const blockSchema=z.object({id,basePoint:pointSchema.optional(),cad:z.object({name:z.string().max(255),preserveLayers:z.boolean()}).optional(),name:z.string().trim().min(1).max(80),entities:z.array(primitiveSchema).min(1).max(200)});
const modelAnchorSchema=z.object({point:pointSchema,objectId:id.optional(),pointIndex:z.number().int().min(0).max(256).optional(),ringIndex:z.number().int().min(0).max(16).optional(),invalidated:z.boolean().optional()}).refine(a=>(a.objectId===undefined)===(a.pointIndex===undefined)&&(a.ringIndex===undefined||a.objectId!==undefined),'Referencia de punto incompleta.');
const paperMarkSchema=z.discriminatedUnion('type',[
 z.object({id,type:z.literal('line'),x:coord,y:coord,x2:coord,y2:coord}),
 z.object({id,type:z.literal('rect'),x:coord,y:coord,x2:coord,y2:coord}),
 z.object({id,annotationStyleId:id.optional(),type:z.literal('text'),x:coord,y:coord,text:z.string().min(1).max(500),size:z.number().min(1).max(30)}),
 z.object({id,annotationStyleId:id.optional(),type:z.literal('dimension'),x:coord,y:coord,x2:coord,y2:coord,offset:z.number().min(-50).max(50),viewportIndex:z.number().int().min(0).max(7).optional(),modelPoints:z.object({a:modelAnchorSchema,b:modelAnchorSchema}).optional()})
]);
export const derivedViewSchema=z.object({id,hiddenLines:z.enum(['suppress','dashed']).optional(),name:z.string().trim().min(1).max(80),a:pointSchema,b:pointSchema,kind:z.enum(['section','elevation']),direction:z.enum(['left','right']),depth:z.number().finite().min(.01).max(10000),scale:z.number().finite().min(1).max(5000),showLabels:z.boolean(),showLevels:z.boolean(),showMarker:z.boolean(),levelIds:z.array(id).min(1).max(100).optional()});
const viewportSchema=z.object({x:z.number().finite().min(0).max(2000),y:z.number().finite().min(0).max(2000),w:z.number().finite().min(10).max(2000),h:z.number().finite().min(10).max(2000),scale:z.number().min(1).max(5000),centerX:coord,centerY:coord,levelId:id,viewId:id.optional()});
export const sheetSchema=z.object({id,name:z.string().min(1).max(80),paper:z.enum(['A3','A4']),orientation:z.enum(['landscape','portrait']).optional(),margins:z.object({top:z.number().finite().min(0).max(100),right:z.number().finite().min(0).max(100),bottom:z.number().finite().min(0).max(100),left:z.number().finite().min(0).max(100)}).optional(),plotStyleId:id.optional(),textStyleId:id.optional(),dimensionStyleId:id.optional(),viewport:viewportSchema,extraViewports:z.array(viewportSchema).max(7).optional(),marks:z.array(paperMarkSchema).max(2000),titleBlock:z.object({template:z.enum(['classic','compact','technical']).optional(),enabled:z.boolean(),projectName:z.string().max(120),client:z.string().max(120),author:z.string().max(120),revision:z.string().max(40),date:z.string().max(40)}).optional(),openingSchedule:z.object({levelId:id.optional(),page:z.number().int().min(0).max(20000).optional(),enabled:z.boolean(),x:z.number().finite().min(0).max(2000),y:z.number().finite().min(0).max(2000)}).optional()});
export const projectSchema=z.object({
 dxfUnit:z.enum(dxfUnits).optional(),cadLineTypes:z.array(z.object({name:z.string().max(255),description:z.string().max(255),pattern:z.array(z.number().finite().min(-100000).max(100000)).max(64)})).max(100).optional(),
 plotStyles:z.array(plotStyleSchema).max(100).optional(),textStyles:z.array(textStyleSchema).max(100).optional(),dimensionStyles:z.array(dimensionStyleSchema).max(100).optional(),
 openingStyles:z.array(openingStyleSchema).max(100).optional(),
 wallStyles:z.array(wallStyleSchema).max(100).optional(),
 views:z.array(derivedViewSchema).max(50).optional(),
 components:z.array(componentSchema).max(2000).optional(),costRows:z.array(costRowSchema).max(500).optional(),
 sheets:z.array(sheetSchema).max(30).optional(),
 schemaVersion:z.literal(1), id, name:z.string().trim().min(1).max(120), units:z.literal('m'),
 levels:z.array(z.object({id,name:z.string().min(1).max(60),elevation:z.number().min(-100).max(1000),height:z.number().min(.5).max(30)})).min(1).max(100),
 layers:z.array(z.object({id,name:z.string().min(1).max(60),color:z.string().regex(/^#[0-9a-fA-F]{6}$/),visible:z.boolean(),locked:z.boolean(),cad:layerCadSchema.optional()})).min(1).max(100),
 entities:z.array(entitySchema).max(20000),blocks:z.array(blockSchema).max(100).default([]),joinWalls:z.boolean().default(true)
}).superRefine((p,ctx)=>{
 const fail=(message:string)=>ctx.addIssue({code:'custom',message});
 for(const list of [p.plotStyles||[],p.textStyles||[],p.dimensionStyles||[]])if(new Set(list.map(s=>s.id)).size!==list.length||new Set(list.map(s=>s.name.toLocaleLowerCase())).size!==list.length)fail('Estilos de documentación duplicados.');
 const ref=(key:string|undefined,list:{id:string}[]|undefined)=>{if(key&&!list?.some(s=>s.id===key))fail('Referencia a estilo de documentación inexistente.');};
 for(const style of p.plotStyles||[])for(const rule of style.rules)if(rule.target==='layer'&&!p.layers.some(l=>l.id===rule.key))fail('Regla de trazado con capa inexistente.');
 for(const e of [...p.entities,...p.blocks.flatMap(b=>b.entities)])if(e.type==='text'||e.type==='dimension')ref(e.annotationStyleId,e.type==='text'?p.textStyles:p.dimensionStyles);
 for(const s of p.sheets||[]){ref(s.plotStyleId,p.plotStyles);ref(s.textStyleId,p.textStyles);ref(s.dimensionStyleId,p.dimensionStyles);for(const m of s.marks)if(m.type==='text'||m.type==='dimension')ref(m.annotationStyleId,m.type==='text'?p.textStyles:p.dimensionStyles);const short=s.paper==='A3'?297:210,long=s.paper==='A3'?420:297,w=s.orientation==='portrait'?short:long,h=s.orientation==='portrait'?long:short;if(s.margins&&(s.margins.left+s.margins.right>=w||s.margins.top+s.margins.bottom>=h))fail('Los márgenes no dejan área imprimible.');}
 const openingStyles=p.openingStyles||[];if(new Set(openingStyles.map(s=>s.id)).size!==openingStyles.length||new Set(openingStyles.map(s=>s.name.toLocaleLowerCase())).size!==openingStyles.length)fail('Estilos de aberturas con IDs o nombres duplicados.');
 for(const o of p.entities)if((o.type==='door'||o.type==='window')&&o.styleId){const s=openingStyles.find(s=>s.id===o.styleId);if(!s)fail('Vano con estilo inexistente.');else if(s.kind!==o.type)fail('Tipo de estilo incompatible con el vano.');else {const error=openingFit(s,o);if(error)fail(error);}}
 for(const sheet of p.sheets||[])if(sheet.openingSchedule?.levelId&&!p.levels.some(l=>l.id===sheet.openingSchedule?.levelId))fail('Tabla con nivel inexistente.');
 const styles=p.wallStyles||[];if(new Set(styles.map(s=>s.id)).size!==styles.length||new Set(styles.map(s=>s.name.toLocaleLowerCase())).size!==styles.length)fail('Estilos con IDs o nombres duplicados.');
 for(const w of p.entities)if(w.type==='wall'&&w.styleId){const s=styles.find(s=>s.id===w.styleId);if(!s)fail('Muro con estilo inexistente.');else if(Math.abs(w.thickness-styleThickness(s))>1e-8)fail('El espesor del muro no coincide con su estilo. Edita las capas del estilo.');}
 for(const row of p.costRows||[])if(row.source==='wallMaterial'&&!row.material?.trim())fail('Selecciona un material para la partida.');
 if(new Set((p.views||[]).map(v=>v.id)).size!==(p.views||[]).length)fail('Identificadores de vistas duplicados.');
 for(const v of p.views||[]){const len=Math.hypot(v.b.x-v.a.x,v.b.y-v.a.y);if(len<.01||len>10000)fail('La línea de vista debe medir entre 0.01 y 10000 m.');if(v.levelIds?.some(id=>!p.levels.some(l=>l.id===id)))fail('Vista con nivel inexistente.');}
 for(const s of p.sheets||[])for(const v of [s.viewport,...(s.extraViewports||[])])if(v.viewId&&!p.views?.some(d=>d.id===v.viewId))fail('Ventana con vista inexistente. Quita su vínculo antes de borrar la vista.');
 if((p.components||[]).reduce((n,c)=>n+(c.kind==='stair'?(c.steps??16):1),0)>10000)fail('El proyecto supera el límite de detalle constructivo (10000 tramos).');
 if(new Set([...p.entities,...(p.components||[])].map(e=>e.id)).size!==p.entities.length+(p.components||[]).length)fail('Identificadores de objetos duplicados.');
 for(const sheet of p.sheets||[])for(const m of sheet.marks)if(m.type==='dimension'&&m.modelPoints&&(m.viewportIndex===undefined||m.viewportIndex>=(1+(sheet.extraViewports?.length||0))))fail('Cota vinculada sin ventana válida.');
 for(const c of p.components||[])if(!p.levels.some(l=>l.id===c.levelId))fail('Elemento constructivo sin nivel.');
 for(const group of [p.components||[],p.costRows||[]])if(new Set(group.map(e=>e.id)).size!==group.length)fail('Identificadores duplicados.');
 for(const sheet of p.sheets||[]){const short=sheet.paper==='A3'?297:210,long=sheet.paper==='A3'?420:297,w=sheet.orientation==='portrait'?short:long,h=sheet.orientation==='portrait'?long:short;for(const v of [sheet.viewport,...(sheet.extraViewports||[])]){if(!sheet.orientation&&!sheet.margins&&(v.x+v.w>w+.001||v.y+v.h>h+.001))fail('Ventana fuera del papel.');if(!p.levels.some(l=>l.id===v.levelId))fail('Ventana con nivel inexistente.');}if(!sheet.orientation&&!sheet.margins&&sheet.openingSchedule?.enabled&&(sheet.openingSchedule.x+115>w||sheet.openingSchedule.y+15>h))fail('Tabla fuera del papel.');if(new Set(sheet.marks.map(m=>m.id)).size!==sheet.marks.length)fail('Anotaciones de papel duplicadas.');}
 if(new Set((p.sheets||[]).map(s=>s.id)).size!==(p.sheets||[]).length)fail('Identificadores de hojas duplicados.');
 for(const group of [p.entities,p.layers,p.levels,p.blocks]) if(new Set(group.map(e=>e.id)).size!==group.length) fail('Identificadores duplicados.');
 if(new Set(p.blocks.map(b=>b.name.toLocaleLowerCase())).size!==p.blocks.length)fail('Nombres de bloques duplicados.');
 let vertices=0,strokes=0,expanded=0;
 const checkShape=(e:z.infer<typeof entitySchema>)=>{
  if(e.type==='polygonRoom'||e.type==='polygonSlab'){
   const count=e.points.length+(e.holes||[]).reduce((n,h)=>n+h.length,0);vertices+=count;
   if(count>512)fail('Máximo 512 vértices por espacio o losa, incluidos los huecos.');
   const error=regionError(e);if(error)fail(error);
  }
  if(e.type==='line'&&Math.hypot(e.b.x-e.a.x,e.b.y-e.a.y)<(e.cad===undefined?.001:.000001))fail('Línea sin longitud.');
  if(e.type==='polyline'&&e.bulges){if(e.bulges.length!==e.points.length)fail('Cada vértice requiere un bulge.');try{if(polylineExtents(e).some(p=>!Number.isFinite(p.x+p.y)||Math.abs(p.x)>100000||Math.abs(p.y)>100000))fail('Arco de polilínea fuera de límites.');}catch{fail('Arco de polilínea degenerado.');}}
  if(e.type==='polyline'||e.type==='hatch'){
   vertices+=e.points.length;
   if(e.points.slice(1).some((pt,i)=>Math.hypot(pt.x-e.points[i].x,pt.y-e.points[i].y)<(e.cad===undefined?.001:.000001)))fail('Hay vértices consecutivos repetidos.');
   if((e.type==='hatch'||e.closed&&!e.bulges&&!e.cad)&&!validPolygon(e.points))fail('El contorno debe tener superficie y no cruzarse ni tocarse a sí mismo.');
   if(e.type==='hatch'&&e.pattern!=='solid')try{strokes+=hatchStrokes(e.points,e.spacing,e.angle,e.pattern==='cross').length;}catch(error){fail((error as Error).message);}
  }
 };
 for(const b of p.blocks){if(new Set(b.entities.map(e=>e.id)).size!==b.entities.length)fail('Identificadores repetidos dentro del bloque.');b.entities.forEach(checkShape);}
 const walls=new Map(p.entities.filter(e=>e.type==='wall').map(w=>[w.id,w]));
 for(const e of p.entities){
  checkShape(e);expanded+=e.type==='block'?(p.blocks.find(b=>b.id===e.blockId)?.entities.length||0):1;
  if(e.type==='block'){
   const definition=p.blocks.find(b=>b.id===e.blockId);if(!definition)fail('Referencia a un bloque inexistente.');
   else for(const primitive of (()=>{try{return expandBlock(e,definition);}catch(error){fail((error as Error).message);return [];}})()){
    if(!primitiveSchema.safeParse({...primitive,id:'expanded'}).success)fail('La escala o posición del bloque deja su geometría fuera de los límites permitidos.');
    if('points'in primitive)vertices+=primitive.points.length;
   }
  }
  if(!p.levels.some(l=>l.id===e.levelId)||!p.layers.some(l=>l.id===e.layerId))fail('Nivel o capa inexistente.');
  if('a' in e&&Math.hypot(e.b.x-e.a.x,e.b.y-e.a.y)<(e.cad===undefined?.001:.000001))fail('Segmento sin longitud.');
  if(e.type==='room'&&(Math.abs(e.b.x-e.a.x)<.01||Math.abs(e.b.y-e.a.y)<.01))fail('Habitación sin superficie.');
  if(e.type==='door'||e.type==='window'){
   const w=walls.get(e.wallId);
   if(!w||w.levelId!==e.levelId){fail('Abertura sin muro del mismo nivel.');continue;}
   const length=Math.hypot(w.b.x-w.a.x,w.b.y-w.a.y), c=e.t*length;
   if(c-e.width/2<-.0001||c+e.width/2>length+.0001)fail('La abertura sobrepasa el muro.');
   if(e.sill+e.height>w.height+.0001)fail('La abertura supera la altura del muro.');
   for(const other of p.entities) if((other.type==='door'||other.type==='window')&&other.wallId===w.id&&other.id<e.id&&Math.abs(other.t-e.t)*length<(other.width+e.width)/2-.0001)fail('Aberturas superpuestas.');
  }
 }
 if(vertices>100000||strokes>100000||expanded>40000)fail('El proyecto supera el límite de geometría detallada. Divide el dibujo o simplifica los sombreados.');
});
export type Point=z.infer<typeof pointSchema>;
export type Entity=z.infer<typeof entitySchema>;
export type Primitive=z.infer<typeof primitiveSchema>;
export type BlockDefinition=z.infer<typeof blockSchema>;
export type Project=z.infer<typeof projectSchema>;
export type Sheet=z.infer<typeof sheetSchema>;
export type DerivedView=z.infer<typeof derivedViewSchema>;
export type Wall=Extract<Entity,{type:'wall'}>;
export type Opening=Extract<Entity,{wallId:string}>;
export type Level=Project['levels'][number];
export const uid=()=>globalThis.crypto.randomUUID();
export function newProject():Project{return {schemaVersion:1,id:uid(),name:'Proyecto sin título',units:'m',levels:[{id:'ground',name:'Planta baja',elevation:0,height:2.8}],layers:[{id:'walls',name:'Muros',color:'#d7e1eb',visible:true,locked:false},{id:'openings',name:'Puertas y ventanas',color:'#69c5d8',visible:true,locked:false},{id:'rooms',name:'Espacios',color:'#c3ad85',visible:true,locked:false},{id:'annotations',name:'Cotas y anotaciones',color:'#a5b4c8',visible:true,locked:false},{id:'drawing',name:'Dibujo auxiliar',color:'#b29df3',visible:true,locked:false}],entities:[],blocks:[],joinWalls:true};}
export const entityNames:Record<Entity['type'],string>={wall:'Muro',door:'Puerta',window:'Ventana',line:'Línea',circle:'Círculo',dimension:'Cota',room:'Espacio',polygonRoom:'Espacio poligonal',polygonSlab:'Losa poligonal',text:'Texto',arc:'Arco',polyline:'Polilínea',hatch:'Sombreado',block:'Bloque'};
