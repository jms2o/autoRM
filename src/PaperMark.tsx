import {StyledDimension} from './StyledDimension';
import {formatLabel} from '../shared/documentation';
import type {Project,Sheet} from '../shared/model';
import {resolvePaperDimension,type AnchorIndex} from '../shared/paperDimensions';
type Mark=Sheet['marks'][number];
export function paperDimensionLabel(mark:Extract<Mark,{type:'dimension'}>,sheet:Sheet,project?:Project){return resolvePaperDimension(mark,sheet,project).label;}
export function PaperMark({mark,sheet,project,anchorIndex}:{mark:Mark;sheet:Sheet;project:Project;anchorIndex?:AnchorIndex}){
 const m=mark.type==='dimension'?resolvePaperDimension(mark,sheet,project,anchorIndex):mark;
 if(m.type==='line')return <line x1={m.x} y1={m.y} x2={m.x2} y2={m.y2}/>;
 if(m.type==='rect')return <rect x={Math.min(m.x,m.x2)} y={Math.min(m.y,m.y2)} width={Math.abs(m.x2-m.x)} height={Math.abs(m.y2-m.y)}/>;
 if(m.type==='text')return <text x={m.x} y={m.y} fill={project.textStyles?.find(s=>s.id===(m.annotationStyleId||sheet.textStyleId))?.color||"#182634"} stroke="none" fontSize={project.textStyles?.find(s=>s.id===(m.annotationStyleId||sheet.textStyleId))?.heightMm??m.size} fontFamily="Arial, sans-serif">{formatLabel(project.textStyles?.find(s=>s.id===(m.annotationStyleId||sheet.textStyleId))?.format||'{value}',m.text)}</text>;
 const style=project.dimensionStyles?.find(s=>s.id===(m.annotationStyleId||sheet.dimensionStyleId));if(style)return <StyledDimension a={{x:m.x,y:m.y}} b={{x:m.x2,y:m.y2}} offset={m.offset} style={style} label={m.label}/>;
 const dx=m.x2-m.x,dy=m.y2-m.y,len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len,ax=m.x+nx*m.offset,ay=m.y+ny*m.offset,bx=m.x2+nx*m.offset,by=m.y2+ny*m.offset;
 return <><line x1={m.x} y1={m.y} x2={ax+nx*2} y2={ay+ny*2}/><line x1={m.x2} y1={m.y2} x2={bx+nx*2} y2={by+ny*2}/><line x1={ax} y1={ay} x2={bx} y2={by}/><circle cx={ax} cy={ay} r=".6" fill="#182634"/><circle cx={bx} cy={by} r=".6" fill="#182634"/><text x={(ax+bx)/2+nx*2} y={(ay+by)/2+ny*2} textAnchor="middle" fill="#182634" stroke="white" strokeWidth="1.5" paintOrder="stroke" fontSize="3" fontFamily="Arial, sans-serif">{'label'in m?m.label:''}</text></>;
}
