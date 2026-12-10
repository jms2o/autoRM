import {createLayoutPdf} from '../shared/paperPdf';
import 'svg2pdf.js';
import type {Project,Sheet} from '../shared/model';
import {sheetSize,missingGlyphs,printableArea,planFont} from '../shared/documentation';
import {sheetWarnings} from '../shared/sheetPublication';
import {sheetSvg} from './sheetSvg';
let fonts:Promise<{normal:string;bold:string}>|undefined;
const base64=(bytes:Uint8Array)=>{let out='';for(let i=0;i<bytes.length;i+=16384)out+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(out);};
export function loadPlanFonts(){return fonts??=Promise.all(['Regular','Bold'].map(async kind=>{const r=await fetch(new URL(`fonts/NotoSans-${kind}.ttf`,document.baseURI));if(!r.ok)throw Error('No se pudo cargar la tipografía del plano.');return base64(new Uint8Array(await r.arrayBuffer()));})).then(([normal,bold])=>({normal,bold})).catch(e=>{fonts=undefined;throw e;});}
export async function standaloneSheetSvg(project:Project,sheet:Sheet){const data=await loadPlanFonts();return sheetSvg(project,sheet).replace('><rect',`><style>@font-face{font-family:'${planFont}';src:url(data:font/ttf;base64,${data.normal}) format('truetype');font-weight:400}@font-face{font-family:'${planFont}';src:url(data:font/ttf;base64,${data.bold}) format('truetype');font-weight:700}</style><rect`);}
export async function publicationPreflight(project:Project,pages:Sheet[],signal?:AbortSignal){
 await document.fonts.load(`12px "${planFont}"`);await document.fonts.load(`bold 12px "${planFont}"`);await document.fonts.ready;
 const warnings:string[]=[],svgs:string[]=[];
 for(const sheet of pages){if(signal?.aborted)throw Error('Publicación cancelada.');await new Promise(resolve=>setTimeout(resolve,0));sheetWarnings(project,sheet).forEach(w=>warnings.push(sheet.name+': '+w));const source=sheetSvg(project,sheet),holder=document.createElement('div');holder.style.cssText='position:fixed;left:-100000px;top:0;visibility:hidden;pointer-events:none';holder.innerHTML=source;document.body.appendChild(holder);
  try{const root=holder.firstElementChild as unknown as SVGSVGElement,area=printableArea(sheet);const missing=missingGlyphs(root.textContent||'');if(missing.length)warnings.push(sheet.name+': La fuente no cubre '+missing.slice(0,12).map(c=>'U+'+c.codePointAt(0)!.toString(16).toUpperCase()).join(', ')+'. Sustituye esos caracteres para conservar el texto en PDF.');
   for(const child of Array.from(root.children)){if(child.hasAttribute('data-paper-background')||child.hasAttribute('data-viewport'))continue;const leaves=[child,...Array.from(child.querySelectorAll('path,line,rect,circle,polyline,polygon,text'))];for(const node of leaves){if(!['path','line','rect','circle','polyline','polygon','text'].includes(node.localName)||node.closest('defs')||!('getBBox'in node))continue;const el=node as SVGGraphicsElement,b=el.getBBox();if(b.width+b.height===0)continue;const computed=getComputedStyle(el),pad=computed.stroke==='none'||computed.stroke==='transparent'?0:parseFloat(computed.strokeWidth)/2,matrix=root.getCTM()!.inverse().multiply(el.getCTM()!),corners=[[b.x-pad,b.y-pad],[b.x+b.width+pad,b.y-pad],[b.x-pad,b.y+b.height+pad],[b.x+b.width+pad,b.y+b.height+pad]].map(([x,y])=>new DOMPoint(x,y).matrixTransform(matrix));if(corners.some(p=>p.x<area.x-.001||p.y<area.y-.001||p.x>area.x+area.w+.001||p.y>area.y+area.h+.001)){warnings.push(sheet.name+': Hay texto o trazos fuera del área imprimible. Revisa anotaciones, cuadro y cajetín.');break;}}}
  }finally{holder.remove();}svgs.push(source);
 }
 return {warnings:[...new Set(warnings)],svgs};
}
export async function publicationPdf(project:Project,pages:Sheet[],progress?:(page:number,total:number)=>void,signal?:AbortSignal){
 const checked=await publicationPreflight(project,pages,signal);if(checked.warnings.length)throw Error(checked.warnings.join('\n'));const fonts=await loadPlanFonts();const pdf=createLayoutPdf(pages);
 pdf.addFileToVFS('Trazo-Regular.ttf',fonts.normal);pdf.addFont('Trazo-Regular.ttf',planFont,'normal');pdf.addFileToVFS('Trazo-Bold.ttf',fonts.bold);pdf.addFont('Trazo-Bold.ttf',planFont,'bold');pdf.setFont(planFont);pdf.setProperties({title:project.name,creator:'Trazo Studio v0.17',subject:'Publicación de hojas LAYOUT a escala física'});
 for(let i=0;i<pages.length;i++){if(signal?.aborted)throw Error('Publicación cancelada.');const {w,h}=sheetSize(pages[i]);pdf.setPage(i+1);const holder=document.createElement('div');holder.style.cssText='position:fixed;left:-100000px;top:0;visibility:hidden';holder.innerHTML=checked.svgs[i];document.body.appendChild(holder);try{await pdf.svg(holder.firstElementChild!,{x:0,y:0,width:w,height:h,loadExternalStyleSheets:false,loadImages:false});}finally{holder.remove();}progress?.(i+1,pages.length);await new Promise(resolve=>setTimeout(resolve,0));}
 if(signal?.aborted)throw Error('Publicación cancelada.');return pdf.output('blob');
}
