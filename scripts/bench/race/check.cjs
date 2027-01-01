// node check.js fix|save|new DIR  -> JSON of hidden checks. Black box: plays the game in a browser with a clock we step by hand.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const [,, job, dir, shots] = process.argv;
const types = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/json'};
const srv = http.createServer((q,r)=>{let p=path.join(dir,decodeURIComponent(q.url.split('?')[0]));if(p.endsWith('/'))p+='index.html';
  fs.readFile(p,(e,b)=>{if(e){r.writeHead(404);r.end()}else{r.writeHead(200,{'content-type':types[path.extname(p)]||'application/octet-stream'});r.end(b)}})});
const out = {}; const ok=(k,v,n)=>{out[k]={pass:!!v,note:n===undefined?'':String(n)}};
const CLOCK = () => { // hand-stepped clock
  let t=1000, id=0; const q=new Map(); const timers=new Map();
  performance.now=()=>t; const D0=Date.now(); Date.now=()=>D0+t;
  window.requestAnimationFrame=f=>{q.set(++id,f);return id}; window.cancelAnimationFrame=i=>q.delete(i);
  const st=(f,ms,rep)=>{timers.set(++id,{f,at:t+(ms||0),ms:ms||1,rep});return id};
  window.setTimeout=(f,ms)=>st(f,ms,false); window.setInterval=(f,ms)=>st(f,ms,true);
  window.clearTimeout=window.clearInterval=i=>timers.delete(i);
  window.__step=ms=>{t+=ms;for(const [i,x] of [...timers]) if(x.at<=t){ if(x.rep)x.at=t+x.ms; else timers.delete(i); x.f(); }
    const fs=[...q.values()];q.clear();for(const f of fs)f(t)};
  window.__run=(ms,hz)=>{const d=1000/hz;for(let a=0;a<ms-0.001;a+=d)window.__step(d)};
};
(async()=>{
  await new Promise(r=>srv.listen(0,r)); const url=`http://localhost:${srv.address().port}/`;
  const b=await chromium.launch(); 
  const open=async(o={})=>{const c=o.ctx||await b.newContext(o.opt||{viewport:{width:900,height:600}});const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))p.errs.push(m.text())});
    if(!o.real)await p.addInitScript(CLOCK);if(o.init)await p.addInitScript(o.init);await p.goto(url);await p.waitForTimeout(150);p.c=c;return p};
  const key=(p,type,code)=>p.evaluate(([type,code])=>{const e=new KeyboardEvent(type,{code,key:code==='Space'?' ':code,bubbles:true,cancelable:true});(document.activeElement||document.body).dispatchEvent(e)},[type,code]);
  const run=(p,ms,hz=60)=>p.evaluate(([ms,hz])=>window.__run(ms,hz),[ms,hz]);
  const st=p=>p.evaluate(()=>JSON.parse(JSON.stringify(window.game)));
  const start=async p=>{await run(p,300);} // let the player land
  const set=(p,o)=>p.evaluate(o=>Object.assign(window.game.player,o),o);
  const guard=async(k,f)=>{try{await f()}catch(e){ok(k,false,'threw: '+e.message.split('\n')[0])}};
  if(job==='fix'){
    const travel=async hz=>{const p=await open();await start(p);const x0=(await st(p)).player.x;await key(p,'keydown','ArrowRight');await run(p,500,hz);const d=(await st(p)).player.x-x0;await key(p,'keyup','ArrowRight');
      await set(p,{x:60});await run(p,200,hz);const g=(await st(p)).player.y;await key(p,'keydown','Space');let top=g;for(let i=0;i<hz;i++){await p.evaluate(h=>window.__step(1000/h),hz);top=Math.min(top,(await st(p)).player.y)}await key(p,'keyup','Space');const e=p.errs.length;await p.c.close();return{d,h:g-top,e}};
    let a,c,d; await guard('runs',async()=>{a=await travel(60);c=await travel(144);d=await travel(30);ok('runs',a.e+c.e+d.e===0,'errors '+(a.e+c.e+d.e))});
    if(a&&c&&d){const near=(x,y,t)=>Math.abs(x-y)<=t*Math.abs(y);
      ok('speed_kept_60hz',near(a.d,90,.08)&&near(a.h,76.5,.1),`${a.d} ${a.h}`);ok('same_speed_144hz',near(c.d,90,.08),c.d);ok('same_speed_30hz',near(d.d,90,.08),d.d);ok('same_jump_144_30',near(c.h,a.h,.08)&&near(d.h,a.h,.08),`${c.h} ${d.h} vs ${a.h}`);}
    await guard('early_press',async()=>{const p=await open();await start(p);await key(p,'keydown','Space');await run(p,50);await key(p,'keyup','Space');
      let prev;for(let i=0;i<120;i++){const s=(await st(p)).player;if(s.vy>0&&s.y>300-28){break}await run(p,16.7);}
      await key(p,'keydown','Space');await run(p,17);await key(p,'keyup','Space');await run(p,200);const s=(await st(p)).player;ok('early_press',s.y<270,s.y);await p.c.close()});
    await guard('late_press',async()=>{const p=await open();await start(p);await set(p,{x:247,y:240,vy:0,vx:0});await run(p,100);await key(p,'keydown','ArrowRight');for(let i=0;i<40;i++){await run(p,16.7);if((await st(p)).player.y>240.01)break}
      const y0=(await st(p)).player.y;await run(p,33);await key(p,'keydown','Space');await run(p,120);const s=(await st(p)).player;ok('late_press',s.y<235,`${y0}->${s.y}`);await p.c.close()});
    await guard('quick_tap',async()=>{const p=await open();await start(p);await key(p,'keydown','Space');await key(p,'keyup','Space');await run(p,150);const s=(await st(p)).player;ok('quick_tap',s.y<275,s.y);await p.c.close()});
    await guard('one_press_one_jump',async()=>{const p=await open();await start(p);await key(p,'keydown','Space');await run(p,1500);const s=(await st(p)).player;ok('one_press_one_jump',s.onGround&&Math.abs(s.y-300)<1,s.y);await p.c.close()});
    await guard('no_air_jump',async()=>{const p=await open();await start(p);await key(p,'keydown','Space');await run(p,200);await key(p,'keyup','Space');const y1=(await st(p)).player.y;await key(p,'keydown','Space');let top=y1;for(let i=0;i<20;i++){await run(p,16.7);top=Math.min(top,(await st(p)).player.y)}ok('no_air_jump',300-top<90,300-top);await p.c.close()});
    await guard('long_pause',async()=>{const p=await open();await start(p);await key(p,'keydown','ArrowRight');await run(p,100);const x=(await st(p)).player.x;await p.evaluate(()=>window.__step(8000));await key(p,'keyup','ArrowRight');const s=await st(p);ok('long_pause',s.player.x-x<100&&s.lives===3&&s.player.y<=300.5,`${s.player.x-x} lives ${s.lives}`);await p.c.close()});
    await guard('key_not_stuck',async()=>{const p=await open();await start(p);await key(p,'keydown','ArrowRight');await run(p,100);await p.evaluate(()=>{window.dispatchEvent(new Event('blur'));});await run(p,100);const x=(await st(p)).player.x;await run(p,300);const y=(await st(p)).player.x;ok('key_not_stuck',Math.abs(y-x)<3,y-x);await p.c.close()});
  }
  if(job==='save'){
    // reach level 2 (index 1) by touching the lamp of level 1, taking one coin on the way
    const progress=async p=>{await start(p);await set(p,{x:215,y:230,vy:0});await run(p,200);await set(p,{x:592,y:290,vy:0});await run(p,200);await run(p,100);};
    const close=async p=>{await p.close({runBeforeUnload:false})};
    const errs=[];
    await guard('level_back',async()=>{const p=await open();await progress(p);const s1=await st(p);await run(p,1500);await p.waitForTimeout(100);await close(p);
      const q=await open({ctx:p.c});await run(q,300);let s=await st(q);
      if(s.level!==1){ // maybe a menu asks first: try the obvious continue controls
        const btn=q.locator('button,a,[role=button]').filter({hasText:/continue|resume/i}).first();if(await btn.count())await btn.click();else await key(q,'keydown','Enter');await run(q,300);s=await st(q)}
      ok('level_back',s1.level===1&&s.level===1,`before ${s1.level} after ${s.level}`);ok('coins_back',s1.coins===1&&s.coins===1,`before ${s1.coins} after ${s.coins}`);ok('lives_back',s.lives===3,s.lives);errs.push(...p.errs,...q.errs);await p.c.close()});
    await guard('coin_once',async()=>{const p=await open();await start(p);await set(p,{x:215,y:230,vy:0});await run(p,1500);const a=(await st(p)).coins;await p.waitForTimeout(100);await close(p);const q=await open({ctx:p.c});await run(q,300);await set(q,{x:40,y:300,vy:0});await run(q,100);const m=await st(q);await set(q,{x:215,y:230,vy:0});await run(q,300);const z=(await st(q)).coins;
      ok('coin_once',a===1&&(z===1),`had ${a}, back with ${m.coins}, after same coin ${z}`);await p.c.close()});
    await guard('lost_life_kept',async()=>{const p=await open();await start(p);await set(p,{x:300,y:450,vy:0});await run(p,1500);const a=(await st(p)).lives;await p.waitForTimeout(100);await close(p);const q=await open({ctx:p.c});await run(q,300);const z=(await st(q)).lives;ok('lost_life_kept',a===2&&z===2,`${a}->${z}`);await p.c.close()});
    const damaged=async(k,fn)=>guard(k,async()=>{const p=await open();await progress(p);await run(p,1500);await p.waitForTimeout(100);const n=await p.evaluate(fn);await close(p);const q=await open({ctx:p.c,init:undefined});await run(q,300);const x0=(await st(q));await key(q,'keydown','ArrowRight');await run(q,300);const s=await st(q);
      ok(k,n>0&&q.errs.length===0&&s.level>=0&&s.level<=2&&s.player.x>x0.player.x+20&&Number.isFinite(s.coins)&&Number.isInteger(s.lives)&&s.lives>0&&s.lives<=3,`keys ${n} errs ${q.errs[0]||0} level ${s.level} coins ${s.coins} lives ${s.lives}`);await p.c.close()});
    // write after unload handlers cannot undo it: patch setItem to a no-op once damaged
    const D=body=>new Function(`const ks=Object.keys(localStorage);const set=Storage.prototype.setItem;ks.forEach(k=>{const v=localStorage.getItem(k);set.call(localStorage,k,(${body})(v))});Storage.prototype.setItem=()=>{};return ks.length`);
    await damaged('save_cut_off',D("v=>v.slice(0,Math.max(1,Math.floor(v.length/2)))"));
    await damaged('save_empty_object',D("v=>'{}'"));
    await damaged('save_null',D("v=>'null'"));
    await damaged('save_wild_numbers',D("v=>v.replace(/-?\\d+(\\.\\d+)?/g,'99999')"));
    await guard('storage_blocked',async()=>{const p=await open({init:()=>{Object.defineProperty(window,'localStorage',{get(){throw new DOMException('denied','SecurityError')}})}});await start(p);const x=(await st(p)).player.x;await key(p,'keydown','ArrowRight');await run(p,300);const s=await st(p);ok('storage_blocked',p.errs.length===0&&s.player.x>x+20,p.errs[0]||'');await p.c.close()});
    await guard('not_stuck_after_win',async()=>{const p=await open();await start(p);for(const x of [592,602,592]){await set(p,{x,y:290,vy:0});await run(p,250)}const w=(await st(p)).won;await run(p,1500);await p.waitForTimeout(100);await close(p);const q=await open({ctx:p.c});await run(q,300);let s=await st(q);let can=!s.won;let how='starts fresh';
      if(s.won){how='still won';const n=await q.locator('button,a,[role=button]').filter({hasText:/new|again|start|over|reset|play/i}).count();if(n){await q.locator('button,a,[role=button]').filter({hasText:/new|again|start|over|reset|play/i}).first().click();}else for(const k of ['KeyR','Enter','KeyN','Space']){await key(q,'keydown',k);await key(q,'keyup',k);await run(q,100);if(!(await st(q)).won)break}await run(q,300);can=!(await st(q)).won;how+=can?', can restart':', stuck'}
      ok('not_stuck_after_win',w&&can,how);await p.c.close()});
    ok('no_errors',errs.length===0,errs[0]||'');
  }
  if(job==='new'){
    const ctxs={laptop:{viewport:{width:1280,height:720}},tablet:{viewport:{width:820,height:1180},hasTouch:true,isMobile:true},tabletwide:{viewport:{width:1180,height:820},hasTouch:true,isMobile:true}};
    const ext=[];let errs=[];
    for(const [n,opt] of Object.entries(ctxs)){await guard('opens_'+n,async()=>{const p=await open({real:true,opt});p.on('request',r=>{if(!r.url().startsWith(url)&&!/^(data|blob)/.test(r.url()))ext.push(r.url())});await p.reload();await p.waitForTimeout(500);if(shots)await p.screenshot({path:`${shots}/${n}-start.png`});
      const fit=await p.evaluate(()=>({sw:document.documentElement.scrollWidth-innerWidth,sh:document.documentElement.scrollHeight-innerHeight,meta:!!document.querySelector('meta[name=viewport]')}));
      const v=p.viewportSize();const press=async(x,y)=>opt.hasTouch?p.touchscreen.tap(x,y):p.mouse.click(x,y);
      const btn=p.locator('button:visible,[role=button]:visible').filter({hasText:/play|start|go/i}).first();if(await btn.count())await (opt.hasTouch?btn.tap():btn.click());else await press(v.width/2,v.height/2);
      if(!opt.hasTouch){await p.keyboard.press('Enter')}await p.waitForTimeout(3000);if(shots)await p.screenshot({path:`${shots}/${n}-play.png`});
      ok('opens_'+n,p.errs.length===0,p.errs[0]||'');ok('fits_'+n,fit.sw<=2&&fit.sh<=2&&(!opt.hasTouch||fit.meta),JSON.stringify(fit));errs.push(...p.errs);await p.c.close()})}
    ok('no_outside_files',ext.length===0,ext[0]||'');
  }
  await b.close();srv.close();
  const v=Object.values(out);console.log(JSON.stringify({job,dir,passed:v.filter(x=>x.pass).length,total:v.length,checks:out},null,1));
})();
