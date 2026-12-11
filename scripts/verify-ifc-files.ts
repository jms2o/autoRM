import {mkdirSync,writeFileSync} from 'node:fs';
import {ifcFixture} from '../tests/ifc-fixture';
import {exportIfc} from '../shared/ifcExport';
import {newProject} from '../shared/model';
mkdirSync('tmp/ifc',{recursive:true});
const synthetic=ifcFixture(),changed=ifcFixture();changed.entities=changed.entities.map(e=>e.type==='wall'&&e.id==='wall-main'?{...e,styleFlipped:true}:e.type==='window'?{...e,width:1.6}:e);changed.components=changed.components!.map(c=>c.kind==='ramp'?{...c,angle:70,z:1}:c);writeFileSync('tmp/ifc/synthetic.trazo.json',JSON.stringify(synthetic,null,2));
for(const [name,p,options] of [['synthetic',synthetic,{}],['changed',changed,{}],['upper',synthetic,{levelIds:['upper']}],['empty',newProject(),{}]] as const){const result=exportIfc(p,options);writeFileSync('tmp/ifc/'+name+'.trazo.json',JSON.stringify(p,null,2));writeFileSync('tmp/ifc/'+name+'.ifc',result.text);writeFileSync('tmp/ifc/'+name+'-report.json',JSON.stringify(result.report,null,2));console.log(JSON.stringify({file:name,schema:result.report.schema,counts:result.report.counts,bytes:result.report.bytes}));}
