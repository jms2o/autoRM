import type {Project,Entity} from './model';
import type {CadAppearance} from './cadSchema';
import palette from './aciColors.json';
export const aciColor=(n:number)=>palette[Math.abs(n)]||'#ffffff';
export function cadColor(cad:CadAppearance|undefined,layer:Project['layers'][number]|undefined,print=false){if(cad?.color)return cad.color;if(cad?.aci===7||((cad?.aci===undefined||cad.aci===256||cad.aci===0)&&layer?.cad?.aci===7&&!layer.cad.trueColor))return print?'#000000':'#ffffff';return cad?.aci&&cad.aci!==256?aciColor(cad.aci):layer?.color||'#c6d3e1';}
export function cadLineweight(cad:CadAppearance|undefined,layer:Project['layers'][number]|undefined){let n=cad?.lineweight;if(n===undefined||n<0)n=layer?.cad?.lineweight;return n===undefined||n<0?.25:n/100;}
export function cadDash(p:Project,cad:CadAppearance|undefined,layer:Project['layers'][number]|undefined){const name=cad?.lineType&&cad.lineType!=='BYLAYER'?cad.lineType:layer?.cad?.lineType;const pattern=p.cadLineTypes?.find(t=>t.name===name)?.pattern||[];return pattern.map(n=>Math.max(Math.abs(n),.00005)*(cad?.lineTypeScale??1)).join(' ');}
