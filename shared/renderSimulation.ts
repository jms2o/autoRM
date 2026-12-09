/** Illustrative time/material controls, not solar ephemerides or durability analysis. */
const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,Number.isFinite(v)?v:a));
export function dayAt(hour:number){
 const h=clamp(hour,0,24),angle=(h-6)/12*Math.PI,altitude=Math.sin(angle),daylight=Math.max(0,altitude),warmth=1-Math.min(1,daylight*2);
 return {hour:h,angle,altitude,daylight,warmth,ambient:.16+daylight*2.1,sun:daylight*4.2};
}
export function ageAt(years:number){const age=clamp(years,0,50)/50;return {years:age*50,age,roughness:.72+age*.26,staining:age*.48,woodFade:age*.35};}
export function advanceTime(value:number,delta:number,max:number){return ((value+delta)%max+max)%max;}
