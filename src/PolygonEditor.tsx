import {useEffect,useState} from 'react';
import {projectSchema,type Project,type Point} from '../shared/model';
import {mapRegion,regionArea,regionRings,type PolygonEntity} from '../shared/polygons';
import {parseRingCoordinates} from '../shared/polygonEditing';
import {Numeric} from './Inspector';
const format=(ring:Point[])=>ring.map(p=>`${p.x},${p.y}`).join('\n');
export function PolygonEditor({entity,project,update}:{entity:PolygonEntity;project:Project;update:(e:PolygonEntity)=>boolean}){
 const signature=JSON.stringify(regionRings(entity));
 const [drafts,setDrafts]=useState(()=>regionRings(entity).map(format)),[error,setError]=useState('');
 useEffect(()=>{setDrafts(regionRings(entity).map(format));setError('');},[entity.id,signature]);
 function apply(next:PolygonEntity){const result=projectSchema.safeParse({...project,entities:project.entities.map(e=>e.id===entity.id?next:e)});if(!result.success){setError(result.error.issues[0].message);return false;}const ok=update(next);if(ok)setError('');return ok;}
 const patch=(fields:Partial<PolygonEntity>)=>apply({...entity,...fields} as PolygonEntity);
 function vertex(r:number,i:number,point:Point){const rings=regionRings(entity).map(h=>h.map(p=>({...p})));rings[r][i]=point;patch({points:rings[0],holes:rings.slice(1)});}
 return <section className="polygon-properties" aria-label="Contornos poligonales">
  <label className="field"><span>Nombre</span><input key={entity.id+entity.name} defaultValue={entity.name} maxLength={120} onBlur={e=>patch({name:e.target.value.trim()})}/></label>
  <label className="field"><span>Nivel</span><select aria-label="Nivel del polígono" value={entity.levelId} onChange={e=>patch({levelId:e.target.value})}>{project.levels.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
  <div className="field-grid"><Numeric label="Origen X" value={entity.points[0].x} onChange={x=>apply(mapRegion(entity,p=>({x:p.x+x-entity.points[0].x,y:p.y})))}/><Numeric label="Origen Y" value={entity.points[0].y} onChange={y=>apply(mapRegion(entity,p=>({x:p.x,y:p.y+y-entity.points[0].y})))}/></div>
  <Numeric label="Elevación relativa" value={entity.z} min={-100} max={1000} onChange={z=>patch({z})}/>
  {entity.type==='polygonSlab'&&<Numeric label="Espesor de losa" value={entity.thickness} min={.02} max={5} onChange={thickness=>patch({thickness})}/>}
  <p className="helper">Área neta: {regionArea(entity).toFixed(3)} m²{entity.type==='polygonSlab'&&` · ${(regionArea(entity)*entity.thickness).toFixed(3)} m³`}. G edita vértices exteriores y huecos. La herramienta Hueco añade un contorno con el mouse. Cantidades geométricas, sin certificación estructural.</p>
  <details className="vertex-editor"><summary>Editar vértices numéricos</summary>{regionRings(entity).map((ring,r)=><div key={r}><b>{r===0?'Exterior':`Hueco ${r}`}</b>{ring.map((p,i)=><div key={i} className="field-grid"><Numeric label={`${r===0?'Exterior':`Hueco ${r}`} ${i+1} X`} value={p.x} onChange={x=>vertex(r,i,{...p,x})}/><Numeric label={`${r===0?'Exterior':`Hueco ${r}`} ${i+1} Y`} value={p.y} onChange={y=>vertex(r,i,{...p,y})}/></div>)}</div>)}</details>
  <details open className="vertex-editor"><summary>Contornos completos · X,Y por línea</summary>
   {drafts.map((text,r)=><label className="field" key={r}><span>{r===0?'Exterior':`Hueco ${r}`}</span><textarea aria-label={r===0?'Coordenadas exteriores':`Coordenadas hueco ${r}`} value={text} rows={4} onChange={e=>setDrafts(ds=>ds.map((s,i)=>i===r?e.target.value:s))}/>{r>0&&<button type="button" onClick={()=>setDrafts(ds=>ds.filter((_,i)=>i!==r))}>Quitar hueco {r} del borrador</button>}</label>)}
   <button className="wide-button" disabled={drafts.length>=17} onClick={()=>setDrafts(ds=>[...ds,''])}>Añadir hueco numérico</button>
   <button className="wide-button" onClick={()=>{try{const rings=drafts.map(parseRingCoordinates);patch({points:rings[0],holes:rings.slice(1)});}catch(e){setError((e as Error).message);}}}>Aplicar contornos</button>
   <p className="helper">Puedes insertar, quitar o mover vértices editando las líneas. Aplicar confirma todos los contornos en un paso. Los cambios inválidos no alteran el modelo.</p>
  </details>{error&&<p className="error-message" role="alert">{error}</p>}
 </section>;
}
