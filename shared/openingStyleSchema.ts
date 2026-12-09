import {z} from 'zod';
const material=z.object({name:z.string().trim().min(1).max(80),color:z.string().regex(/^#[0-9a-fA-F]{6}$/)});
export const openingStyleSchema=z.object({id:z.string().min(1).max(80),name:z.string().trim().min(1).max(80),kind:z.enum(['door','window']),operation:z.enum(['hinged','sliding','fixed']),frame:z.object({width:z.number().finite().min(.01).max(.2),depth:z.number().finite().min(.02).max(.5),material}),panels:z.object({count:z.number().int().min(1).max(6),thickness:z.number().finite().min(.005).max(.15),material,glass:z.boolean()}),defaults:z.object({width:z.number().finite().min(.2).max(10),height:z.number().finite().min(.2).max(10),sill:z.number().finite().min(0).max(10),openRatio:z.number().finite().min(0).max(1)})}).superRefine((s,ctx)=>{
 const fail=(message:string)=>ctx.addIssue({code:'custom',message});
 if(s.kind==='door'&&(s.operation==='fixed'||s.defaults.sill!==0))fail('Las puertas son abatibles o correderas y su antepecho predeterminado es cero.');
 if(s.operation==='hinged'&&s.kind==='door'&&s.panels.count>2)fail('Las puertas abatibles admiten una o dos hojas.');
 const error=openingFit(s,s.defaults);if(error)fail(error);
});
export type OpeningStyle=z.infer<typeof openingStyleSchema>;
export function openingFit(s:{frame:{width:number};panels:{count:number};kind:string},o:{width:number;height:number}){
 if(o.width-(s.panels.count+1)*s.frame.width<.05*s.panels.count-1e-9||o.height-s.frame.width*(s.kind==='door'?1:2)<.05)return 'Marco y paneles no caben en las dimensiones del vano (mínimo libre 0.05 m por panel).';
}
