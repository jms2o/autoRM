import type {Project,Sheet} from './model';
import type {DimensionStyle,TextStyle,PlotStyle} from './documentationSchema';
import metrics from './planFont.json';
export const planFont='Trazo Noto Sans';
export function textWidth(text:string,size:number){return [...text].reduce((n,c)=>n+((metrics.widths as Record<string,number>)[c.codePointAt(0)!]??.7),0)*size;}
export function missingGlyphs(text:string){return [...new Set([...text].filter(c=>!['\n','\r','\t'].includes(c)&&!(String(c.codePointAt(0)!) in metrics.widths)))];}
export const fontAscent=metrics.ascent,fontDescent=metrics.descent;
export function sheetSize(sheet:Pick<Sheet,'paper'|'orientation'>){const short=sheet.paper==='A3'?297:210,long=sheet.paper==='A3'?420:297;return sheet.orientation==='portrait'?{w:short,h:long}:{w:long,h:short};}
export function printableArea(sheet:Sheet){const {w,h}=sheetSize(sheet),m=sheet.margins??{top:10,right:10,bottom:10,left:10};return {x:m.left,y:m.top,w:w-m.left-m.right,h:h-m.top-m.bottom};}
export function titleBox(sheet:Sheet){const {w,h}=sheetSize(sheet),m=sheet.margins??{top:10,right:10,bottom:10,left:10},template=sheet.titleBlock?.template??'classic',width=template==='compact'?130:template==='technical'?190:155,height=template==='compact'?26:template==='technical'?42:33;const inset=sheet.orientation||sheet.margins?2.5:0;return {x:w-m.right-width-inset,y:h-m.bottom-height-inset,w:width,h:height};}
export const formatLabel=(format:string,value:string,unit='')=>format.replaceAll('{value}',value).replaceAll('{unit}',unit);
export function dimensionLabel(lengthMetres:number,style:DimensionStyle){return formatLabel(style.format,(lengthMetres*(style.unit==='mm'?1000:style.unit==='cm'?100:1)).toFixed(style.precision),style.unit);}
export function annotationStyle(p:Project,kind:'text'|'dimension',id?:string,sheet?:Sheet):TextStyle|DimensionStyle|undefined{return kind==='text'?p.textStyles?.find(s=>s.id===(id||sheet?.textStyleId)):p.dimensionStyles?.find(s=>s.id===(id||sheet?.dimensionStyleId));}
export const newTextStyle=(id:string,name='Texto de plano'):TextStyle=>({id,name,heightMm:3,color:'#182634',format:'{value}'});
export const newDimensionStyle=(id:string,name='Cota de plano'):DimensionStyle=>({id,name,heightMm:3,unit:'m',precision:2,arrow:'closed',arrowMm:2,extensionMm:2,gapMm:2,color:'#182634',format:'{value} {unit}'});
export const newPlotStyle=(id:string,name='Trazado de plano'):PlotStyle=>({id,name,monochrome:false,rules:[{target:'default',key:'',widthMm:.25,color:'#203348',pattern:'continuous'},{target:'category',key:'cut',widthMm:.5,color:'#182634',pattern:'continuous'},{target:'category',key:'hidden',widthMm:.18,color:'#666666',pattern:'dashed'}]});
export const dashPattern=(pattern:string)=>pattern==='dashed'?[3,1.5]:pattern==='dotted'?[.25,1]:pattern==='dashdot'?[4,1,.25,1]:[];
export function plotRule(style:PlotStyle|undefined,layer:string,category:string,role=''){return style?.rules.find(r=>r.target==='layer'&&r.key===layer)||style?.rules.find(r=>r.target==='category'&&r.key===role)||style?.rules.find(r=>r.target==='category'&&r.key===category)||style?.rules.find(r=>r.target==='default');}
export function moveSheet(sheets:Sheet[],id:string,offset:number){const index=sheets.findIndex(s=>s.id===id),next=index+offset;if(index<0||next<0||next>=sheets.length)return sheets;const out=[...sheets];[out[index],out[next]]=[out[next],out[index]];return out;}
