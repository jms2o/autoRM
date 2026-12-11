import {renderToStaticMarkup} from 'react-dom/server';
import {PlanEntities} from './PlanEntities';
import {bounds} from '../shared/geometry';
import type {Project} from '../shared/model';
export function download(name:string,data:string,type='application/json'){const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);}
export const safeName=(s:string)=>s.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ_-]/g,'_');
export function svgDrawing(p:Project,levelId:string,scale=100){const es=p.entities.filter(e=>e.levelId===levelId&&p.layers.find(l=>l.id===e.layerId)?.visible),b=bounds(es,p.blocks,(p.components||[]).filter(c=>c.levelId===levelId));const margin=2,minX=b.minX-margin,maxY=b.maxY+margin,w=b.maxX-b.minX+margin*2,h=b.maxY-b.minY+margin*2;return renderToStaticMarkup(<svg xmlns="http://www.w3.org/2000/svg" width={`${w*1000/scale}mm`} height={`${h*1000/scale}mm`} viewBox={`${minX} ${-maxY} ${w} ${h}`}><g transform="scale(1 -1)"><PlanEntities project={p} levelId={levelId} print paperScale={scale}/></g></svg>);}
const escapeHtml=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function printDrawing(p:Project,levelId:string,scale:number,paper:'A4'|'A3'){
 const svg=svgDrawing(p,levelId,scale),b=bounds(p.entities.filter(e=>e.levelId===levelId),p.blocks,(p.components||[]).filter(c=>c.levelId===levelId)),w=(b.maxX-b.minX+4)*1000/scale,h=(b.maxY-b.minY+4)*1000/scale;
 const pw=paper==='A3'?420:297,ph=paper==='A3'?297:210;
 if(w>pw-20||h>ph-45)throw new Error('El plano no cabe en la hoja a esa escala. Usa una escala menor (p. ej. 1:200) o papel A3.');
 const win=window.open('','_blank');if(!win)throw new Error('Permite las ventanas emergentes para imprimir.');
 win.document.write(`<!doctype html><html lang="es"><head><title>${escapeHtml(p.name)}</title><style>@page{size:${paper} landscape;margin:10mm}*{box-sizing:border-box}body{margin:0;font:12px Arial;color:#24384b}.sheet{width:${pw-20}mm}header{display:flex;justify-content:space-between;border-bottom:1px solid #24384b;padding:0 0 3mm}h1{font-size:17px;margin:0}main{height:${ph-45}mm;display:flex;align-items:center;justify-content:center}svg{flex-shrink:0}footer{border-top:1px solid #24384b;padding-top:2mm;display:flex;justify-content:space-between}.note{padding:16px;background:#edf2f7;margin-bottom:15px}@media print{.note{display:none}}</style></head><body><div class="note">Imprime al 100 %, sin ajustar a página y sin encabezados ni pies del navegador. Selecciona ${paper} horizontal. Puedes elegir «Guardar como PDF».</div><div class="sheet"><header><h1>${escapeHtml(p.name)}</h1><span>TRAZO / STUDIO</span></header><main>${svg}</main><footer><span>${escapeHtml(p.levels.find(l=>l.id===levelId)?.name||'Plano')} · Metros</span><span>Escala 1:${scale} · ${new Date().toLocaleDateString('es-MX')}</span></footer></div></body></html>`);win.document.close();win.focus();win.print();
}
export {toDxf} from '../shared/dxfExport';
