import {z} from 'zod';
export const dxfUnits=['m','mm','cm','in','ft'] as const;
export const cadSchema=z.object({aci:z.number().int().min(0).max(256).optional(),color:z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),lineweight:z.number().int().min(-3).max(211).optional(),lineType:z.string().max(255).optional(),lineTypeScale:z.number().finite().positive().max(1e6).optional(),visible:z.boolean().optional(),font:z.string().max(255).optional(),textStyle:z.string().max(255).optional(),polylineWidth:z.number().finite().min(0).max(1000).optional()});
export const layerCadSchema=z.object({name:z.string().max(255),aci:z.number().int().min(1).max(255).optional(),lineweight:z.number().int().min(-3).max(211).optional(),lineType:z.string().max(255).optional(),trueColor:z.boolean().optional(),frozen:z.boolean().optional()});
export type CadAppearance= z.infer<typeof cadSchema>;

export const dxfLineweights=[-3,-2,-1,0,5,9,13,15,18,20,25,30,35,40,50,53,60,70,80,90,100,106,120,140,158,200,211];
export const nearestDxfLineweight=(n:number)=>dxfLineweights.includes(n)?n:dxfLineweights.filter(v=>v>=0).reduce((best,v)=>Math.abs(v-n)<Math.abs(best-n)?v:best,0);
