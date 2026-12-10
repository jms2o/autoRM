import {projectSchema} from '../shared/model';
import {reviewInterferences} from '../shared/interferences';
self.onmessage=async event=>{
 try{const project=projectSchema.parse(event.data.project),report=await reviewInterferences(project,event.data.options,message=>self.postMessage({type:'progress',message}));self.postMessage({type:'done',report});}
 catch{self.postMessage({type:'error',message:'No se pudo revisar el proyecto. Revisa sus datos o reduce el alcance.'});}
};
