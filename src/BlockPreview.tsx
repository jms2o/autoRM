import type {BlockDefinition,Project} from '../shared/model';
import {bounds} from '../shared/geometry';
import {PlanEntities} from './PlanEntities';
export function BlockPreview({definition,project}:{definition:BlockDefinition;project:Project}){
 const b=bounds(definition.entities),w=b.maxX-b.minX,h=b.maxY-b.minY,m=Math.max(w,h,.2)*.15,levelId=project.levels[0].id;
 const preview={...project,layers:[{id:'preview',name:'Vista previa',visible:true,locked:false,color:'#8fb0ce'}],entities:definition.entities.map(e=>({...e,layerId:'preview',levelId}))};
 return <svg viewBox={`${b.minX-m} ${-b.maxY-m} ${Math.max(w,.01)+2*m} ${Math.max(h,.01)+2*m}`} aria-label={'Vista previa de '+definition.name}><g transform="scale(1 -1)"><PlanEntities project={preview} levelId={levelId}/></g></svg>;
}
