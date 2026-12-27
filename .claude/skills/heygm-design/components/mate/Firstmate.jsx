import React from "react";
// The GM: a handheld game console whose pixel screen is its face, drawn flat for a mock-up. The app's own is src/renderer/src/character/cartridge/.
// The console never moves for a state; its face says it. Each row below is dots on a 14 by 10 screen: [x, y, width, height].
const GM_FACES={
  idle:[[3,3,2,3],[9,3,2,3],[5,8,4,1]],
  listening:[[3,2,2,4],[9,2,2,4],[6,8,2,1]],
  working:[[3,4,2,1],[9,4,2,1],[4,7,2,1],[6,7,2,1],[8,7,2,1]]
};
GM_FACES.thinking=GM_FACES.working; // legacy alias — thinking and working are one state
export function Firstmate({state="idle",size=280,style}){
  const face=GM_FACES[state]||GM_FACES.idle,color=state==="working"||state==="thinking"?"#ffc83d":"#fff3d6";
  return <svg viewBox="0 0 48 48" width={size} height={size} role="img" aria-label={"GM — "+state} style={{display:"block",...style}}>
    <rect x="1" y="10" width="46" height="28" rx="8" fill="#a92f38"/>
    <rect x="1" y="9" width="46" height="26" rx="8" fill="#d8434c"/>
    <rect x="12" y="13" width="24" height="18" rx="2" fill="#241019"/>
    <g fill={color}>{face.map(([x,y,w,h])=><rect key={x+"-"+y} x={13.5+x*1.5} y={14.5+y*1.5} width={w*1.5} height={h*1.5}/>)}</g>
    <path d="M4.5 20.5h2v-2h2v2h2v2h-2v2h-2v-2h-2z" fill="#241019"/>
    <circle cx="39.8" cy="23.6" r="1.7" fill="#ffc83d"/><circle cx="43.2" cy="19.8" r="1.7" fill="#fff3d6"/>
  </svg>;
}
