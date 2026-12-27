import React from "react";
// A crewmate: a game cartridge, drawn flat and still for a mock-up. The app's own is src/renderer/src/character/cartridge/.
// Its label says its state twice, in color and in shape: a play mark in --wire-hot while it works, two rest bars in --wire-accent while it rests.
export function Crewmate({status="idle",size=28,style}){
  const working=status==="working",light=working?"var(--wire-hot)":"var(--wire-accent)";
  return <svg viewBox="0 0 28 28" width={size} height={size} role="img" aria-label={"Crewmate — "+status} style={{display:"block",...style}}>
    <path d="M6 3h13l3 3v19H6z" fill="var(--bg-3)" stroke="var(--fg-3)" strokeLinejoin="round"/>
    <rect x="9" y="9" width="10" height="9" rx="1" fill="#241019"/>
    {working?<path d="M12.5 11v5l4-2.5z" fill={light}/>:<path d="M12 11.5h1.5v4H12zM14.5 11.5H16v4h-1.5z" fill={light}/>}
    <path d="M9 22v3M12 22v3M15 22v3M18 22v3" stroke={light} strokeWidth="1.4"/>
  </svg>;
}
