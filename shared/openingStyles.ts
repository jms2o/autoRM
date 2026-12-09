import {projectSchema,uid,type Project,type Opening} from './model';
import {openingStyleSchema,type OpeningStyle} from './openingStyleSchema';
export {openingStyleSchema,openingFit,type OpeningStyle} from './openingStyleSchema';
export const openingStyle=(p:Project,o:Opening)=>p.openingStyles?.find(s=>s.id===o.styleId);
export const openingAmount=(s:OpeningStyle,o:Opening)=>o.openRatio??s.defaults.openRatio;
export function newOpeningStyle(kind:'door'|'window'='door'):OpeningStyle{return {id:uid(),name:kind==='door'?'Nueva puerta':'Nueva ventana',kind,operation:kind==='door'?'hinged':'sliding',frame:{width:.05,depth:.12,material:{name:'Aluminio',color:'#455d70'}},panels:{count:kind==='door'?1:2,thickness:kind==='door'?.04:.02,material:{name:kind==='door'?'Madera':'Vidrio',color:kind==='door'?'#bc956c':'#91cddd'},glass:kind==='window'},defaults:{width:kind==='door'?.9:1.2,height:kind==='door'?2.1:1.2,sill:kind==='door'?0:1,openRatio:kind==='door'?1:0}};}
const dimensions=(s:OpeningStyle)=>({width:s.defaults.width,height:s.defaults.height,sill:s.defaults.sill,openRatio:s.defaults.openRatio});
function unlocked(p:Project,o:Opening){const host=p.entities.find(e=>e.id===o.wallId);if(p.layers.some(l=>l.locked&&(l.id===o.layerId||l.id===host?.layerId)))throw Error('El vano o su muro está en una capa bloqueada.');}
function validate(p:Project){const r=projectSchema.safeParse(p);if(!r.success)throw Error(r.error.issues[0].message);return r.data;}
export function saveOpeningStyle(p:Project,style:OpeningStyle,applyDefaults=false):Project{
 const s=openingStyleSchema.parse(style);p.entities.filter((e):e is Opening=>(e.type==='door'||e.type==='window')&&e.styleId===s.id).forEach(e=>unlocked(p,e));
 return validate({...p,openingStyles:p.openingStyles?.some(v=>v.id===s.id)?p.openingStyles.map(v=>v.id===s.id?s:v):[...(p.openingStyles||[]),s],entities:p.entities.map(e=>(e.type==='door'||e.type==='window')&&e.styleId===s.id&&applyDefaults?{...e,...dimensions(s)}:e)});
}
export function assignOpeningStyle(p:Project,ids:string[],styleId?:string,applyDefaults=false):Project{
 const style=p.openingStyles?.find(s=>s.id===styleId);if(styleId&&!style)throw Error('Estilo de abertura inexistente.');
 const openings=p.entities.filter((e):e is Opening=>(e.type==='door'||e.type==='window')&&ids.includes(e.id));if(!openings.length)throw Error('Selecciona al menos una puerta o ventana.');openings.forEach(o=>unlocked(p,o));
 if(style&&openings.some(o=>o.type!==style.kind))throw Error('El estilo y el vano deben ser del mismo tipo.');
 return validate({...p,entities:p.entities.map(e=>(e.type==='door'||e.type==='window')&&ids.includes(e.id)?{...e,styleId,...(style?{openRatio:e.openRatio??style.defaults.openRatio}:{}),...(style&&applyDefaults?dimensions(style):{})}:e)});
}
export const duplicateOpeningStyle=(s:OpeningStyle):OpeningStyle=>({...structuredClone(s),id:uid(),name:(s.name+' copia').slice(0,80)});

// A repeatable type mark, shared by symbols and schedule. Explicit marks can repeat.
export function openingIdentifier(p:Project,o:Opening){if(o.tag)return o.tag;const s=openingStyle(p,o),key=JSON.stringify([o.type,o.styleId,o.width,o.height,o.sill,s?.frame.material.name,s?.panels.material.name]);let hash=2166136261;for(const c of key)hash=Math.imul(hash^c.charCodeAt(0),16777619);return (o.type==='door'?'P-':'V-')+(hash>>>0).toString(16).padStart(8,'0').toUpperCase();}
