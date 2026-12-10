import {projectSchema,uid,type Project,type Wall} from './model';
import {wallStyleSchema,styleThickness,type WallStyle,type WallSkin} from './wallStyleSchema';
export {wallStyleSchema,styleThickness,type WallStyle,type WallSkin} from './wallStyleSchema';
export function wallSkins(project:Project,wall:Wall):WallSkin[]{
 const style=project.wallStyles?.find(s=>s.id===wall.styleId);
 const skins=style?.layers||[{id:'legacy',name:'Muro de una capa',material:'Muro genérico',thickness:wall.thickness,color:'#dbe1e6',pattern:'solid' as const}];
 return wall.styleFlipped?[...skins].reverse():skins;
}
function unlocked(p:Project,w:Wall){if(p.layers.some(l=>l.id===w.layerId&&l.locked)||p.entities.some(e=>'wallId'in e&&e.wallId===w.id&&p.layers.some(l=>l.id===e.layerId&&l.locked)))throw Error('Hay muros o vanos afectados en capas bloqueadas.');}
function validate(p:Project){const r=projectSchema.safeParse(p);if(!r.success)throw Error(r.error.issues[0].message);return r.data;}
export function saveWallStyle(p:Project,style:WallStyle):Project{
 const s=wallStyleSchema.parse(style);p.entities.filter((e):e is Wall=>e.type==='wall'&&e.styleId===s.id).forEach(w=>unlocked(p,w));
 return validate({...p,wallStyles:p.wallStyles?.some(v=>v.id===s.id)?p.wallStyles.map(v=>v.id===s.id?s:v):[...(p.wallStyles||[]),s],entities:p.entities.map(e=>e.type==='wall'&&e.styleId===s.id?{...e,thickness:styleThickness(s)}:e)});
}
export function assignWallStyle(p:Project,ids:string[],styleId?:string):Project{
 const style=p.wallStyles?.find(s=>s.id===styleId);if(styleId&&!style)throw Error('Estilo de muro inexistente.');
 const walls=p.entities.filter((e):e is Wall=>e.type==='wall'&&ids.includes(e.id));if(!walls.length)throw Error('Selecciona al menos un muro.');walls.forEach(w=>unlocked(p,w));
 return validate({...p,entities:p.entities.map(e=>e.type==='wall'&&ids.includes(e.id)?{...e,styleId,styleFlipped:false,thickness:style?styleThickness(style):e.thickness}:e)});
}
export function duplicateWallStyle(s:WallStyle):WallStyle{return {...s,id:uid(),name:(s.name+' copia').slice(0,80),layers:s.layers.map(l=>({...l,id:uid()}))};}
export function newWallStyle():WallStyle{return {id:uid(),name:'Nuevo muro compuesto',layers:[{id:uid(),name:'Acabado izquierdo',material:'Aplanado',thickness:.015,color:'#e6d8bc',pattern:'diagonal'},{id:uid(),name:'Núcleo',material:'Mampostería',thickness:.15,color:'#bf8264',pattern:'cross'},{id:uid(),name:'Acabado derecho',material:'Aplanado',thickness:.015,color:'#e6d8bc',pattern:'diagonal'}]};}
