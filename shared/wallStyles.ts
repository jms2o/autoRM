import {z} from 'zod';
import {projectSchema,uid,type Project,type Wall} from './model';
export const wallStyleSchema=z.object({id:z.string().min(1).max(80),name:z.string().trim().min(1).max(80),layers:z.array(z.object({id:z.string().min(1).max(80),name:z.string().trim().min(1).max(80),material:z.string().trim().min(1).max(80),thickness:z.number().finite().min(.001).max(2),color:z.string().regex(/^#[0-9a-fA-F]{6}$/),pattern:z.enum(['solid','diagonal','cross'])})).min(1).max(12)}).superRefine((s,ctx)=>{
 const total=s.layers.reduce((n,l)=>n+l.thickness,0);if(total<.05-1e-9||total>2+1e-9)ctx.addIssue({code:'custom',message:'El espesor total del estilo debe estar entre 0.05 y 2 m.'});
 if(new Set(s.layers.map(l=>l.id)).size!==s.layers.length)ctx.addIssue({code:'custom',message:'Capas de material con IDs duplicados.'});
});
export type WallStyle=z.infer<typeof wallStyleSchema>;
export type WallSkin=WallStyle['layers'][number];
export const styleThickness=(s:WallStyle)=>s.layers.reduce((n,l)=>n+l.thickness,0);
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
