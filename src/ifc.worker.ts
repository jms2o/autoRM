import {exportIfc} from '../shared/ifcExport';
self.onmessage=event=>{try{self.postMessage({ok:true,...exportIfc(event.data.project,{levelIds:event.data.levelIds})});}catch(e){self.postMessage({ok:false,message:e instanceof Error?e.message:'No se pudo preparar IFC.'});}};
