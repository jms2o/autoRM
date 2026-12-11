import {renderToStaticMarkup} from 'react-dom/server';
import {DOMParser,XMLSerializer} from '@xmldom/xmldom';
import type {Project,Sheet} from '../shared/model';
import {sheetSize,printableArea,plotRule,dashPattern,planFont} from '../shared/documentation';
import {PlanEntities} from './PlanEntities';
import {DerivedViewDrawing} from './DerivedViewDrawing';
import {PaperMark} from './PaperMark';
import {PaperTitleBlock,PaperOpeningSchedule} from './PaperDocumentation';
const category=(kind:string)=>kind==='wall'?'wall':kind==='door'||kind==='window'||kind==='opening'?'opening':['slab','polygonSlab','room','polygonRoom'].includes(kind)?'slab':kind==='furniture'?'furniture':['column','beam','foundation','stair','ramp','roof'].includes(kind)?'structure':['text','dimension'].includes(kind)?'annotation':'drawing';
/** Apply physical plot attributes to generated vector geometry, never to imported markup. */
export function plotSvg(raw:string,project:Project,sheet:Sheet){
 const doc=new DOMParser().parseFromString(raw,'image/svg+xml'),style=project.plotStyles?.find(s=>s.id===sheet.plotStyleId),objects=new Map([...project.entities,...(project.components||[])].map(e=>[e.id,e])),orderedIds=[...objects.keys()].sort((a,b)=>b.length-a.length);
 function visit(el:any,ctx:{layer:string;category:string;role:string;unit:number;stroke:string;fill:string}){
  if(el.nodeType!==1)return;
  const next={...ctx},sourceId=el.getAttribute('data-entity')||el.getAttribute('data-component')||el.getAttribute('data-cut')||el.getAttribute('data-visible')||el.getAttribute('data-hidden')||el.getAttribute('data-projected'),object=sourceId?(objects.get(sourceId)||objects.get(orderedIds.find(id=>sourceId.startsWith(id+'-'))||'')):undefined;
  if(object){next.category=category('type'in object?object.type:object.kind);next.layer='layerId'in object?object.layerId:'';}
  if(el.hasAttribute('data-layer-id'))next.layer=el.getAttribute('data-layer-id');
  if(el.hasAttribute('data-entity-kind'))next.category=category(el.getAttribute('data-entity-kind'));
  if(el.hasAttribute('data-plot-kind'))next.category=category(el.getAttribute('data-plot-kind'));
  if(el.hasAttribute('data-wall-material')){next.category='wall';next.layer='';}
  if(el.hasAttribute('data-viewport-scale'))next.unit=Number(el.getAttribute('data-viewport-scale'))/1000;
  if(el.hasAttribute('data-plot-category'))next.category=el.getAttribute('data-plot-category');
  for(const role of ['cut','visible','hidden'])if(el.hasAttribute('data-'+role))next.role=role;
  const stroke=el.getAttribute('stroke'),fill=el.getAttribute('fill');if(stroke)next.stroke=stroke;if(fill)next.fill=fill;
  const tag=el.localName,rule=plotRule(style,next.layer,next.category,next.role),isText=tag==='text'||tag==='tspan';
  if(isText)el.setAttribute('font-family',planFont);
  if(['line','path','rect','circle','ellipse','polygon','polyline','text','tspan'].includes(tag)&&!el.hasAttribute('data-paper-background')){
   if(rule&&next.stroke!=='none'&&next.stroke!=='transparent'&&!(isText&&['white','#fff','#ffffff'].includes(next.stroke))){el.setAttribute('stroke',style?.monochrome?'#000000':rule.color);el.setAttribute('stroke-width',String(rule.widthMm*next.unit));el.setAttribute('data-physical-width-mm',String(rule.widthMm));const dash=dashPattern(rule.pattern);el.setAttribute('stroke-dasharray',dash.length?dash.map(n=>n*next.unit).join(' '):'none');}
   if(isText)el.setAttribute('fill',style?.monochrome?'#000000':rule?.color||next.fill);
   else if(style?.monochrome&&next.fill!=='none'&&next.fill!=='transparent'&&!next.fill.startsWith('url(')&&!['white','#fff','#ffffff'].includes(next.fill))el.setAttribute('fill','#dddddd');
   if(style?.monochrome&&next.stroke!=='none'&&next.stroke!=='transparent'&&!['white','#fff','#ffffff'].includes(next.stroke))el.setAttribute('stroke','#000000');
  }
  for(let child=el.firstChild;child;child=child.nextSibling)visit(child,next);
 }
 visit(doc.documentElement,{layer:'',category:'annotation',role:'',unit:1,stroke:'none',fill:'#000000'});
 return new XMLSerializer().serializeToString(doc);
}
export function sheetSvg(project:Project,sheet:Sheet){
 const {w,h}=sheetSize(sheet),prepared={...project,blocks:project.blocks.map(b=>({...b,entities:b.entities.map(e=>e.type==='text'?{...e,annotationStyleId:e.annotationStyleId||sheet.textStyleId}:e)})),entities:project.entities.map(e=>e.type==='text'||e.type==='dimension'?{...e,annotationStyleId:e.annotationStyleId||(e.type==='text'?sheet.textStyleId:sheet.dimensionStyleId)}:e)},viewports=[sheet.viewport,...(sheet.extraViewports||[])];
 const raw=renderToStaticMarkup(<svg xmlns="http://www.w3.org/2000/svg" width={`${w}mm`} height={`${h}mm`} viewBox={`0 0 ${w} ${h}`}><rect data-paper-background="true" width={w} height={h} fill="white"/>{viewports.map((v,i)=>{const ww=v.w*v.scale/1000,wh=v.h*v.scale/1000,view=project.views?.find(s=>s.id===v.viewId);return <g key={i} data-viewport={i} data-viewport-scale={v.scale}><svg x={v.x} y={v.y} width={v.w} height={v.h} viewBox={`${v.centerX-ww/2} ${-v.centerY-wh/2} ${ww} ${wh}`} overflow="hidden"><rect x={v.centerX-ww/2} y={-v.centerY-wh/2} width={ww} height={wh} fill="white"/>{view?<DerivedViewDrawing project={prepared} view={view} scale={v.scale}/>:<g transform="scale(1 -1)"><PlanEntities project={prepared} levelId={v.levelId} print paperScale={v.scale}/></g>}</svg></g>;})}<g stroke="#182634" strokeWidth=".28" fill="none" data-plot-category="annotation">{sheet.marks.map(m=><g key={m.id} data-paper-mark={m.id}><PaperMark mark={m} sheet={sheet} project={project}/></g>)}</g><g data-plot-category="table"><PaperOpeningSchedule sheet={sheet} project={project} w={w} h={h}/></g><g data-plot-category="title"><PaperTitleBlock sheet={sheet} project={project} w={w} h={h}/></g>{!sheet.titleBlock?.enabled&&<text x={w-(sheet.margins?.right??10)-3} y={h-(sheet.margins?.bottom??10)-3} textAnchor="end" fontSize="3" fill="#182634">{project.name} · {sheet.name} · 1:{sheet.viewport.scale}</text>}</svg>,{identifierPrefix:sheet.id.replace(/[^a-zA-Z0-9]/g,'')});
 return plotSvg(raw,project,sheet);
}
export function sheetInnerSvg(project:Project,sheet:Sheet){const svg=sheetSvg(project,sheet);return svg.slice(svg.indexOf('>')+1,svg.lastIndexOf('</svg>'));}
export function printableGuide(sheet:Sheet){return printableArea(sheet);}
