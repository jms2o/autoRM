import type {Project,Sheet} from '../shared/model';

export {openingRows} from '../shared/openingSchedule';
import {schedulePage} from '../shared/openingSchedule';
export function PaperTitleBlock({sheet,project,w,h}:{sheet:Sheet;project:Project;w:number;h:number}){
 const data=sheet.titleBlock;if(!data?.enabled)return null;const x=w-165,y=h-43,projectName=data.projectName||project.name;
 return <g fontFamily="Arial, sans-serif" fill="#203348" stroke="#203348" strokeWidth=".35" pointerEvents="none"><rect x={x} y={y} width="155" height="33" fill="white"/><line x1={x} y1={y+19} x2={x+155} y2={y+19}/><line x1={x+105} y1={y+19} x2={x+105} y2={y+33}/><line x1={x+128} y1={y+19} x2={x+128} y2={y+33}/><text x={x+3} y={y+5} stroke="none" fontSize="2.8">PROYECTO</text><text x={x+3} y={y+12} stroke="none" fontSize="5">{projectName.slice(0,50)}</text><text x={x+3} y={y+17} stroke="none" fontSize="2.8">{sheet.name} · {data.client}</text><text x={x+3} y={y+23} stroke="none" fontSize="2.6">RESPONSABLE</text><text x={x+3} y={y+29} stroke="none" fontSize="3.5">{data.author||'—'}</text><text x={x+108} y={y+23} stroke="none" fontSize="2.6">REV.</text><text x={x+108} y={y+29} stroke="none" fontSize="3.5">{data.revision||'—'}</text><text x={x+130} y={y+23} stroke="none" fontSize="2.6">FECHA</text><text x={x+130} y={y+29} stroke="none" fontSize="3.2">{data.date||'—'}</text></g>;
}
export function PaperOpeningSchedule({sheet,project,w,h}:{sheet:Sheet;project:Project;w:number;h:number}){
 const config=sheet.openingSchedule;if(!config?.enabled)return null;const data=schedulePage(project,sheet),x=Math.max(0,Math.min(w-data.width,config.x)),y=Math.max(0,Math.min(h-data.height,config.y)),columns=[0,30,82,123,177];let offset=14;
 return <g data-opening-schedule="true" fontFamily="Arial, sans-serif" fill="#203348" stroke="#203348" strokeWidth=".25" pointerEvents="none">
  <rect x={x} y={y} width={data.width} height={data.height} fill="white"/><text x={x+2} y={y+4} stroke="none" fontSize="3.2" fontWeight="bold">PUERTAS Y VENTANAS · {data.levelName} · {data.page+1}/{data.pages}</text>
  <text x={x+2} y={y+7.5} stroke="none" fontSize="2.5">{data.rowCount} tipos · Dimensiones de vano · Modelo actual</text><line x1={x} y1={y+9} x2={x+data.width} y2={y+9}/>
  {['ID / MARCA','TIPO / ESTILO','ANCHO × ALTO','MATERIAL','CANT.'].map((label,i)=><text key={label} x={x+columns[i]+1.5} y={y+12.5} stroke="none" fontSize="2.6">{label}</text>)}
  {data.items.map(({row,cells,height})=>{const top=offset;offset+=height;return <g key={JSON.stringify(row)} data-schedule-row={row.identifier}><line x1={x} y1={y+top} x2={x+data.width} y2={y+top}/>{cells.map((lines,i)=><g key={i}>{lines.map((text,j)=><text key={j} x={x+columns[i]+1.5} y={y+top+4+j*3.2} stroke="none" fontSize="2.5">{text}</text>)}</g>)}</g>;})}
 </g>;
}
