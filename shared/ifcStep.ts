// Small, typed IFC-SPF writer. This is not a schema validator.
const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
export function ifcGuid(key:string){
 const hashes=[2166136261,3335557771,123456791,374761393].map(seed=>{let h=seed;for(let i=0;i<key.length;i++)h=Math.imul(h^key.charCodeAt(i),16777619)>>>0;return h;});
 let value=hashes.reduce((v,h)=>(v<<32n)|BigInt(h),0n),out='';for(let i=0;i<22;i++){out=alphabet[Number(value&63n)]+out;value>>=6n;}return out;
}
export function ifcString(s:string){let out="'";for(let i=0;i<s.length;i++){const n=s.charCodeAt(i);out+=n===39?"''":n===92?'\\\\':n<32||n>126?'\\X2\\'+n.toString(16).padStart(4,'0').toUpperCase()+'\\X0\\':s[i];}return out+"'";}
export function ifcReal(n:number){if(!Number.isFinite(n)||Math.abs(n)>=1e15)throw Error('Número IFC no finito o fuera de límites.');const s=(Object.is(n,-0)?0:n).toFixed(9).replace(/0+$/,'');return s==='-0.'?'0.':s;}
export const ifcList=(refs:string[])=>'('+refs.join(',')+')';
export class IfcStep{
 records:string[]=[];private guids=new Set<string>();
 add(type:string,...attributes:string[]){if(this.records.length>=200000)throw Error('IFC supera 200000 registros. Divide el proyecto.');const ref='#'+(this.records.length+1);this.records.push(ref+'='+type.toUpperCase()+'('+attributes.join(',')+');');return ref;}
 guid(key:string){const value=ifcGuid(key);if(this.guids.has(value))throw Error('Identificador IFC duplicado.');this.guids.add(value);return ifcString(value);}
 finish(name:string,date:string){
  if(this.records.reduce((n,r)=>n+r.length+1,0)>16*1024*1024)throw Error('IFC supera 16 MB. Divide el proyecto.');
  const max=this.records.length;for(const record of this.records){const stripped=record.replace(/'(?:''|[^'])*'/g,"''");for(const match of stripped.slice(stripped.indexOf('=')).matchAll(/#(\d+)/g))if(Number(match[1])>max||Number(match[1])<1)throw Error('Referencia IFC no resuelta.');}
  const text="ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('Trazo Studio architecture export; IFC4 ADD2 TC1; no certified MVD'),'2;1');\nFILE_NAME("+ifcString(name)+','+ifcString(date)+",('Not supplied'),('Not supplied'),'Trazo Studio v0.19','Trazo Studio','');\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\n"+this.records.join('\n')+'\nENDSEC;\nEND-ISO-10303-21;\n';
  if(text.length>16*1024*1024)throw Error('IFC supera 16 MB. Divide el proyecto.');return text;
 }
}
