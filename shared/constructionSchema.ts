import {z} from 'zod';
export const componentSchema=z.object({id:z.string().min(1).max(80),levelId:z.string().min(1).max(80),kind:z.enum(['column','beam','slab','foundation','stair','ramp','roof','furniture']),name:z.string().trim().min(1).max(80),x:z.number().finite().min(-100000).max(100000),y:z.number().finite().min(-100000).max(100000),z:z.number().finite().min(-100).max(1000),width:z.number().finite().min(.05).max(1000),depth:z.number().finite().min(.05).max(1000),height:z.number().finite().min(.05).max(100),angle:z.number().finite().min(-360).max(360),steps:z.number().int().min(2).max(256).optional(),thickness:z.number().finite().min(.02).max(5).optional(),roofStyle:z.enum(['mono','gable']).optional()}).superRefine((c,ctx)=>{
 const fail=(message:string)=>ctx.addIssue({code:'custom',message});
 if(c.kind==='stair'&&(c.depth/(c.steps??16)<.05||c.height/(c.steps??16)<.01||c.height/(c.steps??16)>1))fail('Escalera: huella mínima 0.05 m y contrahuella entre 0.01 y 1 m.');
 const a=c.angle*Math.PI/180,dx=(Math.abs(c.width*Math.cos(a))+Math.abs(c.depth*Math.sin(a)))/2,dy=(Math.abs(c.width*Math.sin(a))+Math.abs(c.depth*Math.cos(a)))/2;
 if(Math.abs(c.x)+dx>100000||Math.abs(c.y)+dy>100000)fail('El contorno constructivo excede los límites de coordenadas.');
});
export const costRowSchema=z.object({id:z.string(),name:z.string().min(1).max(100),source:z.enum(['floor','wallVolume','wallFace','components','doors','windows','stairVolume','rampVolume','roofVolume','rampSurface','roofSurface','slabArea','slabVolume','wallMaterial','manual']),manual:z.number().min(0).max(1e9),factor:z.number().min(0).max(1e6),waste:z.number().min(0).max(100),price:z.number().min(0).max(1e9),labor:z.number().min(0).max(1e9),unit:z.string().max(20),material:z.string().trim().min(1).max(80).optional()});
export type Component=z.infer<typeof componentSchema>;
export type CostRow=z.infer<typeof costRowSchema>;
