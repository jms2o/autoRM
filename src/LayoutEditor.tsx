import {useRef,useState} from 'react';
import {bounds} from '../shared/geometry';
import {uid,type Project,type Sheet} from '../shared/model';
import {PlanEntities} from './PlanEntities';
import {download,safeName} from './exporters';

export function newSheet(project:Project,levelId:string,paper:'A3'|'A4'='A3'):Sheet{
 const b=bounds(project.entities.filter(e=>e.levelId===levelId),project.blocks);
 const w=paper==='A3'?420:297,h=paper==='A3'?297:210;
 const vw=w-40,vh=h-55,scale=[25,50,75,100,150,200,500,1000].find(s=>(b.maxX-b.minX)*1000/s<=vw*.88&&(b.maxY-b.minY)*1000/s<=vh*.88)||1000;
 return {id:uid(),name:`Layout ${(project.sheets?.length||0)+1}`,paper,viewport:{x:20,y:20,w:vw,h:vh,scale,centerX:(b.minX+b.maxX)/2,centerY:(b.minY+b.maxY)/2,levelId},marks:[]};
}
type Mark=Sheet['marks'][number];
export function LayoutEditor({project,sheet,update,remove}:{project:Project;sheet:Sheet;update:(sheet:Sheet)=>void;remove:()=>void}){
 const svg=useRef<SVGSVGElement>(null),[mode,setMode]=useState<'select'|'line'|'rect'|'text'>('select'),[pending,setPending]=useState<{x:number;y:number}|null>(null),[label,setLabel]=useState('Nota de plano'),[drag,setDrag]=useState<{kind:'move'|'resize'|'pan';x:number;y:number;sheet:Sheet}|null>(null);
 const w=sheet.paper==='A3'?420:297,h=sheet.paper==='A3'?297:210,v=sheet.viewport;
 const worldW=v.w*v.scale/1000,worldH=v.h*v.scale/1000;
 function point(e:React.PointerEvent){const r=svg.current!.getBoundingClientRect();return {x:(e.clientX-r.left)*w/r.width,y:(e.clientY-r.top)*h/r.height};}
 function changeViewport(patch:Partial<Sheet['viewport']>){update({...sheet,viewport:{...v,...patch}});}
 function paperDown(e:React.PointerEvent){if(e.button!==0||mode==='select')return;const p=point(e);if(p.x<0||p.x>w||p.y<0||p.y>h)return;
  if(mode==='text'){update({...sheet,marks:[...sheet.marks,{id:uid(),type:'text',x:p.x,y:p.y,text:label.trim()||'Nota',size:4}]});return;}
  if(!pending){setPending(p);return;}
  if(Math.hypot(p.x-pending.x,p.y-pending.y)<1){setPending(null);return;}
  const mark:Mark={id:uid(),type:mode,x:pending.x,y:pending.y,x2:p.x,y2:p.y};update({...sheet,marks:[...sheet.marks,mark]});setPending(null);
 }
 function startDrag(kind:'move'|'resize'|'pan',e:React.PointerEvent){if(mode!=='select'||e.button!==0)return;e.stopPropagation();e.preventDefault();const p=point(e);setDrag({kind,x:p.x,y:p.y,sheet});svg.current?.setPointerCapture(e.pointerId);}
 function move(e:React.PointerEvent){if(!drag)return;const p=point(e),dx=p.x-drag.x,dy=p.y-drag.y,origin=drag.sheet.viewport;
  if(drag.kind==='move')update({...drag.sheet,viewport:{...origin,x:Math.max(0,Math.min(w-origin.w,origin.x+dx)),y:Math.max(0,Math.min(h-origin.h,origin.y+dy))}});
  if(drag.kind==='resize')update({...drag.sheet,viewport:{...origin,w:Math.max(30,Math.min(w-origin.x,origin.w+dx)),h:Math.max(30,Math.min(h-origin.y,origin.h+dy))}});
  if(drag.kind==='pan')update({...drag.sheet,viewport:{...origin,centerX:origin.centerX-dx*origin.scale/1000,centerY:origin.centerY+dy*origin.scale/1000}});
 }
 function exportSvg(print=false){if(!svg.current)return;const clean=svg.current.cloneNode(true) as SVGSVGElement;clean.querySelectorAll('[data-layout-ui]').forEach(el=>el.remove());clean.removeAttribute('tabindex');clean.removeAttribute('style');const content=new XMLSerializer().serializeToString(clean);if(!print){download(`${safeName(project.name)}-${safeName(sheet.name)}.svg`,content,'image/svg+xml');return;}
  const popup=window.open('','_blank');if(!popup)return;popup.document.open();popup.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${sheet.name.replace(/[<>&"']/g,'')}</title><style>@page{size:${sheet.paper} landscape;margin:0}body{margin:0}svg{display:block;width:${w}mm;height:${h}mm}</style></head><body>${content}</body></html>`);popup.document.close();popup.onload=()=>popup.print();
 }
 return <div className="layout-editor"><div className="layout-toolbar"><label>Nombre <input key={sheet.id} aria-label="Nombre de hoja" defaultValue={sheet.name} maxLength={80} onBlur={e=>{const name=e.target.value.trim();if(name&&name!==sheet.name)update({...sheet,name});}}/></label><label>Papel <select value={sheet.paper} onChange={e=>{const next=e.target.value as Sheet['paper'];const nw=next==='A3'?420:297,nh=next==='A3'?297:210;update({...sheet,paper:next,viewport:{...v,x:20,y:20,w:nw-40,h:nh-55}});}}><option>A3</option><option>A4</option></select></label><label>Escala <select value={v.scale} onChange={e=>changeViewport({scale:Number(e.target.value)})}>{[25,50,75,100,150,200,500,1000].map(s=><option key={s} value={s}>1:{s}</option>)}</select></label><label>Planta <select value={v.levelId} onChange={e=>changeViewport({levelId:e.target.value})}>{project.levels.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label><button onClick={()=>{const b=bounds(project.entities.filter(e=>e.levelId===v.levelId),project.blocks);changeViewport({centerX:(b.minX+b.maxX)/2,centerY:(b.minY+b.maxY)/2});}}>Centrar plano</button><button onClick={()=>exportSvg()}>SVG de hoja</button><button onClick={()=>exportSvg(true)}>Imprimir / PDF</button><button title="Eliminar esta hoja; Ctrl+Z permite recuperarla" onClick={remove}>Eliminar hoja</button></div>
 <div className="layout-tools"><span>Papel:</span>{(['select','line','rect','text'] as const).map(t=><button key={t} className={mode===t?'active':''} onClick={()=>{setMode(t);setPending(null);}}>{({select:'Seleccionar',line:'Línea',rect:'Rectángulo',text:'Texto'})[t]}</button>)}{mode==='text'&&<input aria-label="Texto para la hoja" value={label} maxLength={500} onChange={e=>setLabel(e.target.value)}/>}<span className="layout-hint">{pending?'Marca el segundo punto · Esc cancela':mode==='select'?'Arrastra el marco para mover, la esquina para dimensionar y el interior para recorrer el modelo.':'Haz clic en el papel para dibujar.'}</span></div>
 <div className="paper-desk"><svg ref={svg} viewBox={`0 0 ${w} ${h}`} xmlns="http://www.w3.org/2000/svg" aria-label={`Hoja ${sheet.name}`} onPointerDown={paperDown} onPointerMove={move} onPointerUp={()=>setDrag(null)} onPointerCancel={()=>setDrag(null)} onKeyDown={e=>{if(e.key==='Escape'){setPending(null);setDrag(null);}}} tabIndex={0} style={{aspectRatio:`${w} / ${h}`}}><rect width={w} height={h} fill="white"/><rect x="10" y="10" width={w-20} height={h-20} fill="none" stroke="#bbb" strokeWidth=".25" strokeDasharray="2 1" pointerEvents="none"/>
 <svg x={v.x} y={v.y} width={v.w} height={v.h} viewBox={`${v.centerX-worldW/2} ${-v.centerY-worldH/2} ${worldW} ${worldH}`} overflow="hidden" pointerEvents={mode==='select'?'all':'none'} onPointerDown={e=>startDrag('pan',e)}><rect x={v.centerX-worldW/2} y={-v.centerY-worldH/2} width={worldW} height={worldH} fill="white"/><g transform="scale(1 -1)"><PlanEntities project={project} levelId={v.levelId} print/></g></svg>
 <rect data-layout-ui="true" x={v.x} y={v.y} width={v.w} height={v.h} stroke="#2875ab" strokeWidth=".5" fill="none" pointerEvents="none"/><rect data-layout-ui="true" x={v.x} y={v.y} width={v.w} height="3" fill="transparent" stroke="none" onPointerDown={e=>startDrag('move',e)} style={{cursor:'move'}}/><rect data-layout-ui="true" x={v.x+v.w-4} y={v.y+v.h-4} width="8" height="8" fill="#2377ae" onPointerDown={e=>startDrag('resize',e)} style={{cursor:'nwse-resize'}}/>
 {sheet.marks.map(m=><g key={m.id} stroke="#182634" strokeWidth=".28" fill="none" onContextMenu={e=>{e.preventDefault();update({...sheet,marks:sheet.marks.filter(item=>item.id!==m.id)});}}>{m.type==='line'?<line x1={m.x} y1={m.y} x2={m.x2} y2={m.y2}/>:m.type==='rect'?<rect x={Math.min(m.x,m.x2)} y={Math.min(m.y,m.y2)} width={Math.abs(m.x2-m.x)} height={Math.abs(m.y2-m.y)}/>:<text x={m.x} y={m.y} fill="#182634" stroke="none" fontSize={m.size} fontFamily="Arial, sans-serif">{m.text}</text>}</g>)}
 {pending&&<circle data-layout-ui="true" cx={pending.x} cy={pending.y} r="1.2" fill="#efb965"/>}<text x={w-13} y={h-13} textAnchor="end" fill="#182634" fontSize="3" fontFamily="Arial, sans-serif">{project.name} · {sheet.name} · 1:{v.scale}</text></svg></div><div className="layout-footer">El modelo se dibuja a tamaño real en MODEL. La ventana del LAYOUT muestra una planta a escala; las líneas y notas de papel solo aparecen en esta hoja. Clic derecho en una anotación para borrarla.</div></div>;
}
