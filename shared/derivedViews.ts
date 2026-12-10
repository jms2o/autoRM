import {resolveOcclusion,type ProjectionSolid,type ViewEdge} from './viewOcclusion';
import {openingParts} from './openingGeometry';
import {openingIdentifier} from './openingStyles';
import {wallMaterialSlabs,loopRegions} from './wallMaterials';
import {uid,projectSchema,type Point,type Project,type DerivedView,type Sheet} from './model';
import {bounds,wallPieces,lerp,distance,openingPose} from './geometry';
import {componentTriangles,type Vertex3} from './componentGeometry';
import {regionSolid,regionTriangles} from './polygons';
import {signedArea} from './shapeMath';

export function newDerivedView(p:Project,a?:Point,b?:Point):DerivedView{
 const box=bounds(p.entities,p.blocks,p.components||[]),y=(box.minY+box.maxY)/2;
 return {id:uid(),name:`Corte ${(p.views?.length||0)+1}`,a:a??{x:box.minX-1,y},b:b??{x:box.maxX+1,y},kind:'section',direction:'left',depth:20,scale:100,showLabels:true,showLevels:true,showMarker:true,hiddenLines:'suppress'};
}
export function viewBasis(v:DerivedView){const length=distance(v.a,v.b),ux=(v.b.x-v.a.x)/length,uy=(v.b.y-v.a.y)/length,sign=v.direction==='left'?1:-1;return {length,ux,uy,nx:-uy*sign,ny:ux*sign};}
type V={x:number;y:number;d:number};
export function viewPoint(p:Vertex3,v:DerivedView):V{const b=viewBasis(v),x=p.x-v.a.x,y=p.y-v.a.y;return {x:x*b.ux+y*b.uy,y:p.z,d:x*b.nx+y*b.ny};}
function hull(points:Point[]):Point[]{
 const ps=[...new Map(points.map(p=>[`${p.x.toFixed(8)},${p.y.toFixed(8)}`,p])).values()].sort((a,b)=>a.x-b.x||a.y-b.y);
 const cross=(a:Point,b:Point,c:Point)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
 const half=(points:Point[])=>{const out:Point[]=[];for(const p of points){while(out.length>1&&cross(out[out.length-2],out[out.length-1],p)<=1e-10)out.pop();out.push(p);}return out;};
 return ps.length<3?[]:[...half(ps).slice(0,-1),...half([...ps].reverse()).slice(0,-1)];
}
function clip(poly:V[],key:'x'|'d',value:number,greater:boolean):V[]{
 const result:V[]=[];
 for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=(a[key]-value)*(greater?1:-1),db=(b[key]-value)*(greater?1:-1),inside=da>=-1e-9;
  if(inside)result.push(a);if(inside!==(db>=-1e-9)){const t=da/(da-db);result.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,d:a.d+(b.d-a.d)*t});}
 }
 return result;
}
export function convexView(mesh:Vertex3[][],view:DerivedView){
 const length=viewBasis(view).length,triangles=mesh.map(t=>t.map(p=>viewPoint(p,view))),vertices=triangles.flat(),min=Math.min(...vertices.map(p=>p.d)),max=Math.max(...vertices.map(p=>p.d));
 if(max<0||min>view.depth)return {cut:[],projected:[]} as {cut:Point[];projected:Point[]};
 const projected=hull(triangles.flatMap(t=>clip(clip(clip(clip(t,'d',0,true),'d',view.depth,false),'x',0,true),'x',length,false)).map(p=>({x:p.x,y:p.y})));
 const hits:V[]=[];
 if(view.kind==='section'&&min< -1e-8&&max>1e-8)for(const t of triangles)for(let i=0;i<3;i++){
  const a=t[i],b=t[(i+1)%3];if(Math.abs(a.d)<1e-8)hits.push(a);
  if(a.d*b.d<0){const t=a.d/(a.d-b.d);hits.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,d:0});}
 }
 const cut=clip(clip(hull(hits).map(p=>({...p,d:0})),'x',0,true),'x',length,false).map(p=>({x:p.x,y:p.y}));
 return {cut:cut.length>=3&&Math.abs(signedArea(cut))>1e-9?cut:[],projected};
}
export type DerivedShape={id:string;name:string;kind:string;cut:Point[][];projected:Point[][];material?:string;color?:string;pattern?:'solid'|'diagonal'|'cross';visibleEdges:ViewEdge[];hiddenEdges:ViewEdge[]};
export function deriveView(project:Project,view:DerivedView){
 const solids:ProjectionSolid[]=[],shapes:DerivedShape[]=[],allowed=(id:string)=>!view.levelIds||view.levelIds.includes(id);
 const elevation=new Map(project.levels.map(l=>[l.id,l.elevation]));
 const visible=project.entities.filter(e=>allowed(e.levelId)&&project.layers.some(l=>l.id===e.layerId&&l.visible));
 const levels=project.levels.filter(l=>allowed(l.id));
 function object(id:string,name:string,kind:string,parts:Vertex3[][][],appearance?:Pick<DerivedShape,'material'|'color'|'pattern'>){
  const caps:Point[][]=[],cuts:Point[][]=[],projections:Point[][]=[];
  for(const part of parts){const cap=convexView(part,{...view,kind:'section'}).cut;if(cap.length>=3)caps.push(cap);const result=convexView(part,view);if(result.cut.length>=3)cuts.push(result.cut);if(result.projected.length>=3)projections.push(result.projected);}
  const cut=cuts,projected=projections;
  if(cut.length||projected.length){shapes.push({id,name,kind,cut,projected,visibleEdges:[],hiddenEdges:[],...appearance});solids.push({id,parts:parts.map(part=>part.map(t=>t.map(p=>viewPoint(p,view)))),caps});}
 }
 const parts=(triangles:Vertex3[][])=>{const result:Vertex3[][][]=[];for(let i=0;i<triangles.length;i+=12)result.push(triangles.slice(i,i+12));return result;};
 for(const c of project.components||[])if(allowed(c.levelId))object(c.id,c.name,c.kind,parts(componentTriangles(c,elevation.get(c.levelId)||0)));
 const walls=new Map(visible.filter(e=>e.type==='wall').map(e=>[e.id,e]));
 const layered=visible.some(e=>e.type==='wall'&&e.styleId);
 if(layered)for(const level of levels){const ws=visible.filter((e):e is Extract<typeof e,{type:'wall'}>=>e.type==='wall'&&e.levelId===level.id);const groups=new Map<string,{parts:Vertex3[][][];material:string;color:string;pattern:'solid'|'diagonal'|'cross'}>();for(const slab of wallMaterialSlabs(project,ws))for(const r of slab.regions){let group=groups.get(r.key);if(!group){group={parts:[],material:r.material,color:r.color,pattern:r.pattern};groups.set(r.key,group);}for(const region of loopRegions(r.loops))for(const t of regionTriangles(region))group.parts.push(regionSolid({points:t},level.elevation+slab.bottom,slab.top-slab.bottom));}let i=0;for(const g of groups.values())object(`wall-material-${level.id}-${i++}`,'Muro · '+g.material,'wall',g.parts,{material:g.material,color:g.color,pattern:g.pattern});}
 for(const e of visible){const z=elevation.get(e.levelId)||0;
  if(e.type==='wall'&&!layered){
   const length=distance(e.a,e.b),angle=Math.atan2(e.b.y-e.a.y,e.b.x-e.a.x)*180/Math.PI;
   object(e.id,'Muro','wall',wallPieces(e,project.entities).map(piece=>{const at=lerp(e.a,e.b,(piece.start+piece.end)/(2*length));return componentTriangles({id:e.id,name:'Muro',kind:'beam',levelId:e.levelId,x:at.x,y:at.y,z:piece.bottom,width:piece.end-piece.start,depth:e.thickness,height:piece.top-piece.bottom,angle},z);}));
  }
  if(e.type==='door'||e.type==='window'){const host=walls.get(e.wallId);if(!host)continue;if(e.styleId){const product=openingParts(project,e,host),frames=product.filter(p=>p.role==='frame'),frame=frames[0];if(frame)object(e.id+'-frame',openingIdentifier(project,e),'opening',frames.map(p=>p.triangles),{material:frame.material,color:frame.color,pattern:'solid'});for(const part of product.filter(p=>p.role==='panel'))object(e.id+'-'+part.id,'','opening',[part.triangles],{material:part.material,color:part.color,pattern:'solid'});continue;}const at=openingPose(e,host);object(e.id,e.type==='door'?'Puerta':'Ventana','opening',[componentTriangles({id:e.id,name:'Vano',kind:'beam',levelId:e.levelId,x:at.center.x,y:at.center.y,z:e.sill,width:e.width,depth:.045,height:e.height,angle:at.angle*180/Math.PI},z)]);}
  if(e.type==='polygonSlab'||e.type==='polygonRoom'){
   const thickness=e.type==='polygonSlab'?e.thickness:.12,bottom=z+e.z-(e.type==='polygonRoom'?.12:0);
   object(e.id,e.name,e.type,regionTriangles(e).map(t=>regionSolid({points:t},bottom,thickness)));
  }
  if(e.type==='room'){const x=(e.a.x+e.b.x)/2,y=(e.a.y+e.b.y)/2;object(e.id,e.name,'room',[componentTriangles({id:e.id,name:e.name,kind:'slab',levelId:e.levelId,x,y,z:-.12,width:Math.abs(e.b.x-e.a.x),depth:Math.abs(e.b.y-e.a.y),height:.12,angle:0},z)]);}
 }
 const length=viewBasis(view).length;let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
 for(const shape of shapes)for(const loop of [...shape.cut,...shape.projected])for(const p of loop){minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);minZ=Math.min(minZ,p.y);maxZ=Math.max(maxZ,p.y);}
 for(const level of levels){minZ=Math.min(minZ,level.elevation);maxZ=Math.max(maxZ,level.elevation);}
 if(!Number.isFinite(minX)){minX=0;maxX=length;}if(!Number.isFinite(minZ)){minZ=0;maxZ=3;}

 const visibility=resolveOcclusion(solids,length,view.depth,view.kind==='section');
 for(const shape of shapes){const projected=visibility.projected.get(shape.id)||[],cut=visibility.cuts.get(shape.id)||[];shape.projected=projected;shape.cut=cut;shape.visibleEdges=visibility.visibleEdges.get(shape.id)||[];shape.hiddenEdges=visibility.hiddenEdges.get(shape.id)||[];}
 return {shapes,levels,warning:visibility.warning,stats:visibility.stats,bounds:{minX:minX-1,maxX:maxX+1,minZ:minZ-.8,maxZ:Math.max(maxZ,minZ+1)+1}};
}
export function placeViewLine(project:Project,id:string|undefined,a:Point,b:Point){
 const existing=project.views?.find(v=>v.id===id);if(id&&!existing)throw Error('Vista inexistente.');const view=existing?{...existing,a,b}:newDerivedView(project,a,b);
 const next={...project,views:existing?project.views!.map(v=>v.id===id?view:v):[...(project.views||[]),view]};
 const parsed=projectSchema.safeParse(next);if(!parsed.success)throw Error(parsed.error.issues[0].message);return parsed.data;
}
export function viewportForView(project:Project,view:DerivedView,base:Sheet['viewport']):Sheet['viewport']{
 const b=deriveView(project,view).bounds;return {...base,viewId:view.id,scale:view.scale,centerX:(b.minX+b.maxX)/2,centerY:(b.minZ+b.maxZ)/2};
}
