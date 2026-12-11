import {importDxf} from '../shared/dxfImport';
import {exportDxf} from '../shared/dxfExport';
import {decodeDxf} from '../shared/dxfExchange';
import {projectSchema} from '../shared/model';
self.onmessage=event=>{try{const {project:raw,levelId,action,unit,includeHidden,bytes}=event.data,project=projectSchema.parse(raw);if(action==='import'){const decoded=decodeDxf(new Uint8Array(bytes)),result=importDxf(decoded.text,project,levelId,unit);result.report.encoding=decoded.encoding;self.postMessage({ok:true,...result});}else self.postMessage({ok:true,...exportDxf(project,levelId,{unit,includeHidden})});}catch(error){self.postMessage({ok:false,message:error instanceof Error?error.message:'No se pudo analizar el archivo DXF.'});}};
