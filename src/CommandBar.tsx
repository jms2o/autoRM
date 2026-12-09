import {useState,type RefObject} from 'react';
import {ChevronRight,CornerDownRight,History,HelpCircle} from 'lucide-react';
import {suggestCommands} from '../shared/commands';
export function CommandBar({inputRef,message,toolLabel,onExecute,onCancel,onHelp}:{inputRef:RefObject<HTMLInputElement|null>;message:string;toolLabel:string;onExecute:(s:string)=>void;onCancel:()=>void;onHelp:()=>void}){
 const [value,setValue]=useState(''),[history,setHistory]=useState<string[]>([]),[historyIndex,setHistoryIndex]=useState(-1),[draft,setDraft]=useState(''),[focused,setFocused]=useState(false),[choice,setChoice]=useState(0),[showHistory,setShowHistory]=useState(false);
 const suggestions=focused&&historyIndex===-1?suggestCommands(value):[];
 function submit(text:string){if(text.trim()){setHistory(h=>[text.trim(),...h].slice(0,50));}onExecute(text);setValue('');setHistoryIndex(-1);setChoice(0);}
 function recall(direction:number){if(!history.length)return;if(historyIndex===-1)setDraft(value);const index=Math.min(history.length-1,Math.max(-1,historyIndex+direction));setHistoryIndex(index);setValue(index<0?draft:history[index]);}
 return <div className="command-area"><div className="command-meta"><span className="active-command">{toolLabel}</span><div className="command-message" role="status"><ChevronRight size={13}/>{message}</div><button type="button" className="command-icon" title="Historial de comandos" aria-label="Historial de comandos" aria-expanded={showHistory} onClick={()=>setShowHistory(s=>!s)}><History size={16}/></button><button type="button" className="command-icon" title="Lista de comandos" aria-label="Lista de comandos" onClick={onHelp}><HelpCircle size={16}/></button></div>
 {showHistory&&<div className="command-history" aria-label="Comandos recientes">{history.length?history.slice(0,12).reverse().map((s,i)=><button type="button" key={i} onClick={()=>{setValue(s);setHistoryIndex(-1);inputRef.current?.focus();}}><span>›</span>{s}</button>):<p>Todavía no hay comandos. Prueba LINE, WALL o HELP.</p>}</div>}
 <form onSubmit={e=>{e.preventDefault();submit(value);}}><span><CornerDownRight size={16}/></span><input ref={inputRef} role="combobox" aria-label="Comando o coordenadas" aria-autocomplete="list" aria-expanded={suggestions.length>0} aria-controls={suggestions.length?'command-suggestions':undefined} aria-activedescendant={suggestions.length?`cmd-suggestion-${Math.min(choice,suggestions.length-1)}`:undefined} value={value} onChange={e=>{setValue(e.target.value);setHistoryIndex(-1);setChoice(0);}} onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} onKeyDown={e=>{
  if(e.key==='Escape'){e.preventDefault();setValue('');setHistoryIndex(-1);onCancel();inputRef.current?.blur();}
  if(e.key==='Tab'&&suggestions.length){e.preventDefault();setValue(suggestions[choice%suggestions.length].name);setChoice(0);}
  if(e.key==='ArrowUp'){e.preventDefault();if(suggestions.length){setChoice(i=>(i+suggestions.length-1)%suggestions.length);}else recall(1);}
  if(e.key==='ArrowDown'){e.preventDefault();if(suggestions.length){setChoice(i=>(i+1)%suggestions.length);}else recall(-1);}
  if(e.key==='Enter'&&suggestions.length&&!suggestions.some(s=>[s.name,...s.aliases].some(n=>n.toLowerCase()===value.toLowerCase()))){e.preventDefault();submit(suggestions[choice%suggestions.length].name);}
 }} placeholder="Comando: LINE, WALL, COPY… o coordenadas 0,0" autoComplete="off" spellCheck={false}/><kbd>ENTER</kbd></form>
 {suggestions.length>0&&<div id="command-suggestions" role="listbox" className="command-suggestions">{suggestions.map((c,i)=><button type="button" role="option" id={`cmd-suggestion-${i}`} aria-selected={choice%suggestions.length===i} key={c.name} onPointerDown={e=>{e.preventDefault();submit(c.name);inputRef.current?.focus();}}><b>{c.name}</b><span>{c.label}</span><small>{c.aliases.slice(0,2).join(' / ')}</small></button>)}<div className="suggestion-footer">Tab completa · Enter ejecuta · ↑ ↓ selecciona</div></div>}
 </div>;
}
