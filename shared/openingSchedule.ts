import type {Project,Sheet} from './model';
import {openingStyle,openingIdentifier} from './openingStyles';
export function openingRows(project:Project,levelId:string){
 const rows=new Map<string,{type:'door'|'window';identifier:string;styleId?:string;style:string;operation:string;width:number;height:number;sill:number;material:string;count:number}>();
 for(const o of project.entities){if((o.type!=='door'&&o.type!=='window')||o.levelId!==levelId)continue;const s=openingStyle(project,o),identifier=openingIdentifier(project,o),key=JSON.stringify([identifier,o.type,o.styleId,o.width,o.height,o.sill]);const row=rows.get(key);if(row)row.count++;else rows.set(key,{type:o.type,identifier,styleId:s?.id,style:s?.name||'Genérica (anterior)',operation:s?({hinged:'Abatible',sliding:'Corredera',fixed:'Fija'})[s.operation]:'Símbolo genérico',width:o.width,height:o.height,sill:o.sill,material:s?`Marco: ${s.frame.material.name} / Panel: ${s.panels.material.name}`:'Sin especificar',count:1});}
 return [...rows.values()].sort((a,b)=>a.type.localeCompare(b.type)||a.identifier.localeCompare(b.identifier)||a.width-b.width||a.height-b.height);
}
function wrap(text:string,limit:number){const out:string[]=[];let remaining=text;while(remaining.length>limit){let n=remaining.lastIndexOf(' ',limit);if(n<limit/2)n=limit;out.push(remaining.slice(0,n));remaining=remaining.slice(n).trimStart();}if(remaining)out.push(remaining);return out;}
export function schedulePage(project:Project,sheet:Sheet){
 const levelId=sheet.openingSchedule?.levelId||sheet.viewport.levelId,rows=openingRows(project,levelId),pages:{cells:string[][];height:number;row:typeof rows[number]}[][]=[[]];let height=14;
 for(const row of rows){const cells=[wrap(row.identifier,17),wrap(`${row.type==='door'?'Puerta':'Ventana'} · ${row.style} · ${row.operation}`,25),[`${row.width.toFixed(3)} × ${row.height.toFixed(3)} m`,`Antepecho ${row.sill.toFixed(3)} m`],wrap(row.material,27),[String(row.count)]];const rowHeight=Math.max(...cells.map(c=>c.length))*3.2+3;if(height+rowHeight>175&&pages[pages.length-1].length){pages.push([]);height=14;}pages[pages.length-1].push({cells,height:rowHeight,row});height+=rowHeight;}
 const page=Math.min(sheet.openingSchedule?.page||0,pages.length-1),items=pages[page];return {levelId,levelName:project.levels.find(l=>l.id===levelId)?.name||'',page,pages:pages.length,items,height:14+items.reduce((n,r)=>n+r.height,0),rowCount:rows.length,width:190};
}
