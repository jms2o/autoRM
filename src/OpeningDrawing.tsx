import type {Project,Opening,Wall} from '../shared/model';
import {openingParts,openingSwingArcs} from '../shared/openingGeometry';
import {openingIdentifier} from '../shared/openingStyles';
import {openingPose} from '../shared/geometry';
export function OpeningDrawing({project,opening:o,wall:w,bg}:{project:Project;opening:Opening;wall:Wall;bg:string}){
 const pose=openingPose(o,w);
 return <g data-opening-style={o.styleId}>
  <rect transform={`translate(${pose.center.x} ${pose.center.y}) rotate(${pose.angle*180/Math.PI})`} x={-o.width/2} y={-w.thickness/2-.018} width={o.width} height={w.thickness+.036} fill={bg}/>
  {openingParts(project,o,w).map(part=><polygon key={part.id} data-opening-part={part.role} points={part.plan.map(p=>`${p.x},${p.y}`).join(' ')} fill={part.color} fillOpacity={part.glass?.25:1} stroke={part.color} strokeWidth=".015"/>)}
  {openingSwingArcs(project,o,w).map((arc,i)=><polyline key={i} points={arc.map(p=>`${p.x},${p.y}`).join(' ')} fill="none" stroke="#829bad" strokeWidth=".012"/>)}
  <text transform={`translate(${pose.center.x} ${pose.center.y-w.thickness/2-.19}) scale(1 -1)`} textAnchor="middle" fontSize=".13" fill="#829bad" fontFamily="Arial">{openingIdentifier(project,o)}</text>
 </g>;
}
