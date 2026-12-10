import {dimensionLabel} from './documentation';
import {regionRings} from './polygons';
import type {Entity,Point,Project,Sheet} from './model';
import {footprint} from './construction';
import {arcPoint} from './shapeMath';
import {distance,lerp,openingPose} from './geometry';
export type PaperDimension=Extract<Sheet['marks'][number],{type:'dimension'}>;
export type ModelAnchor=NonNullable<PaperDimension['modelPoints']>['a'];
export type AnchorIndex=Map<string,{levelId:string;points:Point[];rings?:Point[][]}>;
export function modelAnchorIndex(project:Project):AnchorIndex{
 const index:AnchorIndex=new Map();
 for(const e of project.entities)if(e.type!=='dimension')index.set(e.id,{levelId:e.levelId,points:entityPoints(e,project),...(e.type==='polygonRoom'||e.type==='polygonSlab'?{rings:regionRings(e)}:{})});
 for(const c of project.components||[])index.set(c.id,{levelId:c.levelId,points:[...footprint(c),{x:c.x,y:c.y}]});
 return index;
}
export const sheetViewports=(sheet:Sheet)=>[sheet.viewport,...(sheet.extraViewports||[])];
export function modelToPaper(p:Point,v:Sheet['viewport']):Point{return {x:v.x+v.w/2+(p.x-v.centerX)*1000/v.scale,y:v.y+v.h/2-(p.y-v.centerY)*1000/v.scale};}
export function paperToModel(p:Point,v:Sheet['viewport']):Point{return {x:v.centerX+(p.x-v.x-v.w/2)*v.scale/1000,y:v.centerY-(p.y-v.y-v.h/2)*v.scale/1000};}
function entityPoints(e:Entity,p:Project):Point[]{
 if(e.type==='room')return [e.a,{x:e.b.x,y:e.a.y},e.b,{x:e.a.x,y:e.b.y}];
 if('a'in e)return [e.a,e.b,lerp(e.a,e.b,.5)];
 if('points'in e)return e.points;
 if('at'in e)return [e.at];
 if(e.type==='circle')return [e.center,...[0,90,180,270].map(a=>arcPoint(e.center,e.radius,a))];
 if(e.type==='arc')return [e.center,arcPoint(e.center,e.radius,e.startAngle),arcPoint(e.center,e.radius,e.startAngle+e.sweep)];
 if('wallId'in e){const w=p.entities.find(w=>w.id===e.wallId);if(w?.type==='wall'){const pose=openingPose(e,w),a=pose.angle;return [pose.center,...[-.5,.5].map(k=>({x:pose.center.x+k*e.width*Math.cos(a),y:pose.center.y+k*e.width*Math.sin(a)}))];}}
 return [];
}
export function modelAnchors(project:Project,levelId:string,visibleOnly=false):ModelAnchor[]{
 const entities=project.entities.filter(e=>e.type!=='dimension'&&e.levelId===levelId&&(!visibleOnly||project.layers.some(l=>l.id===e.layerId&&l.visible))).flatMap(e=>e.type==='polygonRoom'||e.type==='polygonSlab'?regionRings(e).flatMap((r,ringIndex)=>r.map((point,pointIndex)=>({point,pointIndex,ringIndex,objectId:e.id}))):entityPoints(e,project).map((point,pointIndex)=>({point,pointIndex,objectId:e.id})));
 const components=(project.components||[]).filter(c=>c.levelId===levelId).flatMap(c=>[...footprint(c),{x:c.x,y:c.y}].map((point,pointIndex)=>({point,pointIndex,objectId:c.id})));
 return [...entities,...components];
}
export function pickModelAnchor(paper:Point,v:Sheet['viewport'],anchors:ModelAnchor[],tolerance=2.5):ModelAnchor{
 let best:ModelAnchor|undefined,nearest=tolerance;
 for(const a of anchors){const at=modelToPaper(a.point,v);if(at.x<v.x||at.x>v.x+v.w||at.y<v.y||at.y>v.y+v.h)continue;const d=distance(paper,at);if(d<nearest){nearest=d;best=a;}}
 return best??{point:paperToModel(paper,v)};
}
export function resolvePaperDimension(mark:PaperDimension,sheet:Sheet,project?:Project,index?:AnchorIndex){
 const style=project?.dimensionStyles?.find(s=>s.id===(mark.annotationStyleId||sheet.dimensionStyleId));
 const v=mark.viewportIndex===undefined?undefined:sheetViewports(sheet)[mark.viewportIndex];
 if(!mark.modelPoints){const length=Math.hypot(mark.x2-mark.x,mark.y2-mark.y);return {...mark,label:style?dimensionLabel(length*(v?v.scale:1)/1000,style):v?`${(length*v.scale/1000).toFixed(2)} m`:`${length.toFixed(1)} mm`,broken:false};}
 let broken=!v||!project||!!v.viewId;
 const anchors=index??(project?modelAnchorIndex(project):new Map());
 const resolve=(a:ModelAnchor)=>{if(a.invalidated){broken=true;return a.point;}if(!a.objectId)return a.point;const object=anchors.get(a.objectId),live=object?.levelId===v?.levelId?(a.ringIndex===undefined?object?.points[a.pointIndex!]:object?.rings?.[a.ringIndex]?.[a.pointIndex!]):undefined;if(!live)broken=true;return live??a.point;};
 const a=resolve(mark.modelPoints.a),b=resolve(mark.modelPoints.b),pa=v?modelToPaper(a,v):{x:mark.x,y:mark.y},pb=v?modelToPaper(b,v):{x:mark.x2,y:mark.y2},length=distance(a,b);
 return {...mark,x:pa.x,y:pa.y,x2:pb.x,y2:pb.y,broken,label:broken?'REF. PERDIDA':length<.001?'PUNTOS COINCIDENTES':style?dimensionLabel(length,style):`${length.toFixed(2)} m`};
}
export function removeSheetViewport(sheet:Sheet,index:number):Sheet{
 if(index<1||index>=sheetViewports(sheet).length)throw Error('No se puede quitar esta ventana.');
 return {...sheet,extraViewports:sheet.extraViewports?.filter((_,i)=>i!==index-1),marks:sheet.marks.flatMap(m=>{
  if(m.type!=='dimension'||m.viewportIndex===undefined)return [m];
  if(m.viewportIndex===index)return m.modelPoints?[]:[{...m,viewportIndex:undefined}];
  return [{...m,viewportIndex:m.viewportIndex>index?m.viewportIndex-1:m.viewportIndex}];
 })};
}
