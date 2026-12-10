import {z} from 'zod';
export const wallStyleSchema=z.object({id:z.string().min(1).max(80),name:z.string().trim().min(1).max(80),layers:z.array(z.object({id:z.string().min(1).max(80),name:z.string().trim().min(1).max(80),material:z.string().trim().min(1).max(80),thickness:z.number().finite().min(.001).max(2),color:z.string().regex(/^#[0-9a-fA-F]{6}$/),pattern:z.enum(['solid','diagonal','cross'])})).min(1).max(12)}).superRefine((s,ctx)=>{
 const total=s.layers.reduce((n,l)=>n+l.thickness,0);if(total<.05-1e-9||total>2+1e-9)ctx.addIssue({code:'custom',message:'El espesor total del estilo debe estar entre 0.05 y 2 m.'});
 if(new Set(s.layers.map(l=>l.id)).size!==s.layers.length)ctx.addIssue({code:'custom',message:'Capas de material con IDs duplicados.'});
});
export type WallStyle=z.infer<typeof wallStyleSchema>;
export type WallSkin=WallStyle['layers'][number];
export const styleThickness=(s:WallStyle)=>s.layers.reduce((n,l)=>n+l.thickness,0);
