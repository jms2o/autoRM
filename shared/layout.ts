export interface WorkspaceLayout{left:boolean;right:boolean;tools:boolean;}
export const defaultLayout:WorkspaceLayout={left:false,right:true,tools:true};
export function parseLayout(raw:string|null):WorkspaceLayout{try{const value=JSON.parse(raw||'null');return {left:typeof value?.left==='boolean'?value.left:defaultLayout.left,right:typeof value?.right==='boolean'?value.right:defaultLayout.right,tools:typeof value?.tools==='boolean'?value.tools:defaultLayout.tools};}catch{return {...defaultLayout};}}
export function visibleLayout(layout:WorkspaceLayout,focus:boolean):WorkspaceLayout{return focus?{left:false,right:false,tools:false}:layout;}
