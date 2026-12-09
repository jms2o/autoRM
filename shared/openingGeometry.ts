import type {Project,Opening,Wall,Point} from './model';
import {openingStyle,openingAmount} from './openingStyles';
import {openingPose} from './geometry';
import {componentTriangles,type Vertex3} from './componentGeometry';
import {footprint} from './construction';
export type OpeningPart={id:string;role:'frame'|'panel';material:string;color:string;glass:boolean;triangles:Vertex3[][];plan:Point[]};
/** Framed rectangular products. The wall void is always controlled by the host opening dimensions. */
export function openingParts(p:Project,o:Opening,w:Wall):OpeningPart[]{
 const s=openingStyle(p,o);if(!s)return [];
 const pose=openingPose(o,w),a=pose.angle,c=Math.cos(a),sin=Math.sin(a),base=p.levels.find(l=>l.id===o.levelId)?.elevation||0,f=s.frame.width,depth=s.frame.depth,side=o.flip?-1:1,hand=o.hand==='right'?-1:1,amount=openingAmount(s,o),parts:OpeningPart[]=[];
 const add=(id:string,role:'frame'|'panel',x:number,y:number,z:number,width:number,height:number,d:number,rotation=0)=>{
  const component={id,kind:'beam' as const,name:id,levelId:o.levelId,x:pose.center.x+x*c-y*sin,y:pose.center.y+x*sin+y*c,z:base+o.sill+z,width,depth:d,height,angle:(a+rotation)*180/Math.PI};
  const mat=role==='frame'?s.frame.material:s.panels.material;parts.push({id,role,material:mat.name,color:mat.color,glass:role==='panel'&&s.panels.glass,triangles:componentTriangles(component),plan:footprint(component)});
 };
 add('jamb-left','frame',-o.width/2+f/2,0,0,f,o.height,depth);add('jamb-right','frame',o.width/2-f/2,0,0,f,o.height,depth);add('head','frame',0,0,o.height-f,o.width-2*f,f,depth);
 if(o.type==='window')add('sill','frame',0,0,0,o.width-2*f,f,depth);
 const inner=o.width-2*f,n=s.panels.count,gap=s.operation==='fixed'||o.type==='window'&&s.operation==='hinged'?f:0,cell=(inner-(n-1)*gap)/n,bottom=o.type==='window'?f:0,height=o.height-f-bottom;
 for(let i=0;i<n;i++){
  const x=-inner/2+i*(cell+gap)+cell/2;let cx=x,cy=0,rotation=0;
  if(s.operation==='hinged'){
   const hingeSign=n===2?(i===0?1:-1):hand,hinge=x-hingeSign*cell/2;rotation=side*hingeSign*amount*Math.PI/2;cx=hinge+hingeSign*cell/2*Math.cos(rotation);cy=hingeSign*cell/2*Math.sin(rotation);
  }else if(s.operation==='sliding'){cx=x+(i%2===0?1:-1)*hand*amount*cell*.8;cy=(i%2===0?1:-1)*side*(s.panels.thickness/2+.004);}
  add('panel-'+i,'panel',cx,cy,bottom,cell,height,s.panels.thickness,rotation);
  if(i<n-1&&(o.type==='window'&&s.operation!=='sliding'||s.operation==='fixed'))add('mullion-'+i,'frame',-inner/2+(i+1)*cell+(i+.5)*gap,0,bottom,f,height,depth);
 }
 return parts;
}
export function openingSwingArcs(p:Project,o:Opening,w:Wall){
 const s=openingStyle(p,o);if(!s||s.operation!=='hinged')return [];
 const amount=openingAmount(s,o);if(amount<=0)return [];
 const at=openingPose(o,w),n=s.panels.count,f=s.frame.width,inner=o.width-2*f,gap=o.type==='window'?f:0,cell=(inner-(n-1)*gap)/n,side=o.flip?-1:1,hand=o.hand==='right'?-1:1;
 const world=(x:number,y:number)=>({x:at.center.x+x*Math.cos(at.angle)-y*Math.sin(at.angle),y:at.center.y+x*Math.sin(at.angle)+y*Math.cos(at.angle)});
 return Array.from({length:n},(_,i)=>{const sign=n===2?(i===0?1:-1):hand,x=-inner/2+i*(cell+gap)+cell/2,hinge=x-sign*cell/2,angle=side*sign*amount*Math.PI/2;return Array.from({length:17},(_,j)=>world(hinge+sign*cell*Math.cos(angle*j/16),sign*cell*Math.sin(angle*j/16)));});
}
