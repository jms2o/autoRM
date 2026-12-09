import {useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {dayAt,ageAt,advanceTime} from '../shared/renderSimulation';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {bounds,distance,lerp,openingPose,wallPieces} from '../shared/geometry';
import {wallSlabs,insidePolygon} from '../shared/wallJoin';
import {signedArea} from '../shared/shapeMath';

function surfaceTexture(years=0){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const ctx=canvas.getContext('2d'),image=ctx.createImageData(256,256),age=ageAt(years).age;let seed=173;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){const noise=random(),patch=(Math.sin(x*.085)+Math.sin(y*.044+x*.02)+2)/4,base=247-noise*12-age*(patch*48+Math.pow(y/255,4)*50),i=(y*256+x)*4;image.data[i]=base;image.data[i+1]=base-age*6;image.data[i+2]=base-age*15;image.data[i+3]=255;}
 ctx.putImageData(image,0,0);const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;return texture;
}
export default function View3D({project,levelId,allLevels,renderMode=false}){
 const container=useRef(null),sceneRef=useRef(null),cameraPose=useRef(null);
 const [error,setError]=useState(''),[notice,setNotice]=useState(''),[style,setStyle]=useState('studio'),[wallColor,setWallColor]=useState('#ece9e0'),[resolution,setResolution]=useState(1920),[busy,setBusy]=useState(false);
 const [hour,setHour]=useState(12),[years,setYears]=useState(0),[play,setPlay]=useState(''),[compare,setCompare]=useState(false),[panel,setPanel]=useState(true);
 useEffect(()=>{if(!play||!renderMode||error)return;let last=performance.now();const timer=setInterval(()=>{const now=performance.now(),dt=Math.min((now-last)/1000,.3);last=now;if(play==='day')setHour(h=>advanceTime(h,dt*.8,24));else setYears(y=>advanceTime(y,dt*1.5,50));},100);return()=>clearInterval(timer);},[play,renderMode,error]);
 useEffect(()=>{
  const el=container.current;if(!el)return;setError('');setNotice('');
  let renderer;try{renderer=new THREE.WebGLRenderer({antialias:true});}catch{setError('No se pudo iniciar WebGL. Puedes continuar dibujando en 2D.');return;}
  const scene=new THREE.Scene();scene.background=new THREE.Color('#111b29');
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;el.appendChild(renderer.domElement);
  const camera=new THREE.PerspectiveCamera(40,1,.05,10000),controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.maxPolarAngle=Math.PI/2-.03;
  const visible=project.entities.filter(e=>(allLevels||e.levelId===levelId)&&project.layers.find(l=>l.id===e.layerId)?.visible),visibleLevels=project.levels.filter(l=>allLevels||l.id===levelId);
  const b=bounds(visible.filter(e=>['wall','room','door','window'].includes(e.type)),project.blocks,(project.components||[]).filter(c=>allLevels||c.levelId===levelId)),cx=(b.minX+b.maxX)/2,cy=(b.minY+b.maxY)/2,size=Math.max(b.maxX-b.minX,b.maxY-b.minY,8),lowest=Math.min(...visibleLevels.map(l=>l.elevation));
  const fit=()=>{controls.target.set(cx,lowest+1,-cy);camera.position.set(cx+size*.9,lowest+size*1.1,-cy+size*1.3);controls.update();};fit();
  const pose=cameraPose.current;if(pose&&pose.projectId===project.id&&pose.levelId===levelId&&pose.allLevels===allLevels){camera.position.fromArray(pose.position);controls.target.fromArray(pose.target);controls.update();}
  const ambient=new THREE.HemisphereLight(0xdbeafe,0x526176,2.6);scene.add(ambient);
  const light=new THREE.DirectionalLight(0xffedce,3.2);light.position.set(cx+7,lowest+20,-cy+12);light.target.position.set(cx,lowest,-cy);scene.add(light.target);light.castShadow=true;light.shadow.mapSize.set(2048,2048);light.shadow.bias=-.0001;light.shadow.normalBias=.02;light.shadow.camera.left=-size;light.shadow.camera.right=size;light.shadow.camera.top=size;light.shadow.camera.bottom=-size;scene.add(light);
  const environment=new RoomEnvironment(),pmrem=new THREE.PMREMGenerator(renderer),environmentTarget=pmrem.fromScene(environment,.04);scene.environment=environmentTarget.texture;environment.dispose();pmrem.dispose();
  const materials={wall:new THREE.MeshStandardMaterial({color:'#ece9e0',roughness:.85}),floor:new THREE.MeshStandardMaterial({color:'#a7a395',roughness:.95}),glass:new THREE.MeshPhysicalMaterial({color:'#c8e4ea',transmission:.8,thickness:.045,ior:1.5,roughness:.12,transparent:true,opacity:1}),door:new THREE.MeshStandardMaterial({color:'#bc956c',roughness:.8}),frame:new THREE.MeshStandardMaterial({color:'#314356'}),ground:new THREE.MeshStandardMaterial({color:'#dce2e5',roughness:1})};
  function box(w,h,d,x,y,z,material,angle=0){if(w<=0||h<=0||d<=0)return;const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);mesh.position.set(x,y,z);mesh.rotation.y=angle;mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);}
  const walls=new Map(visible.filter(e=>e.type==='wall').map(w=>[w.id,w]));
  const individualWalls=(ws,elevation)=>{for(const e of ws){const length=distance(e.a,e.b),angle=Math.atan2(e.b.y-e.a.y,e.b.x-e.a.x);for(const p of wallPieces(e,project.entities)){const c=lerp(e.a,e.b,(p.start+p.end)/2/length);box(p.end-p.start,p.top-p.bottom,e.thickness,c.x,elevation+(p.top+p.bottom)/2,-c.y,materials.wall,angle);}}};
  for(const level of visibleLevels){const ws=[...walls.values()].filter(w=>w.levelId===level.id);
   if(!project.joinWalls){individualWalls(ws,level.elevation);continue;}
   try{for(const slab of wallSlabs(ws,project.entities)){
    const outer=slab.loops.filter(p=>signedArea(p)<0).map(p=>({p,area:Math.abs(signedArea(p)),holes:[]}));
    for(const hole of slab.loops.filter(p=>signedArea(p)>0)){const parent=outer.filter(o=>insidePolygon(hole[0],o.p)).sort((a,b)=>a.area-b.area)[0];if(parent)parent.holes.push(hole);}
    for(const group of outer){const shape=new THREE.Shape(group.p.map(p=>new THREE.Vector2(p.x,p.y)));shape.holes=group.holes.map(ps=>new THREE.Path(ps.map(p=>new THREE.Vector2(p.x,p.y))));const geo=new THREE.ExtrudeGeometry(shape,{depth:slab.top-slab.bottom,bevelEnabled:false,steps:1});const mesh=new THREE.Mesh(geo,materials.wall);mesh.rotation.x=-Math.PI/2;mesh.position.y=level.elevation+slab.bottom;mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);}
   }}catch{individualWalls(ws,level.elevation);setNotice('No se pudo unir algún encuentro. Se muestran sus muros individuales.');}
  }
  for(const e of visible){const elevation=project.levels.find(l=>l.id===e.levelId)?.elevation||0;
   if(e.type==='room'){const c=lerp(e.a,e.b,.5);box(Math.abs(e.b.x-e.a.x),.12,Math.abs(e.b.y-e.a.y),c.x,elevation-.06,-c.y,materials.floor);}
   if(e.type==='door'||e.type==='window'){const w=walls.get(e.wallId);if(!w)continue;const p=openingPose(e,w);box(e.width,e.height,.045,p.center.x,elevation+e.sill+e.height/2,-p.center.y,e.type==='window'?materials.glass:materials.door,p.angle);if(e.type==='window')for(const y of [e.sill,e.sill+e.height])box(e.width,.045,w.thickness,p.center.x,elevation+y,-p.center.y,materials.frame,p.angle);}
  }
  for(const c of project.components||[]){if(!allLevels&&c.levelId!==levelId)continue;const elevation=project.levels.find(l=>l.id===c.levelId)?.elevation||0;box(c.width,c.height,c.depth,c.x,elevation+c.z+c.height/2,-c.y,materials.wall,c.angle*Math.PI/180);}
  const grid=new THREE.GridHelper(Math.max(30,Math.ceil(size*2)),Math.max(30,Math.ceil(size*2)),0x344458,0x233246);grid.position.set(cx,lowest-.15,-cy);scene.add(grid);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(size*6,size*6),materials.ground);ground.rotation.x=-Math.PI/2;ground.position.set(cx,lowest-.16,-cy);ground.receiveShadow=true;scene.add(ground);
  const resize=()=>{const w=el.clientWidth,h=el.clientHeight;renderer.setSize(w,h);camera.aspect=w/Math.max(h,1);camera.updateProjectionMatrix();};const observer=new ResizeObserver(resize);observer.observe(el);resize();
  sceneRef.current={scene,camera,renderer,controls,materials,ambient,light,grid,ground,fit,cx,cy,size,lowest,texture:null,textureYear:-1};let animation=0;const draw=()=>{animation=requestAnimationFrame(draw);controls.update();renderer.render(scene,camera);};draw();
  return()=>{cameraPose.current={projectId:project.id,levelId,allLevels,position:camera.position.toArray(),target:controls.target.toArray()};sceneRef.current?.texture?.dispose();environmentTarget.dispose();sceneRef.current=null;cancelAnimationFrame(animation);observer.disconnect();controls.dispose();scene.traverse(obj=>{if(obj.geometry)obj.geometry.dispose();});Object.values(materials).forEach(m=>m.dispose());grid.material.dispose();renderer.dispose();el.removeChild(renderer.domElement);};
 },[project,levelId,allLevels]);
 useEffect(()=>{const s=sceneRef.current;if(!s)return;const simulated=renderMode&&style==='daylight',day=dayAt(hour),age=ageAt(compare?0:years);
  s.materials.wall.color.set(wallColor);s.grid.visible=!renderMode;s.ground.visible=renderMode;
  s.scene.background.set(!renderMode?'#111b29':simulated?new THREE.Color('#10172d').lerp(new THREE.Color('#bfd9ed'),day.daylight):'#e9edf0');
  s.ambient.intensity=simulated?day.ambient:2.6;s.light.intensity=simulated?day.sun:3.2;s.light.color.set(simulated?new THREE.Color('#fff3df').lerp(new THREE.Color('#ff9a51'),day.warmth):'#fff4e1');
  const angle=simulated?day.angle:Math.PI/3;s.light.position.set(s.cx+Math.cos(angle)*s.size*1.5,s.lowest+Math.max(.1,Math.sin(angle))*s.size*2,-s.cy+s.size*.7);s.light.shadow.camera.far=Math.max(100,s.size*8);s.light.shadow.camera.updateProjectionMatrix();
  s.scene.environmentIntensity=simulated?.08+day.daylight*.6:.7;
  const textureYear=renderMode?Math.round(age.years):0;if(s.textureYear!==textureYear){s.texture?.dispose();s.texture=surfaceTexture(textureYear);s.textureYear=textureYear;s.materials.wall.map=s.texture;s.materials.wall.needsUpdate=true;}
  s.materials.wall.roughness=renderMode?age.roughness:.85;s.materials.door.color.set('#bc956c').lerp(new THREE.Color('#8e8980'),renderMode?age.woodFade:0);s.materials.glass.roughness=.12+(renderMode?age.age*.25:0);
 },[project,levelId,allLevels,renderMode,style,wallColor,hour,years,compare]);
 function capture(){const s=sceneRef.current;if(!s||busy)return;setPlay('');setBusy(true);setNotice('');const {renderer,camera}=s,oldSize=renderer.getSize(new THREE.Vector2()),oldRatio=renderer.getPixelRatio(),oldAspect=camera.aspect;try{
  const max=renderer.capabilities.maxTextureSize,w=Math.max(1,Math.floor(Math.min(resolution,max,max*oldAspect))),h=Math.max(1,Math.round(w/oldAspect));renderer.setPixelRatio(1);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.render(s.scene,camera);
  renderer.domElement.toBlob(blob=>{if(sceneRef.current!==s)return;setBusy(false);if(!blob){setNotice('No se pudo crear la imagen. Intenta una resolución menor.');return;}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=project.name.replace(/[^a-zA-Z0-9_-]/g,'_')+'-'+hour.toFixed(1)+'h-'+(compare?0:years).toFixed(0)+'anios.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);setNotice('Imagen PNG generada desde la cámara actual.');},'image/png');
 }catch{setBusy(false);setNotice('No se pudo generar el render. Intenta una resolución menor.');}finally{renderer.setPixelRatio(oldRatio);renderer.setSize(oldSize.x,oldSize.y,false);camera.aspect=oldAspect;camera.updateProjectionMatrix();}}
 return <div className="view3d" ref={container}>{error&&<div className="canvas-note">{error}</div>}{renderMode&&!error&&<button className="render-toggle" onClick={()=>setPanel(p=>!p)}>{panel?'Ocultar controles':'Mostrar controles'}</button>}{renderMode&&!error&&panel&&<div className="render-panel"><strong>Render · Luz y tiempo</strong><p>Materiales, reflejos y sombras desde tu cámara.</p><label>Iluminación<select value={style} onChange={e=>{setStyle(e.target.value);setPlay('');}}><option value="studio">Estudio</option><option value="daylight">Paso del día</option></select></label>{style==='daylight'&&<><label>Hora del día · {String(Math.floor(hour)).padStart(2,'0')}:{String(Math.floor(hour%1*60)).padStart(2,'0')}<input aria-label="Hora del día" type="range" min="0" max="24" step=".05" value={hour} onChange={e=>{setPlay('');setHour(Number(e.target.value));}}/></label><button onClick={()=>setPlay(play==='day'?'':'day')}>{play==='day'?'Pausar día':'Reproducir día'}</button></>}
 <label>Años transcurridos · {Math.floor(years)}<input aria-label="Años transcurridos" type="range" min="0" max="50" step="1" value={years} onChange={e=>{setPlay('');setCompare(false);setYears(Number(e.target.value));}}/></label><button onClick={()=>{setCompare(false);setPlay(play==='years'?'':'years');}}>{play==='years'?'Pausar años':'Reproducir años'}</button><button aria-pressed={compare} onClick={()=>{setPlay('');setCompare(c=>!c);}}>{compare?'Volver al envejecido':'Comparar con recién construido'}</button>
 <label>Color de muros<input type="color" value={wallColor} onChange={e=>setWallColor(e.target.value)}/></label><label>Ancho de imagen<select value={resolution} onChange={e=>setResolution(Number(e.target.value))}><option value={1280}>1280 px</option><option value={1920}>1920 px</option><option value={3840}>3840 px</option></select></label><button onClick={capture} disabled={busy}>{busy?'Generando…':'Renderizar PNG'}</button><button onClick={()=>sceneRef.current?.fit()}>Encuadrar modelo</button><small>Envejecimiento artístico de materiales; no predice deterioro estructural. El día es ilustrativo, sin ubicación ni fecha solar. La vista WebGL no es un render fotorrealista de producción. Los símbolos 2D no se convierten en sólidos.</small>{notice&&<p role="status">{notice}</p>}</div>}<div className="view3d-hint">Arrastra para orbitar · Rueda para acercar · Botón derecho para desplazar</div></div>;
}
