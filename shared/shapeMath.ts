import type {Point} from './model';
export const degrees=(a:number)=>((a%360)+360)%360;
export function arcPoint(center:Point,radius:number,angle:number):Point{const r=angle*Math.PI/180;return {x:center.x+radius*Math.cos(r),y:center.y+radius*Math.sin(r)};}
export function onArc(angle:number,start:number,sweep:number){return sweep>0?degrees(angle-start)<=sweep+1e-7:degrees(start-angle)<=-sweep+1e-7;}
export function arcPoints(e:{center:Point;radius:number;startAngle:number;sweep:number}){return [e.startAngle,e.startAngle+e.sweep,...[0,90,180,270].filter(a=>onArc(a,e.startAngle,e.sweep))].map(a=>arcPoint(e.center,e.radius,a));}
export function arcPath(e:{center:Point;radius:number;startAngle:number;sweep:number}){const a=arcPoint(e.center,e.radius,e.startAngle),b=arcPoint(e.center,e.radius,e.startAngle+e.sweep);return `M ${a.x} ${a.y} A ${e.radius} ${e.radius} 0 ${Math.abs(e.sweep)>180?1:0} ${e.sweep>0?1:0} ${b.x} ${b.y}`;}
export function arcThrough(a:Point,m:Point,b:Point){
 const u={x:m.x-a.x,y:m.y-a.y},v={x:b.x-a.x,y:b.y-a.y},cross=u.x*v.y-u.y*v.x,scale=Math.hypot(u.x,u.y)*Math.hypot(v.x,v.y);
 if(scale<1e-8||Math.abs(cross)<1e-8*scale)throw new Error('Los tres puntos del arco deben ser distintos y no estar alineados.');
 const u2=u.x*u.x+u.y*u.y,v2=v.x*v.x+v.y*v.y,center={x:a.x+(u2*v.y-v2*u.y)/(2*cross),y:a.y+(u.x*v2-v.x*u2)/(2*cross)};
 const radius=Math.hypot(a.x-center.x,a.y-center.y),angle=(p:Point)=>degrees(Math.atan2(p.y-center.y,p.x-center.x)*180/Math.PI);
 const startAngle=angle(a),ccw=degrees(angle(b)-startAngle),sweep=degrees(angle(m)-startAngle)<ccw?ccw:ccw-360;
 if(radius>10000||Math.abs(sweep)<.001)throw new Error('El arco resultante está fuera del rango permitido.');
 return {center,radius,startAngle,sweep};
}
export function signedArea(points:Point[]){const origin=points[0];return points.reduce((sum,p,i)=>{const q=points[(i+1)%points.length];return sum+(p.x-origin.x)*(q.y-origin.y)-(q.x-origin.x)*(p.y-origin.y);},0)/2;}
const orientation=(a:Point,b:Point,c:Point)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
export function intersects(a:Point,b:Point,c:Point,d:Point){
 const o1=orientation(a,b,c),o2=orientation(a,b,d),o3=orientation(c,d,a),o4=orientation(c,d,b),eps=1e-9;
 const within=(p:Point,a:Point,b:Point)=>p.x>=Math.min(a.x,b.x)-eps&&p.x<=Math.max(a.x,b.x)+eps&&p.y>=Math.min(a.y,b.y)-eps&&p.y<=Math.max(a.y,b.y)+eps;
 if(Math.abs(o1)<eps&&within(c,a,b)||Math.abs(o2)<eps&&within(d,a,b)||Math.abs(o3)<eps&&within(a,c,d)||Math.abs(o4)<eps&&within(b,c,d))return true;
 return (o1>0)!==(o2>0)&&(o3>0)!==(o4>0);
}
export function validPolygon(points:Point[]){
 if(points.length<3||Math.abs(signedArea(points))<.0001)return false;
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length];if(Math.hypot(b.x-a.x,b.y-a.y)<.001)return false;
  for(let j=i+1;j<points.length;j++){if(j===i+1||i===0&&j===points.length-1)continue;if(intersects(a,b,points[j],points[(j+1)%points.length]))return false;}
 }
 return true;
}
export function triangulate(points:Point[]):Point[][]{
 const vertices=points.map(p=>({...p}));if(signedArea(vertices)<0)vertices.reverse();const triangles:Point[][]=[];
 while(vertices.length>3){let found=false;
  for(let i=0;i<vertices.length;i++){
   const a=vertices[(i+vertices.length-1)%vertices.length],b=vertices[i],c=vertices[(i+1)%vertices.length],area=orientation(a,b,c);
   if(Math.abs(area)<1e-10){vertices.splice(i,1);found=true;break;}if(area<0)continue;
   if(vertices.some(p=>p!==a&&p!==b&&p!==c&&orientation(a,b,p)>=-1e-10&&orientation(b,c,p)>=-1e-10&&orientation(c,a,p)>=-1e-10))continue;
   triangles.push([a,b,c]);vertices.splice(i,1);found=true;break;
  }
  if(!found)throw new Error('No se pudo convertir el contorno sólido. Revisa sus vértices.');
 }
 if(vertices.length===3)triangles.push(vertices);return triangles;
}
/** Clip hatch strokes to a simple polygon, pairing even/odd intersections. */
export function hatchStrokes(points:Point[],spacing:number,angle:number,cross=false,limit=5000):[Point,Point][]{
 const strokes:[Point,Point][]=[];
 for(const degrees of cross?[angle,angle+90]:[angle]){
  const a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a),origin=points[0];
  const ps=points.map(p=>({x:(p.x-origin.x)*c+(p.y-origin.y)*s,y:-(p.x-origin.x)*s+(p.y-origin.y)*c}));
  const low=Math.min(...ps.map(p=>p.y)),high=Math.max(...ps.map(p=>p.y));
  if((high-low)/spacing>limit)throw new Error('Sombreado demasiado denso. Aumenta la separación de las líneas.');
  for(let k=Math.ceil(low/spacing);k*spacing<high-1e-9;k++){
   const y=k*spacing,hits:number[]=[];
   ps.forEach((p,i)=>{const q=ps[(i+1)%ps.length];if((p.y<=y&&q.y>y)||(q.y<=y&&p.y>y))hits.push(p.x+(q.x-p.x)*(y-p.y)/(q.y-p.y));});hits.sort((a,b)=>a-b);
   for(let i=0;i+1<hits.length;i+=2){const toWorld=(x:number)=>({x:origin.x+x*c-y*s,y:origin.y+x*s+y*c});strokes.push([toWorld(hits[i]),toWorld(hits[i+1])]);if(strokes.length>limit)throw new Error('Sombreado demasiado denso. Aumenta la separación.');}
  }
 }
 return strokes;
}
