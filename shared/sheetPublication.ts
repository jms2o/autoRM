import type {Project,Sheet} from './model';
import {sheetSize,printableArea,titleBox,textWidth,fontAscent,fontDescent,formatLabel,plotRule} from './documentation';
import {resolvePaperDimension} from './paperDimensions';
import {schedulePage} from './openingSchedule';
export type PaperBounds={x:number;y:number;w:number;h:number};
export function markBounds(project:Project,sheet:Sheet,mark:Sheet['marks'][number]):PaperBounds{
 if(mark.type==='text'){const s=project.textStyles?.find(s=>s.id===(mark.annotationStyleId||sheet.textStyleId)),size=s?.heightMm??mark.size;return {x:mark.x,y:mark.y-size*fontAscent,w:textWidth(formatLabel(s?.format||'{value}',mark.text),size),h:size*(fontAscent+fontDescent)};}
 const m=mark.type==='dimension'?resolvePaperDimension(mark,sheet,project):mark;
 let points=[{x:m.x,y:m.y},{x:m.x2,y:m.y2}];
 if(m.type==='dimension'){const dx=m.x2-m.x,dy=m.y2-m.y,len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len,s=project.dimensionStyles?.find(s=>s.id===(m.annotationStyleId||sheet.dimensionStyleId)),ext=s?.extensionMm??2,gap=s?.gapMm??2,size=s?.heightMm??3,arrow=s?.arrowMm??1;
  points.push(...points.map(p=>({x:p.x+nx*(m.offset+ext*(m.offset<0?-1:1)),y:p.y+ny*(m.offset+ext*(m.offset<0?-1:1))})));
  const shift=(m.offset<0?-1:1)*(gap+size*.7),x=(m.x+m.x2)/2+nx*(m.offset+shift),y=(m.y+m.y2)/2+ny*(m.offset+shift)+size*.35,width=textWidth(m.label,size);
  points.push({x:x-width/2,y:y-size*fontAscent},{x:x+width/2,y:y+size*fontDescent});
  const pad=arrow;points.push({x:m.x+nx*m.offset-pad,y:m.y+ny*m.offset-pad},{x:m.x2+nx*m.offset+pad,y:m.y2+ny*m.offset+pad});
 }
 const pad=(plotRule(project.plotStyles?.find(s=>s.id===sheet.plotStyleId),'','annotation')?.widthMm??.28)/2,x=Math.min(...points.map(p=>p.x))-pad,y=Math.min(...points.map(p=>p.y))-pad;return {x,y,w:Math.max(...points.map(p=>p.x))-x+pad,h:Math.max(...points.map(p=>p.y))-y+pad};
}
export function sheetWarnings(project:Project,sheet:Sheet){
 const area=printableArea(sheet),{w,h}=sheetSize(sheet),warnings:string[]=[],test=(b:PaperBounds,label:string)=>{if(b.x<area.x-.001||b.y<area.y-.001||b.x+b.w>area.x+area.w+.001||b.y+b.h>area.y+area.h+.001)warnings.push(`${label}: excede el área imprimible de ${w} × ${h} mm. Ajusta posición, tamaño o márgenes; no se reducirá la escala.`);};
 [sheet.viewport,...(sheet.extraViewports||[])].forEach((v,i)=>test(v,'Ventana '+(i+1)));
 sheet.marks.forEach((m,i)=>test(markBounds(project,sheet,m),'Anotación '+(i+1)));
 if(sheet.titleBlock?.enabled){const b=titleBox(sheet),pad=(plotRule(project.plotStyles?.find(s=>s.id===sheet.plotStyleId),'','title')?.widthMm??.35)/2;test({x:b.x-pad,y:b.y-pad,w:b.w+pad*2,h:b.h+pad*2},'Cajetín');}
 if(sheet.openingSchedule?.enabled){const d=schedulePage(project,sheet),legacy=!sheet.orientation&&!sheet.margins;test({x:legacy?Math.max(0,Math.min(w-d.width,sheet.openingSchedule.x)):sheet.openingSchedule.x,y:legacy?Math.max(0,Math.min(h-d.height,sheet.openingSchedule.y)):sheet.openingSchedule.y,w:d.width,h:d.height},'Tabla de aberturas');}
 return warnings;
}
export function publicationSheets(project:Project,ids:string[],allTablePages:boolean){
 if(!ids.length||new Set(ids).size!==ids.length||ids.some(id=>!project.sheets?.some(s=>s.id===id)))throw Error('Selecciona hojas existentes sin repetirlas.');
 const pages:Sheet[]=[];for(const id of ids){const sheet=project.sheets!.find(s=>s.id===id)!;const count=allTablePages&&sheet.openingSchedule?.enabled?schedulePage(project,sheet).pages:1;for(let i=0;i<count;i++)pages.push(count===1?sheet:{...sheet,name:`${sheet.name} · tabla ${i+1}/${count}`,openingSchedule:{...sheet.openingSchedule!,page:i}});}
 if(pages.length>100)throw Error('Máximo 100 páginas por publicación. Reduce la selección o divide las tablas.');return pages;
}
