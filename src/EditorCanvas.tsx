import type {IssueFocus} from './issueFocus';
import {styleThickness} from '../shared/wallStyles';
import {placeViewLine} from '../shared/derivedViews';
import {createPolygon,addPolygonHole} from '../shared/polygonEditing';
import {forwardRef,useEffect,useImperativeHandle,useRef,useState} from 'react';
import type {Entity,Point,Project,Wall} from '../shared/model';
import {uid} from '../shared/model';
import {bounds,distance,projectPoint,openingPose} from '../shared/geometry';
import {parsePointInput,type DrawingTool} from '../shared/commands';
import {translateSelection} from '../shared/selection';
import {cadSnap,editSegment,isBoundary,offsetEntity,transformSelection,type Transform} from '../shared/cad';
import {grips,dragGrip,type Grip} from '../shared/grips';
import {PlanEntities} from './PlanEntities';
import {arcThrough,arcPath} from '../shared/shapeMath';
import {expandEntities} from '../shared/drawing';
import {filletLines,hatchBoundary,insertBlock} from '../shared/drafting';
import {dimensionTarget} from '../shared/dimensions';
export type Tool=DrawingTool;
export interface CanvasHandle {fit:()=>void;zoom:(factor:number)=>void;command:(value:string)=>void;cancel:(clearSelection?:boolean)=>void;hasAnchor:()=>boolean;finish:(close?:boolean)=>void;}
export interface DrawSettings{openingStyleId:string;wallStyleId:string;sectionId:string;thickness:number;height:number;width:number;sill:number;label:string;offset:number;radius:number;hatchPattern:'diagonal'|'cross'|'solid';hatchSpacing:number;hatchAngle:number;blockId:string;blockScale:number;blockAngle:number;}
interface Props{issueFocus:IssueFocus|null;project:Project;levelId:string;tool:Tool;settings:DrawSettings;selected:string[];setSelected:(ids:string[])=>void;commit:(p:Project)=>boolean;notify:(s:string)=>void;grid:boolean;ortho:boolean;polar:number|null;references:boolean;ghost:boolean;onPointer:(p:Point)=>void;onZoom:(n:number)=>void;onAction:(action:'erase'|'move'|'copy'|'scale'|'rotate'|'grips'|'properties'|'selectall')=>void;}
export const EditorCanvas=forwardRef<CanvasHandle,Props>(function EditorCanvas(props,ref){
 const {issueFocus,project,levelId,tool,settings,selected,setSelected,commit,notify,grid,ortho,polar,references,ghost,onPointer,onZoom,onAction}=props;
 const svg=useRef<SVGSVGElement>(null),[size,setSize]=useState({w:0,h:0}),[view,setView]=useState({x:110,y:570,scale:45}),[anchor,setAnchor]=useState<Point|null>(null),[cursor,setCursor]=useState<Point|null>(null),[snapKind,setSnapKind]=useState('');
 const pan=useRef<{x:number;y:number;vx:number;vy:number}|null>(null),chainStart=useRef<Point|null>(null);
 const selectDrag=useRef<{start:Point;pointerId:number;shift:boolean}|null>(null),[selectionBox,setSelectionBox]=useState<{a:Point;b:Point}|null>(null),[menu,setMenu]=useState<{x:number;y:number}|null>(null);
 const [offsetTarget,setOffsetTarget]=useState<string|null>(null);
 const [draftPoints,setDraftPoints]=useState<Point[]>([]),[filletFirst,setFilletFirst]=useState<{id:string,pick:Point}|null>(null);
 const sectionDrag=useRef<{base:Project;id:string;key:'a'|'b';start:Point;point:Point;pointerId:number;next:Project|null;error:string}|null>(null);
 const gripDrag=useRef<{base:Project;id:string;key:string;start:Point;pointerId:number;next:Project|null;error:string}|null>(null);
 const [gripPreview,setGripPreview]=useState<Project|null>(null),[gripStatus,setGripStatus]=useState('');
 function cancelGrip(){const d=gripDrag.current||sectionDrag.current;gripDrag.current=null;sectionDrag.current=null;if(d&&svg.current?.hasPointerCapture(d.pointerId))svg.current.releasePointerCapture(d.pointerId);setGripPreview(null);setGripStatus('');}
 useEffect(()=>{cancelGrip();},[project,tool,levelId,selected.join(',')]);
 function resetDraft(){cancelGrip();setAnchor(null);chainStart.current=null;setOffsetTarget(null);setDraftPoints([]);setFilletFirst(null);}
 const visible=project.entities.filter(e=>e.levelId===levelId&&project.layers.find(l=>l.id===e.layerId)?.visible);
 const fit=()=>{if(!size.w||!size.h)return;const b=bounds(visible,project.blocks,(project.components||[]).filter(c=>c.levelId===levelId)),scale=Math.max(2,Math.min(300,(size.w-90)/(b.maxX-b.minX+3),(size.h-70)/(b.maxY-b.minY+3)));setView({scale,x:size.w/2-(b.maxX+b.minX)/2*scale,y:size.h/2+(b.maxY+b.minY)/2*scale});};
 useEffect(()=>{const el=svg.current;if(!el)return;const obs=new ResizeObserver(()=>setSize({w:el.clientWidth,h:el.clientHeight}));obs.observe(el);return()=>obs.disconnect();},[]);
 useEffect(()=>{fit();},[project.id,levelId]);
 const previousSize=useRef(size);
 useEffect(()=>{const previous=previousSize.current;if(!previous.w||!previous.h)fit();else setView(v=>({...v,x:v.x+(size.w-previous.w)/2,y:v.y+(size.h-previous.h)/2}));previousSize.current=size;},[size.w,size.h]);
 useEffect(()=>{if(!issueFocus||!size.w||!size.h)return;const radius=2.5,scale=Math.max(20,Math.min(220,size.w/(radius*2),size.h/(radius*2)));setView({scale,x:size.w/2-issueFocus.point.x*scale,y:size.h/2+issueFocus.point.y*scale});},[issueFocus?.nonce,size.w,size.h]);
 useEffect(()=>{resetDraft();},[tool,levelId,project.id]);
 useEffect(()=>{if(offsetTarget&&!project.entities.some(e=>e.id===offsetTarget))setOffsetTarget(null);},[project.entities,offsetTarget]);
 useEffect(()=>onZoom(view.scale),[view.scale]);
 function zoom(factor:number,c={x:size.w/2,y:size.h/2}){setView(v=>{const scale=Math.min(1500,Math.max(2,v.scale*factor)),f=scale/v.scale;return {scale,x:c.x-(c.x-v.x)*f,y:c.y-(c.y-v.y)*f};});}
 useEffect(()=>{const el=svg.current;if(!el)return;const wheel=(e:WheelEvent)=>{e.preventDefault();if(gripDrag.current)return;const r=el.getBoundingClientRect();zoom(Math.exp(-e.deltaY*.001),{x:e.clientX-r.left,y:e.clientY-r.top});};el.addEventListener('wheel',wheel,{passive:false});return()=>el.removeEventListener('wheel',wheel);},[]);
 function worldPoint(e:React.PointerEvent){const r=svg.current!.getBoundingClientRect();return {x:(e.clientX-r.left-view.x)/view.scale,y:(view.y-(e.clientY-r.top))/view.scale};}
 function coordinates(e:React.PointerEvent){const free=tool==='room'||tool==='rotate'||tool==='arc'||tool==='circle';const locked=ortho&&!free;const raw=worldPoint(e),snap=cadSnap(raw,references?expandEntities(visible,project.blocks):[],10/view.scale,grid,anchor||undefined,locked);if(anchor&&!locked&&!free&&polar&&snap.kind!=='Referencia'&&distance(anchor,raw)>.001){const angle=Math.atan2(raw.y-anchor.y,raw.x-anchor.x),step=polar*Math.PI/180,nearest=Math.round(angle/step)*step,diff=Math.abs(Math.atan2(Math.sin(angle-nearest),Math.cos(angle-nearest)));if(diff<7*Math.PI/180){const d=distance(anchor,raw);return {point:{x:anchor.x+d*Math.cos(nearest),y:anchor.y+d*Math.sin(nearest)},kind:`Polar ${Math.round(nearest*180/Math.PI)}°`};}}return snap;}
 function commitHatch(points:Point[]){if(project.layers.some(l=>l.id==='drawing'&&(l.locked||!l.visible))){notify('Activa y desbloquea la capa Dibujo auxiliar.');return false;}const e:Entity={id:uid(),type:'hatch',levelId,layerId:'drawing',points,pattern:settings.hatchPattern,spacing:settings.hatchSpacing,angle:settings.hatchAngle};if(commit({...project,entities:[...project.entities,e]})){setSelected([e.id]);resetDraft();notify('Sombreado creado. Su contorno es independiente del original.');return true;}return false;}
 function finishDraft(close=false){
  if(tool==='polygonRoom'||tool==='polygonSlab'||tool==='hole'){
   if(draftPoints.length<3){notify('Marca al menos tres vértices.');return;}
   try{const result=tool==='hole'?addPolygonHole(project,selected[0],draftPoints):createPolygon(project,tool,draftPoints,levelId,settings.label||'Polígono',settings.thickness);if(commit(result.project)){setSelected([result.id]);resetDraft();notify('Contorno guardado. G edita vértices; Propiedades permite edición numérica.');}}catch(e){notify((e as Error).message);}return;
  }
  if(tool==='hatch'){if(draftPoints.length<3){notify('Marca al menos tres vértices para el sombreado.');return;}commitHatch(draftPoints);return;}
  if(tool==='polyline'){if(draftPoints.length<(close?3:2)){notify(close?'Necesitas al menos tres vértices para cerrar.':'Necesitas al menos dos vértices.');return;}
   if(project.layers.some(l=>l.id==='drawing'&&(l.locked||!l.visible))){notify('Activa y desbloquea la capa Dibujo auxiliar antes de terminar.');return;}
   const e:Entity={id:uid(),type:'polyline',levelId,layerId:'drawing',points:draftPoints,closed:close};if(commit({...project,entities:[...project.entities,e]})){setSelected([e.id]);resetDraft();notify(close?'Polilínea cerrada guardada.':'Polilínea abierta guardada.');}return;
  }
 }
 function applyTransform(t:Transform){try{const result=transformSelection(project,selected,t);if(commit(result.project)){setSelected(result.ids);setAnchor(null);chainStart.current=null;notify(t.kind==='mirror'?'Copia reflejada creada. Se conservaron los originales.':'Transformación aplicada. Ctrl+Z para deshacer.');}}catch(e){notify((e as Error).message);}}
 function addAt(p:Point){
  if(tool==='pan'||tool==='select'||tool==='grips'){setSelected([]);return;}
  if(tool==='fillet'){notify('Pulsa dos líneas por el lado que deseas conservar.');return;}
  if(tool==='insert'){try{const result=insertBlock(project,settings.blockId,p,levelId,settings.blockScale,settings.blockAngle);if(commit(result.project)){setSelected(result.ids);notify('Bloque insertado. Pulsa otra posición para repetir o Esc para salir.');}}catch(error){notify((error as Error).message);}return;}
  if(tool==='trim'||tool==='extend'){notify('Haz clic sobre el tramo o extremo de una línea o muro.');return;}
  if(tool==='offset'){
   if(!offsetTarget){notify('Selecciona una línea, muro o círculo para hacer el desfase.');return;}
   try{const result=offsetEntity(project,offsetTarget,settings.offset,p);if(commit(result.project)){setSelected(result.ids);setOffsetTarget(null);notify('Desfase creado. Selecciona otro objeto o pulsa Esc para salir.');}}catch(e){notify((e as Error).message);}return;
  }
  if(['rotate','mirror','scale'].includes(tool)){
   if(!selected.length){notify('Selecciona los objetos antes de indicar el punto base.');return;}
   if(!anchor){setAnchor(p);notify(tool==='mirror'?'Indica el segundo punto del eje de espejo.':tool==='rotate'?'Escribe el ángulo en grados y Enter, o marca una dirección respecto al eje X.':'Escribe el factor de escala y Enter; por ejemplo, 1.5. Las alturas se conservan.');return;}
   if(tool==='scale'){notify('Escribe un factor numérico en la barra de comandos; por ejemplo, 1.5.');return;}
   if(distance(anchor,p)<.01){notify('El segundo punto debe estar separado de la base.');return;}
   applyTransform(tool==='mirror'?{kind:'mirror',a:anchor,b:p}:{kind:'rotate',base:anchor,angle:Math.atan2(p.y-anchor.y,p.x-anchor.x)*180/Math.PI});return;
  }
  if(tool==='hole'&&!project.entities.some(e=>e.id===selected[0]&&(e.type==='polygonRoom'||e.type==='polygonSlab'))){notify('Selecciona primero un espacio o una losa poligonal.');return;}
  const layerId=['wall'].includes(tool)?'walls':['door','window'].includes(tool)?'openings':tool==='room'||tool==='polygonRoom'?'rooms':tool==='hole'?(project.entities.find(e=>e.id===selected[0])?.layerId||'drawing'):['dimension','text'].includes(tool)?'annotations':'drawing';
  if(tool!=='move'&&tool!=='copy'&&project.layers.find(l=>l.id===layerId)?.locked){notify('Desbloquea la capa antes de dibujar.');return;}
  if(tool!=='move'&&tool!=='copy'&&!project.layers.find(l=>l.id===layerId)?.visible){notify('Activa la visibilidad de la capa antes de dibujar.');return;}
  const base={id:uid(),levelId,layerId};let entity:Entity|undefined;
  if(tool==='polyline'||tool==='hatch'||tool==='arc'||tool==='polygonRoom'||tool==='polygonSlab'||tool==='hole'){
   if(draftPoints.length&&distance(draftPoints[draftPoints.length-1],p)<.001){notify('El siguiente punto debe ser distinto.');return;}
   if(draftPoints.length>=3&&tool!=='arc'&&distance(draftPoints[0],p)<.001){finishDraft(true);return;}
   if(draftPoints.length>=256){notify('Máximo 256 vértices. Termina el contorno.');return;}
   if(tool==='arc'&&draftPoints.length===2){try{const e:Entity={...base,type:'arc',...arcThrough(draftPoints[0],draftPoints[1],p)};if(commit({...project,entities:[...project.entities,e]})){setSelected([e.id]);resetDraft();notify('Arco creado.');}}catch(error){notify((error as Error).message);}return;}
   setDraftPoints(ps=>[...ps,p]);setAnchor(p);notify(tool==='arc'?(draftPoints.length?'Indica el punto final del arco.':'Indica un punto intermedio del arco.'):'Continúa marcando vértices. Enter termina; CLOSE cierra; Esc descarta el trazo.');return;
  }
  if(tool==='door'||tool==='window'){
   const candidates=visible.filter((e):e is Wall=>e.type==='wall').map(w=>({wall:w,...projectPoint(p,w.a,w.b)})).sort((a,b)=>a.distance-b.distance);
   const nearest=candidates[0];if(!nearest||nearest.distance>Math.max(.3,18/view.scale)){notify('Haz clic cerca del eje de un muro.');return;}
   const length=distance(nearest.wall.a,nearest.wall.b);if(length<settings.width){notify('El muro es más corto que la abertura.');return;}
   const t=Math.max(settings.width/(2*length),Math.min(1-settings.width/(2*length),nearest.t));
   entity={...base,type:tool,wallId:nearest.wall.id,t,width:settings.width,height:settings.height,sill:tool==='door'?0:settings.sill,flip:false,styleId:project.openingStyles?.find(s=>s.id===settings.openingStyleId&&s.kind===tool)?.id,openRatio:project.openingStyles?.find(s=>s.id===settings.openingStyleId&&s.kind===tool)?.defaults.openRatio};
  }else if(tool==='text'){entity={...base,type:'text',at:p,text:settings.label||'Nota',size:.22};}
  else if(!anchor){setAnchor(p);chainStart.current=p;notify(tool==='move'||tool==='copy'?'Indica el punto de destino.':'Indica el segundo punto, escribe coordenadas o una distancia.');return;}
  else if(tool==='move'||tool==='copy'){
   if(!selected.length){notify('Selecciona elementos antes de mover.');setAnchor(null);return;}
   const dx=p.x-anchor.x,dy=p.y-anchor.y;
   try{const result=translateSelection(project,selected,dx,dy,tool==='copy');if(commit(result.project)){setSelected(result.ids);setAnchor(null);chainStart.current=null;notify(tool==='copy'?'Copia creada.':'Elementos desplazados.');}}catch(e){notify((e as Error).message);}return;
  }else if(distance(anchor,p)<.01){notify('La longitud debe ser mayor a 0.01 m.');return;}
  else if(tool==='sectionLine'){try{if(commit(placeViewLine(project,settings.sectionId||undefined,anchor,p))){setAnchor(null);notify('Línea guardada. Abre Cortes / fachadas para dirección, profundidad y LAYOUT.');}}catch(e){notify((e as Error).message);}return;}
  else if(tool==='wall'){const style=project.wallStyles?.find(s=>s.id===settings.wallStyleId);entity={...base,type:'wall',a:anchor,b:p,thickness:style?styleThickness(style):settings.thickness,height:settings.height,styleId:style?.id};}
  else if(tool==='line')entity={...base,type:'line',a:anchor,b:p};
  else if(tool==='dimension')entity={...base,type:'dimension',a:anchor,b:p,offset:.65,targetId:dimensionTarget(anchor,p,project,levelId)};
  else if(tool==='room')entity={...base,type:'room',a:anchor,b:p,name:settings.label||'Nuevo espacio'};
  else if(tool==='circle')entity={...base,type:'circle',center:anchor,radius:distance(anchor,p)};
  if(entity&&commit({...project,entities:[...project.entities,entity]})){setSelected([entity.id]);setAnchor(tool==='wall'||tool==='line'?p:null);notify(tool==='wall'||tool==='line'?'Continúa el trazado. Esc para finalizar.':'Elemento creado.');return true;}
 }
 useImperativeHandle(ref,()=>({fit,zoom:(f)=>zoom(f),cancel:(clearSelection=true)=>{resetDraft();if(clearSelection)setSelected([]);},hasAnchor:()=>!!anchor||!!offsetTarget||!!filletFirst,finish:(close=false)=>{
  if(tool==='polyline'||tool==='hatch'||tool==='polygonRoom'||tool==='polygonSlab'||tool==='hole'){finishDraft(close);return;}
  if(tool==='arc'&&draftPoints.length){notify('Completa los tres puntos del arco o pulsa Esc para descartarlo.');return;}
  if(close){if(!anchor||!chainStart.current||!['line','wall'].includes(tool)){notify('CLOSE requiere una cadena activa de líneas o muros.');return;}if(distance(anchor,chainStart.current)<.01){notify('El contorno ya está cerrado.');}else {if(!addAt(chainStart.current))return;notify('Contorno cerrado.');}}
  resetDraft();if(!close)notify('Trazo terminado. Enter repite el último comando.');
 },command:(value)=>{try{
  if(anchor&&(tool==='rotate'||tool==='scale')&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value.trim())){const n=Number(value);applyTransform(tool==='rotate'?{kind:'rotate',base:anchor,angle:n}:{kind:'scale',base:anchor,factor:n});return;}
  const p=parsePointInput(value,anchor,tool==='circle'?null:cursor);setCursor(p);onPointer(p);addAt(p);
 }catch(e){notify((e as Error).message);}}}));
 function startViewGrip(id:string,key:'a'|'b',e:React.PointerEvent){if(e.button!==0)return;const view=project.views?.find(v=>v.id===id);if(!view)return;e.stopPropagation();e.preventDefault();sectionDrag.current={base:project,id,key,start:worldPoint(e),point:view[key],pointerId:e.pointerId,next:null,error:''};svg.current?.setPointerCapture(e.pointerId);}
 function updateViewGrip(e:React.PointerEvent){const d=sectionDrag.current;if(!d)return;const q=worldPoint(e),point={x:d.point.x+q.x-d.start.x,y:d.point.y+q.y-d.start.y},view=d.base.views!.find(v=>v.id===d.id)!;try{d.next=placeViewLine(d.base,d.id,d.key==='a'?point:view.a,d.key==='b'?point:view.b);d.error='';setGripPreview(d.next);setGripStatus('Extremo de vista · Suelta para confirmar · Esc cancela');}catch(error){d.next=null;d.error=(error as Error).message;setGripPreview(null);setGripStatus(d.error);}}
 function startGrip(g:Grip,e:React.PointerEvent){if(e.button!==0)return;e.stopPropagation();e.preventDefault();gripDrag.current={base:project,id:selected[0],key:g.key,start:worldPoint(e),pointerId:e.pointerId,next:null,error:''};svg.current?.setPointerCapture(e.pointerId);setGripStatus(g.label+(g.value!==undefined?' · Arrastra arriba para aumentar, abajo para reducir.':' · Arrastra para modificar.'));}
 function updateGrip(e:React.PointerEvent){const d=gripDrag.current;if(!d||e.pointerId!==d.pointerId)return;const end=worldPoint(e);onPointer(end);try{d.next=dragGrip(d.base,d.id,d.key,d.start,end,e.shiftKey);d.error='';setGripPreview(d.next);const g=grips(d.next,d.id,view.scale).find(g=>g.key===d.key);setGripStatus((g?.label||'Control')+(g?.value!==undefined?': '+g.value.toFixed(3)+(d.key==='angle'?'°':d.key==='scale'?'':' m'):'')+' · Suelta para guardar · Esc cancela');}catch(error){d.next=null;d.error=(error as Error).message;setGripPreview(null);setGripStatus('Cambio no válido: '+d.error);}}
 function up(e:React.PointerEvent){pan.current=null;const section=sectionDrag.current;if(section&&section.pointerId===e.pointerId){updateViewGrip(e);const next=section.next,error=section.error;cancelGrip();if(error)notify(error);else if(next&&section.base===project)commit(next);return;}const s=selectDrag.current;if(s&&s.pointerId===e.pointerId){const end=worldPoint(e),a=s.start;selectDrag.current=null;setSelectionBox(null);if(distance(a,end)<4/view.scale){if(!s.shift)setSelected([]);}else{const left=Math.min(a.x,end.x),right=Math.max(a.x,end.x),bottom=Math.min(a.y,end.y),top=Math.max(a.y,end.y),inside=end.x>=a.x;const hit=visible.filter(entity=>{if(project.layers.find(l=>l.id===entity.layerId)?.locked)return false;const b=entity.type==='door'||entity.type==='window'?(()=>{const wall=project.entities.find((w):w is Wall=>w.type==='wall'&&w.id===entity.wallId);if(!wall)return null;const at=openingPose(entity,wall).center;return {minX:at.x-entity.width/2,minY:at.y-entity.width/2,maxX:at.x+entity.width/2,maxY:at.y+entity.width/2};})():bounds([entity],project.blocks);if(!b)return false;return inside?b.minX>=left&&b.maxX<=right&&b.minY>=bottom&&b.maxY<=top:b.maxX>=left&&b.minX<=right&&b.maxY>=bottom&&b.minY<=top;}).map(e=>e.id);setSelected(s.shift?[...new Set([...selected,...hit])]:hit);notify(`${hit.length} elemento(s) en la selección ${inside?'interior':'de cruce'}.`);}if(svg.current?.hasPointerCapture(e.pointerId))svg.current.releasePointerCapture(e.pointerId);return;}const d=gripDrag.current;if(!d||d.pointerId!==e.pointerId)return;updateGrip(e);const next=d.next,error=d.error;cancelGrip();if(error){notify('Sin cambios: '+error);return;}if(next&&d.base===project&&JSON.stringify(next)!==JSON.stringify(project)&&commit(next))notify('Edición aplicada. Ctrl+Z para deshacer.');}
 function move(e:React.PointerEvent){if(sectionDrag.current){updateViewGrip(e);return;}if(gripDrag.current){updateGrip(e);return;}if(selectDrag.current){setSelectionBox({a:selectDrag.current.start,b:worldPoint(e)});return;}if(pan.current){const s=pan.current;setView(v=>({...v,x:s.vx+e.clientX-s.x,y:s.vy+e.clientY-s.y}));return;}const snap=coordinates(e);setCursor(snap.point);setSnapKind(snap.kind);onPointer(snap.point);}
 function down(e:React.PointerEvent){setMenu(null);if(e.button===1||tool==='pan'){e.preventDefault();pan.current={x:e.clientX,y:e.clientY,vx:view.x,vy:view.y};svg.current?.setPointerCapture(e.pointerId);return;}if(e.button===0&&(tool==='select'||tool==='grips')){selectDrag.current={start:worldPoint(e),pointerId:e.pointerId,shift:e.shiftKey};svg.current?.setPointerCapture(e.pointerId);return;}if(e.button===0)addAt(tool==='offset'?worldPoint(e):coordinates(e).point);}
 function select(e:Entity,event:React.PointerEvent){
  if(event.button===1||tool==='pan'){down(event);return;}if(event.button!==0)return;
  if(tool==='fillet'){
   if(e.type!=='line'){notify('El empalme admite líneas; descompón la polilínea si necesitas editar sus segmentos.');return;}
   if(!filletFirst){setFilletFirst({id:e.id,pick:worldPoint(event)});setSelected([e.id]);notify('Pulsa la segunda línea por el lado que quieres conservar.');return;}
   try{const result=filletLines(project,filletFirst.id,filletFirst.pick,e.id,worldPoint(event),settings.radius);if(commit(result.project)){setSelected(result.ids);resetDraft();notify('Empalme creado y líneas ajustadas. Ctrl+Z deshace toda la operación.');}}catch(error){notify((error as Error).message);}return;
  }
  if(tool==='hole'&&!draftPoints.length&&!selected.includes(e.id)&&(e.type==='polygonRoom'||e.type==='polygonSlab')){setSelected([e.id]);notify('Objeto elegido. Marca los vértices interiores y termina con Enter.');return;}
  if(tool==='hatch'&&!draftPoints.length){try{commitHatch(hatchBoundary(e));}catch(error){notify((error as Error).message);}return;}
  if(tool==='trim'||tool==='extend'){
   try{const result=editSegment(project,e.id,worldPoint(event),tool,selected);if(commit(result.project))notify(tool==='trim'?'Tramo recortado. Continúa o pulsa Esc.':'Extremo prolongado. Continúa o pulsa Esc.');}catch(error){notify((error as Error).message);}return;
  }
  if(tool==='offset'&&!offsetTarget){if(!isBoundary(e)){notify('Elige una línea, muro o círculo.');return;}setOffsetTarget(e.id);setSelected([e.id]);notify(`Desfase ${settings.offset} m: marca el lado deseado.`);return;}
  if(['rotate','mirror','scale'].includes(tool)&&(!selected.length||event.shiftKey)&&!anchor){setSelected(event.shiftKey?(selected.includes(e.id)?selected.filter(id=>id!==e.id):[...selected,e.id]):[e.id]);notify('Selección lista. Shift añade objetos; marca el punto base o escribe sus coordenadas.');return;}
  if(tool==='select'||tool==='grips'){setMenu(null);setSelected(event.shiftKey?(selected.includes(e.id)?selected.filter(id=>id!==e.id):[...selected,e.id]):[e.id]);}else if(tool==='move'||tool==='copy'){if(!selected.length)setSelected([e.id]);addAt(coordinates(event).point);}else addAt(tool==='offset'?worldPoint(event):coordinates(event).point);
 }
 const shown=gripPreview||project;
 const handles=tool==='grips'&&selected.length===1?grips(shown,selected[0],view.scale):[];
 const step=view.scale>120?.1:1,spacing=step*view.scale;
 let arcPreview='';if(tool==='arc'&&draftPoints.length===2&&cursor)try{arcPreview=arcPath(arcThrough(draftPoints[0],draftPoints[1],cursor));}catch{}
 return <svg ref={svg} className={`drawing-canvas tool-${tool}`} onPointerMove={move} onPointerDown={down} onPointerUp={up} onPointerCancel={()=>{pan.current=null;selectDrag.current=null;setSelectionBox(null);cancelGrip();}} onLostPointerCapture={()=>{pan.current=null;if(gripDrag.current||sectionDrag.current)cancelGrip();}} onContextMenu={e=>{e.preventDefault();const target=(e.target as Element).closest('[data-entity]');const id=target?.getAttribute('data-entity');if(id&&project.entities.some(entity=>entity.id===id&&entity.levelId===levelId&&!project.layers.find(l=>l.id===entity.layerId)?.locked)){if(!selected.includes(id))setSelected([id]);}else if(!selected.length){resetDraft();return;}const rect=svg.current!.getBoundingClientRect();setMenu({x:Math.max(0,Math.min(e.clientX-rect.left,size.w-190)),y:Math.max(0,Math.min(e.clientY-rect.top,size.h-270))});}} aria-label="Plano arquitectónico interactivo">
  <defs><pattern id="grid" width={spacing} height={spacing} patternUnits="userSpaceOnUse" x={view.x%spacing} y={view.y%spacing}><circle cx={spacing/2} cy={spacing/2} r=".75" fill="#435066"/></pattern></defs><rect width="100%" height="100%" fill="#111b29"/><rect width="100%" height="100%" fill="url(#grid)" opacity=".6"/>
  <g transform={`translate(${view.x} ${view.y}) scale(${view.scale} ${-view.scale})`}>
   {ghost&&project.levels.filter(l=>l.id!==levelId).map(l=><PlanEntities key={l.id} project={project} levelId={l.id} ghost/>)}
   <PlanEntities project={shown} levelId={levelId} selected={selected} onSelect={select} onComponentSelect={tool==='grips'?(id,e)=>{if(e.button===0)setSelected([id]);else if(e.button===1)down(e);}:undefined} hitWidth={10/view.scale} onViewEndpoint={tool==='sectionLine'||tool==='grips'?startViewGrip:undefined}/>
   {issueFocus&&<g data-issue-focus="true" pointerEvents="none" stroke="#ff6578" fill="none" strokeWidth={2/view.scale}>{issueFocus.boxes.map((b,i)=><rect key={i} x={b.min.x} y={b.min.y} width={b.max.x-b.min.x} height={b.max.y-b.min.y} strokeDasharray={`${8/view.scale} ${5/view.scale}`}/>)}<circle cx={issueFocus.point.x} cy={issueFocus.point.y} r={13/view.scale}/><path d={`M ${issueFocus.point.x-.25} ${issueFocus.point.y} h .5 M ${issueFocus.point.x} ${issueFocus.point.y-.25} v .5`}/></g>}
   {handles.map(g=><g key={g.key} data-grip={g.key} role="button" aria-label={g.label} onPointerDown={e=>startGrip(g,e)} style={{cursor:g.value===undefined?'move':'ns-resize'}}><rect x={g.point.x-6/view.scale} y={g.point.y-6/view.scale} width={12/view.scale} height={12/view.scale} rx={2/view.scale} fill={g.value===undefined?'#67d6ff':'#efb965'} stroke="#111b29" strokeWidth={1.5/view.scale}/><title>{g.label}{g.value!==undefined?': '+g.value.toFixed(3)+' · Arrastra verticalmente':''}</title></g>)}
   {draftPoints.length>0&&<g pointerEvents="none" stroke="#efb965" fill="none" strokeWidth={1.5/view.scale}><polyline points={[...draftPoints,...(cursor?[cursor]:[])].map(p=>`${p.x},${p.y}`).join(' ')} strokeDasharray={`${4/view.scale} ${3/view.scale}`}/>{arcPreview&&<path d={arcPreview}/>} {draftPoints.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r={3/view.scale} fill="#efb965"/>)}</g>}
   {anchor&&cursor&&tool!=='scale'&&<g stroke="#efb965" strokeWidth={1.2/view.scale} fill="none" pointerEvents="none" strokeDasharray={`${5/view.scale} ${4/view.scale}`}>
    {tool==='room'?<rect x={Math.min(anchor.x,cursor.x)} y={Math.min(anchor.y,cursor.y)} width={Math.abs(cursor.x-anchor.x)} height={Math.abs(cursor.y-anchor.y)}/>:tool==='circle'?<circle cx={anchor.x} cy={anchor.y} r={distance(anchor,cursor)}/>:<line x1={anchor.x} y1={anchor.y} x2={cursor.x} y2={cursor.y}/>}
    <circle cx={anchor.x} cy={anchor.y} r={3/view.scale} fill="#efb965"/>
   </g>}
   {cursor&&tool!=='select'&&tool!=='grips'&&tool!=='pan'&&<g pointerEvents="none" stroke={snapKind.startsWith('Referencia')?'#5fd9bd':'#efb965'} strokeWidth={1/view.scale}><line x1={cursor.x-12/view.scale} y1={cursor.y} x2={cursor.x+12/view.scale} y2={cursor.y}/><line x1={cursor.x} y1={cursor.y-12/view.scale} x2={cursor.x} y2={cursor.y+12/view.scale}/>{snapKind.startsWith('Referencia')&&<rect x={cursor.x-5/view.scale} y={cursor.y-5/view.scale} width={10/view.scale} height={10/view.scale} fill="none"/>}</g>}
  </g>
  {selectionBox&&<rect x={view.x+Math.min(selectionBox.a.x,selectionBox.b.x)*view.scale} y={view.y-Math.max(selectionBox.a.y,selectionBox.b.y)*view.scale} width={Math.abs(selectionBox.a.x-selectionBox.b.x)*view.scale} height={Math.abs(selectionBox.a.y-selectionBox.b.y)*view.scale} fill={selectionBox.b.x>=selectionBox.a.x?'#3484cf':'#38a78a'} fillOpacity=".16" stroke={selectionBox.b.x>=selectionBox.a.x?'#5ab5fa':'#69dcc1'} strokeDasharray={selectionBox.b.x>=selectionBox.a.x?undefined:'5 4'} pointerEvents="none"/>}
  {menu&&<foreignObject x={menu.x} y={menu.y} width={185} height={275}><div className="cad-context-menu" onPointerDown={e=>e.stopPropagation()} onContextMenu={e=>e.preventDefault()}>{(['move','copy','scale','rotate','grips','properties','erase','selectall'] as const).map(action=><button key={action} type="button" onClick={()=>{setMenu(null);onAction(action);}}>{({move:'Mover',copy:'Copiar',scale:'Escalar',rotate:'Girar',grips:'Editar con mouse',properties:'Propiedades',erase:'Borrar',selectall:'Seleccionar todo'})[action]}</button>)}</div></foreignObject>}
  {gripStatus&&<foreignObject x={14} y={14} width={Math.max(100,size.w-28)} height={70} pointerEvents="none"><div role="status" style={{background:'#1c2b3f',color:'#efb965',padding:10,borderRadius:6,fontSize:13,maxWidth:660}}>{gripStatus}</div></foreignObject>}
  {anchor&&cursor&&tool!=='scale'&&<g transform={`translate(${view.x+cursor.x*view.scale+18} ${view.y-cursor.y*view.scale-18})`} pointerEvents="none"><rect x="0" y="-18" width="105" height="27" rx="5" fill="#e9b567"/><text x="10" y="0" fontSize="13" fill="#182233" fontFamily="monospace">{tool==='rotate'?(Math.atan2(cursor.y-anchor.y,cursor.x-anchor.x)*180/Math.PI).toFixed(1)+'°':distance(anchor,cursor).toFixed(3)+' m'}</text></g>}
 </svg>;
});
