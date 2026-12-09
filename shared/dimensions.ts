import type {Entity,Point,Project} from './model';
import {distance} from './geometry';

type Dimension=Extract<Entity,{type:'dimension'}>;
export function dimensionPoints(d:Dimension,project:Project):{a:Point;b:Point}{
 const target=project.entities.find(e=>e.id===d.targetId&&e.levelId===d.levelId);
 return target&&(target.type==='wall'||target.type==='line')?{a:target.a,b:target.b}:{a:d.a,b:d.b};
}
export function dimensionTarget(a:Point,b:Point,project:Project,levelId:string){
 return project.entities.find(e=>(e.type==='wall'||e.type==='line')&&e.levelId===levelId&&((distance(a,e.a)<.025&&distance(b,e.b)<.025)||(distance(a,e.b)<.025&&distance(b,e.a)<.025)))?.id;
}
