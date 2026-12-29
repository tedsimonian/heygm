import React from "react";
const PICTURES={Shift:"M8 2.5 2.8 8H5.5v5h5V8h2.7z",Enter:"M13 3v5.5H3.5M6.5 5.2 3 8.5l3.5 3.3"};
export function KeyCap({children,lit}){
  const cap={display:"inline-flex",alignItems:"center",justifyContent:"center",gap:"0.3em",boxSizing:"border-box",minWidth:"1.75em",height:"1.75em",padding:"0 0.45em",color:"var(--fg-1)",background:lit?"var(--accent-dim)":"var(--bg-3)",border:lit?"1px solid var(--accent)":"1px solid var(--fg-3)",borderBottomWidth:3,borderRadius:"var(--radius-s)"};
  const keys=typeof children==="string"?children.split(/(?<=.)\+(?=.)/):[children];
  return <kbd style={{display:"inline-flex",alignItems:"center",gap:"0.25em",verticalAlign:"middle",whiteSpace:"nowrap",fontFamily:"var(--font-mono)",fontSize:"var(--text-sm)",fontWeight:600,lineHeight:1}}>
    {keys.map((key,i)=><span key={i} style={cap}>{PICTURES[key]&&<svg viewBox="0 0 16 16" width="1em" height="1em" aria-hidden="true"><path d={PICTURES[key]} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round"/></svg>}{key}</span>)}
  </kbd>;
}
