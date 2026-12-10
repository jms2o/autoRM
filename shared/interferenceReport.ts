import {z} from 'zod';
import type {Project} from './model';
const vec=z.object({x:z.number().finite(),y:z.number().finite(),z:z.number().finite()}),box=z.object({min:vec,max:vec});
export const reviewKinds=['wall','door','window','slab','polygonSlab','column','beam','foundation','stair','ramp','roof','furniture'] as const;
export const reviewLabels:Record<typeof reviewKinds[number],string>={wall:'Muros',door:'Puertas',window:'Ventanas',slab:'Losas rectangulares',polygonSlab:'Losas poligonales',column:'Columnas',beam:'Vigas',foundation:'Zapatas',stair:'Escaleras',ramp:'Rampas',roof:'Cubiertas',furniture:'Muebles / obstáculos'};
export const categoryLabels={intersection:'Intersección física',clearance:'Holgura insuficiente',sweep:'Barrido de puerta'};
export const reviewOptionsSchema=z.object({distance:z.number().finite().min(.001).max(10),sweepAngle:z.number().finite().min(1).max(90),includeHidden:z.boolean(),levelIds:z.array(z.string()).max(100),kinds:z.array(z.enum(reviewKinds)).min(1).max(12),categories:z.array(z.enum(['intersection','clearance','sweep'])).min(1).max(3)});
export type ReviewOptions=z.infer<typeof reviewOptionsSchema>;
export const defaultReviewOptions=():ReviewOptions=>({distance:.05,sweepAngle:90,includeHidden:false,levelIds:[],kinds:[...reviewKinds],categories:['intersection','clearance','sweep']});
const object=z.object({id:z.string(),name:z.string(),kind:z.enum(reviewKinds),levelId:z.string(),levelName:z.string(),box});
const issue=z.object({id:z.string(),category:z.enum(['intersection','clearance','sweep']),a:object,b:object,point:vec,value:z.number().finite().nonnegative(),measure:z.string(),reason:z.string(),angle:z.number().optional()});
export const interferenceReportSchema=z.object({format:z.literal('trazo-interferences-v1'),projectId:z.string(),projectName:z.string(),sourceHash:z.string().regex(/^[a-f0-9]{64}$/),createdAt:z.string(),options:reviewOptionsSchema,complete:z.boolean(),issues:z.array(issue).max(2000),unresolved:z.array(z.object({ids:z.array(z.string()),reason:z.string()})).max(2001),ignored:z.object({nonSolids:z.number(),hidden:z.number(),expectedPairs:z.number()}),stats:z.object({objects:z.number(),pieces:z.number(),candidates:z.number(),tested:z.number(),sweepPoses:z.number(),milliseconds:z.number()})});
export type InterferenceReport=z.infer<typeof interferenceReportSchema>;
export type InterferenceIssue=z.infer<typeof issue>;
export type ReviewObject=z.infer<typeof object>;
export async function projectFingerprint(p:Project){const bytes=new TextEncoder().encode(JSON.stringify(p)),digest=await crypto.subtle.digest('SHA-256',bytes);return [...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,'0')).join('');}
export const reportMatches=(report:InterferenceReport,hash:string,options:ReviewOptions)=>report.sourceHash===hash&&JSON.stringify(report.options)===JSON.stringify(options);
