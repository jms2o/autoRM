import type {Point} from './model';
export type DrawingTool='sectionLine'|'polygonRoom'|'polygonSlab'|'hole'|'grips'|'select'|'pan'|'wall'|'door'|'window'|'room'|'line'|'circle'|'dimension'|'text'|'move'|'copy'|'trim'|'extend'|'offset'|'rotate'|'mirror'|'scale'|'polyline'|'arc'|'hatch'|'fillet'|'insert';
export type Action='erase'|'undo'|'redo'|'zoom'|'save'|'open'|'new'|'export'|'help'|'grid'|'ortho'|'polar'|'snap'|'focus'|'panels'|'view2d'|'view3d'|'all'|'finish'|'close'|'block'|'insert'|'explode'|'walljoin'|'render'|'coords'|'plotscale';
export interface CommandDefinition{name:string;aliases:string[];label:string;description:string;tool?:DrawingTool;action?:Action;usage?:string;}
export const commandCatalog:CommandDefinition[]=[
 {name:'SECTIONLINE',aliases:['CUTLINE','LINEACORTE'],label:'Línea de corte',description:'Marca A y B en planta para guardar un corte. Edita extremos con mouse, dirección y profundidad en Cortes / fachadas.',tool:'sectionLine'},
 {name:'ROOMPOLY',aliases:['RP','ESPACIOPOL'],label:'Espacio poligonal',description:'Marca vértices o escribe X,Y; termina con Enter. Contorno cerrado, editable con G y Propiedades.',tool:'polygonRoom'},
 {name:'SLABPOLY',aliases:['SP','LOSAPOL'],label:'Losa poligonal',description:'Dibuja una losa horizontal con vértices. Enter cierra; edita espesor y elevación en Propiedades.',tool:'polygonSlab'},
 {name:'HOLE',aliases:['HUECO'],label:'Hueco',description:'Selecciona un espacio o losa poligonal; marca el hueco interior y termina con Enter. Debe quedar dentro sin contactos.',tool:'hole'},
 {name:'GRIPS',aliases:['G','EDITAR','PINZAS'],label:'Edición dinámica',description:'Selecciona un objeto y arrastra los controles. Azul: puntos; ámbar: medidas, arrastra arriba/abajo. Esc cancela.',tool:'grips'},
 {name:'WALLJOIN',aliases:['UNIRMUROS'],label:'Unir muros',description:'Alterna la unión geométrica de encuentros en L, T y cruz. Los tramos siguen siendo editables.',action:'walljoin',usage:'WALLJOIN ON · WALLJOIN OFF'},
 {name:'RENDER',aliases:['RENDERIZAR'],label:'Render 3D',description:'Abre la vista con materiales y sombras para exportar la cámara actual a PNG.',action:'render'},
 {name:'COORDS',aliases:['COORDENADAS'],label:'Coordenadas',description:'Muestra la entrada de coordenadas absolutas, relativas y polares.',action:'coords'},
 {name:'PLOTSCALE',aliases:['ESCALAIMPRESION'],label:'Escala de impresión',description:'Establece la escala del SVG y PDF. El modelo permanece a tamaño real en metros.',action:'plotscale',usage:'PLOTSCALE 100 · PLOTSCALE 1:50'},
 {name:'PLINE',aliases:['PL','POLILINEA','POLILÍNEA'],label:'Polilínea',description:'Marca vértices. Enter o FINISH guarda una polilínea abierta; CLOSE la cierra. Esc descarta el trazo pendiente.',tool:'polyline'},
 {name:'ARC',aliases:['A','ARCO'],label:'Arco',description:'Indica inicio, punto intermedio y final. Los tres puntos no deben estar alineados.',tool:'arc'},
 {name:'HATCH',aliases:['HA','SOMBREADO'],label:'Sombreado',description:'Pulsa una polilínea cerrada o espacio; también puedes marcar vértices sobre un área vacía y terminar con Enter.',tool:'hatch'},
 {name:'FILLET',aliases:['F','EMPALME'],label:'Empalme',description:'Indica el radio y pulsa dos líneas por los lados que conservarás. No modifica muros.',tool:'fillet',usage:'FILLET 0.25 · primera línea · segunda línea'},
 {name:'BLOCK',aliases:['B','BLOQUE'],label:'Crear bloque',description:'Convierte la selección de dibujo 2D en un bloque reutilizable del proyecto.',action:'block'},
 {name:'INSERT',aliases:['I','INSERTAR'],label:'Insertar bloque',description:'Abre la biblioteca para elegir un bloque, su escala y giro.',action:'insert'},
 {name:'EXPLODE',aliases:['X','DESCOMPONER'],label:'Descomponer',description:'Descompone los bloques o polilíneas seleccionados en objetos editables.',action:'explode'},
 {name:'TRIM',aliases:['TR','RECORTAR'],label:'Recortar',description:'Quita el tramo pulsado de una línea o muro entre límites. Sin selección, usa todos los límites visibles.',tool:'trim'},
 {name:'EXTEND',aliases:['EX','EXTENDER'],label:'Extender',description:'Prolonga el extremo pulsado de una línea o muro hasta el límite más próximo.',tool:'extend'},
 {name:'OFFSET',aliases:['O','DESFASE'],label:'Desfase',description:'Indica distancia, elige una línea, muro o círculo y pulsa el lado. Los muros nuevos no copian aberturas.',tool:'offset',usage:'OFFSET 0.20 · objeto · punto del lado'},
 {name:'ROTATE',aliases:['RO','GIRAR'],label:'Girar',description:'Selecciona objetos, marca el centro y escribe grados o un punto de dirección desde el eje X.',tool:'rotate',usage:'ROTATE · centro · 90'},
 {name:'MIRROR',aliases:['MI','ESPEJO'],label:'Espejo',description:'Crea una copia reflejada de la selección mediante dos puntos de eje. Conserva los originales.',tool:'mirror',usage:'MIRROR · primer punto · segundo punto'},
 {name:'SCALE',aliases:['SC','ESCALAR'],label:'Escalar',description:'Selecciona objetos, marca la base y escribe el factor. Escala la planta y espesores; conserva alturas.',tool:'scale',usage:'SCALE · base · 1.5'},
 {name:'LINE',aliases:['L','LINEA','LÍNEA'],label:'Línea',description:'Traza segmentos por puntos o coordenadas.',tool:'line'},
 {name:'WALL',aliases:['W','MURO'],label:'Muro',description:'Dibuja muros con espesor y altura.',tool:'wall'},
 {name:'DOOR',aliases:['D','PUERTA'],label:'Puerta',description:'Coloca una puerta sobre un muro.',tool:'door'},
 {name:'WINDOW',aliases:['N','VENTANA'],label:'Ventana',description:'Coloca una ventana sobre un muro.',tool:'window'},
 {name:'CIRCLE',aliases:['C','CIRCULO','CÍRCULO'],label:'Círculo',description:'Indica centro y radio, por punto o número.',tool:'circle'},
 {name:'ROOM',aliases:['R','ESPACIO'],label:'Espacio',description:'Delimita un espacio rectangular con dos esquinas.',tool:'room'},
 {name:'DIM',aliases:['Q','COTA','DIMENSION'],label:'Cota',description:'Acota la distancia entre dos puntos.',tool:'dimension'},
 {name:'TEXT',aliases:['T','TEXTO'],label:'Texto',description:'Inserta una anotación.',tool:'text'},
 {name:'MOVE',aliases:['M','MOVER'],label:'Mover',description:'Selecciona objetos y marca origen y destino.',tool:'move'},
 {name:'COPY',aliases:['CO','COPIAR'],label:'Copiar',description:'Copia la selección indicando origen y destino.',tool:'copy'},
 {name:'SELECT',aliases:['V','SELECCIONAR'],label:'Seleccionar',description:'Selecciona objetos. Shift añade a la selección.',tool:'select'},
 {name:'PAN',aliases:['H','DESPLAZAR'],label:'Desplazar vista',description:'Arrastra para recorrer el plano.',tool:'pan'},
 {name:'ERASE',aliases:['E','DELETE','BORRAR'],label:'Borrar',description:'Elimina la selección y aberturas dependientes.',action:'erase'},
 {name:'UNDO',aliases:['U','DESHACER'],label:'Deshacer',description:'Revierte la última modificación.',action:'undo'},
 {name:'REDO',aliases:['REHACER'],label:'Rehacer',description:'Repite la modificación deshecha.',action:'redo'},
 {name:'ZOOM',aliases:['Z','FIT','AJUSTAR'],label:'Zoom',description:'Ajusta el plano o cambia el acercamiento.',action:'zoom',usage:'ZOOM E · ZOOM + · ZOOM - · ZOOM 1.5'},
 {name:'SAVE',aliases:['QS','QSAVE','GUARDAR'],label:'Guardar versión',description:'Crea un punto de avance del proyecto.',action:'save'},
 {name:'OPEN',aliases:['ABRIR'],label:'Abrir proyecto',description:'Abre el explorador de proyectos.',action:'open'},
 {name:'NEW',aliases:['NUEVO'],label:'Nuevo proyecto',description:'Abre el formulario para crear un proyecto.',action:'new'},
 {name:'EXPORT',aliases:['EXPORTAR'],label:'Exportar',description:'Proyecto editable, SVG, DXF o impresión.',action:'export'},
 {name:'GRID',aliases:['REJILLA'],label:'Rejilla',description:'Alterna el ajuste a rejilla de 0.10 m.',action:'grid',usage:'GRID · GRID ON · GRID OFF'},
 {name:'ORTHO',aliases:['ORTO'],label:'Orto',description:'Alterna el trazado horizontal o vertical.',action:'ortho',usage:'ORTHO · ORTHO ON · ORTHO OFF'},
 {name:'POLAR',aliases:['RASTREOPOLAR'],label:'Rastreo polar',description:'Guía el cursor por ángulos configurables. F10 alterna; Orto tiene prioridad.',action:'polar',usage:'POLAR ON · POLAR OFF · POLAR 30 · POLAR 45'},
 {name:'OSNAP',aliases:['SNAP','REF','REFERENCIAS'],label:'Referencias',description:'Activa o desactiva referencias a objetos.',action:'snap',usage:'OSNAP · OSNAP ON · OSNAP OFF'},
 {name:'CLEANSCREEN',aliases:['FOCUS','AMPLIAR'],label:'Dibujo ampliado',description:'Oculta paneles y menús; repite para restaurarlos.',action:'focus'},
 {name:'PANELS',aliases:['PANELES'],label:'Paneles',description:'Muestra todos o alterna un panel.',action:'panels',usage:'PANELS · PANELS LEFT · PANELS RIGHT · PANELS TOOLS'},
 {name:'2D',aliases:['PLANTA'],label:'Planta 2D',description:'Regresa a la edición del plano.',action:'view2d'},
 {name:'3D',aliases:['MODELO'],label:'Modelo 3D',description:'Muestra el modelo arquitectónico.',action:'view3d'},
 {name:'SELECTALL',aliases:['ALL','TODO'],label:'Seleccionar todo',description:'Selecciona objetos visibles y desbloqueados del nivel.',action:'all'},
 {name:'FINISH',aliases:['END','FIN','TERMINAR'],label:'Terminar trazo',description:'Termina el comando de dibujo activo.',action:'finish'},
 {name:'CLOSE',aliases:['CERRAR'],label:'Cerrar contorno',description:'Cierra una cadena de líneas o muros al primer punto.',action:'close'},
 {name:'HELP',aliases:['?','AYUDA','COMANDOS'],label:'Ayuda de comandos',description:'Abre la lista de comandos disponibles.',action:'help'}
];
const normalize=(v:string)=>v.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/^_/,'');
export function resolveCommand(input:string){const [name,...args]=input.trim().split(/\s+/);const key=normalize(name||'');const definition=commandCatalog.find(c=>[c.name,...c.aliases].some(n=>normalize(n)===key));return definition?{definition,args}:null;}
export function suggestCommands(input:string){const q=normalize(input.trim());if(!q||/[,@<\s]/.test(q)||/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(q))return [];return commandCatalog.filter(c=>[c.name,...c.aliases,c.label].some(s=>normalize(s).startsWith(q))).sort((a,b)=>Number(b.name===q)-Number(a.name===q)).slice(0,6);}
export function parseToggle(args:string[],current:boolean){if(!args.length)return !current;if(args.length!==1)throw new Error('Usa ON u OFF.');const value=normalize(args[0]);if(['ON','SI','1'].includes(value))return true;if(['OFF','NO','0'].includes(value))return false;throw new Error('Usa ON u OFF.');}
const number='[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)';
export function parsePointInput(input:string,anchor:Point|null,cursor:Point|null):Point{
 const raw=input.trim();const xy=raw.match(new RegExp(`^(@)?\\s*(${number})\\s*,\\s*(${number})$`));
 const polar=raw.match(new RegExp(`^@\\s*(${number})\\s*<\\s*(${number})$`));
 const scalar=new RegExp(`^${number}$`).test(raw);
 let p:Point;
 if(xy){if(xy[1]&&!anchor)throw new Error('Define primero el punto inicial.');p={x:Number(xy[2])+(xy[1]?anchor!.x:0),y:Number(xy[3])+(xy[1]?anchor!.y:0)};}
 else if(polar){if(!anchor)throw new Error('Define primero el punto inicial.');const len=Number(polar[1]),angle=Number(polar[2])*Math.PI/180;p={x:anchor.x+len*Math.cos(angle),y:anchor.y+len*Math.sin(angle)};}
 else if(scalar){if(!anchor)throw new Error('Define primero el punto inicial.');const len=Number(raw);if(!(len>0))throw new Error('La distancia o el radio debe ser mayor que cero.');const angle=cursor&&Math.hypot(cursor.x-anchor.x,cursor.y-anchor.y)>.0001?Math.atan2(cursor.y-anchor.y,cursor.x-anchor.x):0;p={x:anchor.x+len*Math.cos(angle),y:anchor.y+len*Math.sin(angle)};}
 else throw new Error('Comando desconocido. Usa HELP, x,y, @dx,dy o @distancia<ángulo.');
 if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||Math.abs(p.x)>100000||Math.abs(p.y)>100000)throw new Error('Coordenadas fuera del rango permitido.');
 return p;
}
