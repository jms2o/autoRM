import {openingParts,openingSwingArcs} from '../shared/openingGeometry';
import {openingIdentifier} from '../shared/openingStyles';
import {wallMaterialOpeningPlan,loopRegions} from '../shared/wallMaterials';
import {regionRings,regionLabelPoint,regionArea} from '../shared/polygons';
import {componentPlanLines} from '../shared/componentGeometry';
import {footprint} from '../shared/construction';
import {wallFootprints,unionPolygons} from '../shared/wallJoin';
import {expandEntities} from '../shared/drawing';
import {degrees,hatchStrokes,triangulate} from '../shared/shapeMath';
import {renderToStaticMarkup} from 'react-dom/server';
import {PlanEntities} from './PlanEntities';
import {bounds,distance,wallPolygon,openingPose} from '../shared/geometry';
import type {Point,Project,Wall} from '../shared/model';
import {dimensionPoints} from '../shared/dimensions';
export function download(name:string,data:string,type='application/json'){const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);}
export const safeName=(s:string)=>s.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ_-]/g,'_');
export function svgDrawing(p:Project,levelId:string,scale=100){const es=p.entities.filter(e=>e.levelId===levelId&&p.layers.find(l=>l.id===e.layerId)?.visible),b=bounds(es,p.blocks,(p.components||[]).filter(c=>c.levelId===levelId));const margin=2,minX=b.minX-margin,maxY=b.maxY+margin,w=b.maxX-b.minX+margin*2,h=b.maxY-b.minY+margin*2;return renderToStaticMarkup(<svg xmlns="http://www.w3.org/2000/svg" width={`${w*1000/scale}mm`} height={`${h*1000/scale}mm`} viewBox={`${minX} ${-maxY} ${w} ${h}`}><g transform="scale(1 -1)"><PlanEntities project={p} levelId={levelId} print paperScale={scale}/></g></svg>);}
const escapeHtml=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function printDrawing(p:Project,levelId:string,scale:number,paper:'A4'|'A3'){
 const svg=svgDrawing(p,levelId,scale),b=bounds(p.entities.filter(e=>e.levelId===levelId),p.blocks,(p.components||[]).filter(c=>c.levelId===levelId)),w=(b.maxX-b.minX+4)*1000/scale,h=(b.maxY-b.minY+4)*1000/scale;
 const pw=paper==='A3'?420:297,ph=paper==='A3'?297:210;
 if(w>pw-20||h>ph-45)throw new Error('El plano no cabe en la hoja a esa escala. Usa una escala menor (p. ej. 1:200) o papel A3.');
 const win=window.open('','_blank');if(!win)throw new Error('Permite las ventanas emergentes para imprimir.');
 win.document.write(`<!doctype html><html lang="es"><head><title>${escapeHtml(p.name)}</title><style>@page{size:${paper} landscape;margin:10mm}*{box-sizing:border-box}body{margin:0;font:12px Arial;color:#24384b}.sheet{width:${pw-20}mm}header{display:flex;justify-content:space-between;border-bottom:1px solid #24384b;padding:0 0 3mm}h1{font-size:17px;margin:0}main{height:${ph-45}mm;display:flex;align-items:center;justify-content:center}svg{flex-shrink:0}footer{border-top:1px solid #24384b;padding-top:2mm;display:flex;justify-content:space-between}.note{padding:16px;background:#edf2f7;margin-bottom:15px}@media print{.note{display:none}}</style></head><body><div class="note">Imprime al 100 %, sin ajustar a página y sin encabezados ni pies del navegador. Selecciona ${paper} horizontal. Puedes elegir «Guardar como PDF».</div><div class="sheet"><header><h1>${escapeHtml(p.name)}</h1><span>TRAZO / STUDIO</span></header><main>${svg}</main><footer><span>${escapeHtml(p.levels.find(l=>l.id===levelId)?.name||'Plano')} · Metros</span><span>Escala 1:${scale} · ${new Date().toLocaleDateString('es-MX')}</span></footer></div></body></html>`);win.document.close();win.focus();win.print();
}
// R12 ASCII DXF: explicit primitive geometry; architectural semantics are preserved in native JSON only.
export function toDxf(p:Project,levelId:string){const out:string[]=[];const pair=(c:number,v:string|number)=>out.push(String(c),String(v));const line=(a:Point,b:Point,layer:string)=>{pair(0,'LINE');pair(8,layer);pair(10,a.x);pair(20,a.y);pair(30,0);pair(11,b.x);pair(21,b.y);pair(31,0);};const label=(at:Point,value:string,size:number,layer:string)=>{pair(0,'TEXT');pair(8,layer);pair(10,at.x);pair(20,at.y);pair(30,0);pair(40,size);pair(1,value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\x20-\x7E]/g,'?'));};
 pair(0,'SECTION');pair(2,'HEADER');pair(9,'$ACADVER');pair(1,'AC1009');pair(0,'ENDSEC');pair(0,'SECTION');pair(2,'TABLES');pair(0,'TABLE');pair(2,'LAYER');pair(70,p.layers.length);for(const l of p.layers){pair(0,'LAYER');pair(2,l.id);pair(70,0);pair(62,7);pair(6,'CONTINUOUS');}pair(0,'ENDTAB');pair(0,'ENDSEC');pair(0,'SECTION');pair(2,'ENTITIES');
 const walls=new Map(p.entities.filter((e):e is Wall=>e.type==='wall').map(w=>[w.id,w]));
 const compound=p.entities.some(e=>e.type==='wall'&&e.levelId===levelId&&e.styleId),visibleWalls=p.entities.filter((e):e is Wall=>e.type==='wall'&&e.levelId===levelId&&p.layers.some(l=>l.id===e.layerId&&l.visible));
 if(compound){for(const r of wallMaterialOpeningPlan(p,visibleWalls)){for(const ring of r.loops)ring.forEach((a,i)=>line(a,ring[(i+1)%ring.length],'walls'));for(const region of loopRegions(r.loops))label(region.points[0],r.material,.08,'walls');}}
 if(!compound&&p.joinWalls){for(const layer of p.layers.filter(l=>l.visible)){const ws=p.entities.filter((e):e is Wall=>e.type==='wall'&&e.levelId===levelId&&e.layerId===layer.id);for(const [a,b] of unionPolygons(wallFootprints(ws)).edges)line(a,b,layer.id);}}
 for(const c of (p.components||[]).filter(c=>c.levelId===levelId)){const ps=footprint(c);ps.forEach((a,i)=>line(a,ps[(i+1)%4],'drawing'));componentPlanLines(c).forEach(([a,b])=>line(a,b,'drawing'));label({x:c.x,y:c.y},c.name,.16,'drawing');}
 for(const e of expandEntities(p.entities.filter(e=>e.levelId===levelId&&p.layers.find(l=>l.id===e.layerId)?.visible),p.blocks)){const layer=e.layerId;
  if(e.type==='wall'){if(compound||p.joinWalls)continue;const ps=wallPolygon(e);ps.forEach((v,i)=>line(v,ps[(i+1)%4],layer));}
  else if(e.type==='line')line(e.a,e.b,layer);
  else if(e.type==='circle'){pair(0,'CIRCLE');pair(8,layer);pair(10,e.center.x);pair(20,e.center.y);pair(30,0);pair(40,e.radius);}
  else if(e.type==='arc'){pair(0,'ARC');pair(8,layer);pair(10,e.center.x);pair(20,e.center.y);pair(30,0);pair(40,e.radius);pair(50,degrees(e.sweep>0?e.startAngle:e.startAngle+e.sweep));pair(51,degrees(e.sweep>0?e.startAngle+e.sweep:e.startAngle));}
  else if(e.type==='polyline'){pair(0,'POLYLINE');pair(8,layer);pair(66,1);pair(10,0);pair(20,0);pair(30,0);pair(70,e.closed?1:0);for(const pt of e.points){pair(0,'VERTEX');pair(8,layer);pair(10,pt.x);pair(20,pt.y);pair(30,0);}pair(0,'SEQEND');pair(8,layer);}
  else if(e.type==='hatch'){if(e.pattern==='solid'){for(const triangle of triangulate(e.points)){pair(0,'SOLID');pair(8,layer);[...triangle,triangle[2]].forEach((pt,i)=>{pair(10+i,pt.x);pair(20+i,pt.y);pair(30+i,0);});}}else for(const [a,b] of hatchStrokes(e.points,e.spacing,e.angle,e.pattern==='cross'))line(a,b,layer);}
  else if(e.type==='polygonRoom'||e.type==='polygonSlab'){for(const ring of regionRings(e))ring.forEach((v,i)=>line(v,ring[(i+1)%ring.length],layer));const at=regionLabelPoint(e);label(at,e.name,.2,layer);label({x:at.x,y:at.y-.3},`${regionArea(e).toFixed(2)} m2`,.16,layer);}
  else if(e.type==='room'){const ps=[e.a,{x:e.b.x,y:e.a.y},e.b,{x:e.a.x,y:e.b.y}];ps.forEach((v,i)=>line(v,ps[(i+1)%4],layer));label({x:(e.a.x+e.b.x)/2,y:(e.a.y+e.b.y)/2},e.name,.2,layer);}
  else if(e.type==='text')label(e.at,e.text,e.size,layer);
  else if(e.type==='dimension'){const endpoints=dimensionPoints(e,p),d=distance(endpoints.a,endpoints.b),n={x:-(endpoints.b.y-endpoints.a.y)/d,y:(endpoints.b.x-endpoints.a.x)/d},a={x:endpoints.a.x+n.x*e.offset,y:endpoints.a.y+n.y*e.offset},b={x:endpoints.b.x+n.x*e.offset,y:endpoints.b.y+n.y*e.offset};line(endpoints.a,a,layer);line(endpoints.b,b,layer);line(a,b,layer);label({x:(a.x+b.x)/2,y:(a.y+b.y)/2},d.toFixed(2),.18,layer);}
  else if(e.type==='door'||e.type==='window'){const w=walls.get(e.wallId);if(!w)continue;if(e.styleId){for(const part of openingParts(p,e,w))part.plan.forEach((a,i)=>line(a,part.plan[(i+1)%part.plan.length],layer));for(const arc of openingSwingArcs(p,e,w))arc.slice(1).forEach((b,i)=>line(arc[i],b,layer));label(openingPose(e,w).center,openingIdentifier(p,e),.12,layer);continue;}const pose=openingPose(e,w),c=Math.cos(pose.angle),s=Math.sin(pose.angle);const pt=(x:number,y:number)=>({x:pose.center.x+x*c-y*s,y:pose.center.y+x*s+y*c});line(pt(-e.width/2,0),pt(e.width/2,0),layer);if(e.type==='door')line(pt(-e.width/2,0),pt(-e.width/2,e.width*(e.flip?-1:1)),layer);}
 }
 pair(0,'ENDSEC');pair(0,'EOF');return out.join('\r\n')+'\r\n';
}
