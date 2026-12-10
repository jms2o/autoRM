import {MaterialPath} from './WallMaterialDrawing';
import {useId,useMemo} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type {Project,DerivedView,Point} from '../shared/model';
import {deriveView,viewBasis} from '../shared/derivedViews';
const path=(loops:Point[][])=>loops.map(r=>'M '+r.map(p=>`${p.x} ${-p.y}`).join(' L ')+' Z').join(' ');
export function DerivedViewDrawing({project,view,scale=view.scale,resolved}:{project:Project;view:DerivedView;scale?:number;resolved?:ReturnType<typeof deriveView>}){
 const result=useMemo(()=>resolved||deriveView(project,view),[resolved,project.entities,project.components,project.layers,project.levels,project.wallStyles,project.openingStyles,project.joinWalls,view]);
 const patternId=useId().replace(/[^a-zA-Z0-9_-]/g,'');
 const {bounds:b,shapes,levels}=result,size=scale*.003,stroke=scale*.00025;
 const warningFont=Math.min(size*.65,(b.maxX-b.minX)/10),warningChars=Math.max(8,Math.floor((b.maxX-b.minX)/(warningFont*.65))),warningLines=result.warning?.match(new RegExp('.{1,'+warningChars+'}','g'))||[];
 return <g data-derived-view={view.id} fontFamily="Arial, sans-serif">
  {shapes.map(s=><path key={s.id} data-projected={s.id} data-plot-kind={s.kind} d={path(s.projected)} fillRule="evenodd" fill={s.color||'#9aabb9'} fillOpacity=".14" stroke="none"/>) }
  {shapes.filter(s=>s.cut.length).map((s,i)=>s.color?<g key={s.id} data-cut={s.id} data-plot-kind={s.kind} data-material={s.material}><MaterialPath d={path(s.cut)} color={s.color} pattern={s.pattern||'solid'} id={patternId+'material'+i} spacing={scale*.0015} strokeWidth={stroke*2}/></g>:<path key={s.id} data-cut={s.id} data-plot-kind={s.kind} d={path(s.cut)} fillRule="evenodd" fill={s.kind==='opening'?'none':'#536777'} fillOpacity="1" stroke={s.kind==='opening'?'#287787':'#182d3e'} strokeWidth={stroke*2}/>) }
  {view.hiddenLines==='dashed'&&shapes.map(s=><path key={s.id} data-hidden={s.id} data-plot-kind={s.kind} d={s.hiddenEdges.map(([a,b])=>`M ${a.x} ${-a.y} L ${b.x} ${-b.y}`).join(' ')} fill="none" stroke="#8a949d" strokeWidth={stroke*.75} strokeDasharray={`${scale*.0018} ${scale*.0012}`}/>) }
  {shapes.map(s=><path key={s.id} data-visible={s.id} data-plot-kind={s.kind} d={s.visibleEdges.map(([a,b])=>`M ${a.x} ${-a.y} L ${b.x} ${-b.y}`).join(' ')} fill="none" stroke="#344a5b" strokeWidth={stroke}/>) }
  {view.showLevels&&levels.map(l=><g key={l.id} data-level={l.id}><line x1={b.minX} y1={-l.elevation} x2={b.maxX} y2={-l.elevation} stroke="#658499" strokeWidth={stroke*.6} strokeDasharray={`${size} ${size*.5}`}/><path d={`M ${b.minX} ${-l.elevation} l ${size*.5} ${-size*.4} h ${-size} Z`} fill="#34556b"/><text x={b.minX+size*.7} y={-l.elevation-size*.3} fill="#34556b" fontSize={size*.8}>{l.name} {l.elevation>=0?'+':''}{l.elevation.toFixed(2)} m</text></g>)}
  {view.showLabels&&shapes.filter(s=>s.name).slice(0,100).map(s=>{const ps=(s.cut.length?s.cut:s.projected).flat();if(!ps.length)return null;let min=Infinity,max=-Infinity,top=-Infinity;for(const p of ps){min=Math.min(min,p.x);max=Math.max(max,p.x);top=Math.max(top,p.y);}return <text key={s.id} data-view-label={s.id} x={(min+max)/2} y={-top-size*.2} fontSize={size*.7} textAnchor="middle" fill="#34556b" stroke="white" strokeWidth={size*.08} paintOrder="stroke">{s.name}</text>;})}
  {result.warning&&<text data-visibility-warning="true" x={b.minX} y={-b.maxZ+size*2.8} fontSize={warningFont} fill="#a33b25">{warningLines.map((line,i)=><tspan key={i} x={b.minX} dy={i?warningFont*1.35:0}>{line}</tspan>)}</text>}
  <text x={b.minX} y={-b.maxZ+size*.8} fontSize={size} fill="#20394d">{view.name} · {view.kind==='section'?'CORTE':'FACHADA'} · 1:{scale}</text>
  <text x={b.minX} y={-b.maxZ+size*1.7} fontSize={size*.65} fill="#466176">Trazo fuerte: cortado · Continuo: visible · {view.hiddenLines==='dashed'?'Discontinuo: oculto':'Ocultas suprimidas'} · Vidrio opaco</text>
 </g>;
}
export function svgDerivedView(project:Project,view:DerivedView,scale=view.scale){const result=deriveView(project,view),b=result.bounds,w=b.maxX-b.minX,h=b.maxZ-b.minZ;return renderToStaticMarkup(<svg xmlns="http://www.w3.org/2000/svg" viewBox={`${b.minX} ${-b.maxZ} ${w} ${h}`} width={`${w*1000/scale}mm`} height={`${h*1000/scale}mm`}><rect x={b.minX} y={-b.maxZ} width={w} height={h} fill="white"/><DerivedViewDrawing project={project} view={view} scale={scale} resolved={result}/></svg>);}
export function SectionMarkers({project,onEndpoint}:{project:Project;onEndpoint?:(id:string,key:'a'|'b',event:React.PointerEvent)=>void}){
 return <g>{(project.views||[]).filter(v=>v.showMarker).map(v=>{const b=viewBasis(v),size=.22;return <g key={v.id} data-view-marker={v.id} stroke="#bc8144" strokeWidth=".025" fill="none" pointerEvents={onEndpoint?'all':'none'}>
  <line x1={v.a.x} y1={v.a.y} x2={v.b.x} y2={v.b.y} strokeDasharray=".22 .12"/>
  {[v.a,v.b].map((p,i)=><g key={i}><line x1={p.x} y1={p.y} x2={p.x+b.nx*.6} y2={p.y+b.ny*.6}/><path d={`M ${p.x+b.nx*.6} ${p.y+b.ny*.6} l ${-b.nx*size+b.ux*size*.5} ${-b.ny*size+b.uy*size*.5} M ${p.x+b.nx*.6} ${p.y+b.ny*.6} l ${-b.nx*size-b.ux*size*.5} ${-b.ny*size-b.uy*size*.5}`}/>{onEndpoint&&<rect data-view-grip={`${v.id}:${i===0?'a':'b'}`} x={p.x-.09} y={p.y-.09} width=".18" height=".18" fill="#67d6ff" stroke="#19384e" onPointerDown={e=>onEndpoint(v.id,i===0?'a':'b',e)}/>}</g>)}
  <text transform={`translate(${v.a.x} ${v.a.y-.35}) scale(1 -1)`} fill="#bc8144" stroke="none" fontSize=".22">{v.name}</text>
 </g>;})}</g>;
}
