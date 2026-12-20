'use strict';
const el=id=>document.getElementById(id);
const stage=el('stage'), keys=el('keys'), sheet=el('sheet'), pad=el('pad');
const restoreContext=graphics.prepare();
const player=window.RufflePlayer.newest().createPlayer();
stage.append(player);
const game=player.ruffle();
let chosen='', ready=false, pendingPause=false, mode='', muted=localStorage.getItem('muted')==='yes';
function rect(node,x,y,w,h=w){
  const v=[x,y,w,h].map(n=>Math.round(n)+'px');
  Object.assign(node.style,{left:v[0],top:v[1],width:v[2],height:v[3]});
}
function layout(){
  const W=innerWidth,H=innerHeight,ratio=432/330;
  const wide=W/H>=1.45, edge=Math.max(7,Math.min(13,W*.015)), tool=Math.min(52,Math.max(42,Math.min(W,H)*.075));
  const side=Math.min(176,Math.max(117,W*.183));
  const bottom=Math.min(234,Math.max(135,H*.255));
  const w=wide?Math.min(H*ratio,W-2*side):Math.max(1,Math.min(W,(H-bottom)*ratio)), h=w/ratio;
  const rail=(W-w)/2,top=wide?(H-h)/2:Math.min((H-h-bottom)*.42,Math.max(0,(H-h-200)*.6));
  rect(stage,rail,top,w,h);
  const arena=wide?Math.min(rail-edge*2,H*.48,205):Math.min(W*.435,(H-top-h-5)*.88,210,top>=tool+10?W:W/2-tool-edge-11);
  const padW=arena, padH=Math.min(arena*.89,wide?H*.48:H-h-top-12);
  const baseline=wide?H-Math.min(H*.09,42):H-Math.min(40,(H-h-top-padH)*.44);
  const left=wide?(rail-padW)/2:Math.max(edge,Math.min(W*.19-padW*.3,W/2-tool-10-padW));
  const right=left;
  const unit=Math.min(arena*.56,104);
  keys.style.setProperty('--button',unit+'px');
  rect(pad,left,baseline-padH,padW,padH);
  rect(el('jump'),W-right-unit,baseline-unit*1.81,unit);
  rect(el('strike'),W-right-arena,baseline-unit*1.08,unit*1.08);
  const small=Math.min(68,arena*.388);
  rect(el('special'),W-right-small,baseline-small,small);
  const toolY=wide?edge:top>=tool+10?(top-tool)/2:top+h+Math.max(4,(baseline-padH-top-h-tool)/2);
  const tx=wide?(rail-tool)/2:top>=tool+10?edge*1.3:W/2-tool-7;
  rect(el('menu'),tx,toolY,tool);
  rect(el('gear'),W-tx-tool,toolY,tool);
  resetKeys();
}
const active=new Map(), holds=new Map(), timers=new Map();
const controlIds={ArrowLeft:'left',ArrowRight:'right',ArrowDown:'down',ArrowUp:'jump',Space:'strike'};
function eventFor(code,pressed){
  const key=code==='Space'?' ':code.startsWith('Digit')?code.slice(-1):code;
  const n=({ArrowLeft:37,ArrowUp:38,ArrowRight:39,ArrowDown:40,Space:32})[code]||key.charCodeAt(0);
  player.dispatchEvent(new KeyboardEvent(pressed?'keydown':'keyup',{code,key,keyCode:n,which:n,bubbles:true,cancelable:true}));
}
function release(code){
  clearTimeout(timers.get(code));timers.delete(code);
  if (holds.delete(code)) eventFor(code,false);
}
function resetKeys(){
  active.clear();
  for(const code of Array.from(holds.keys())) release(code);
  document.querySelectorAll('.held').forEach(e=>e.classList.remove('held'));
}
function reconcile(){
  const wanted=new Set(active.values());
  for(const [code,started] of holds){
    if(wanted.has(code)||timers.has(code))continue;
    const grace=['ArrowUp','Space'].includes(code)?95:code.startsWith('Digit')?145:0;
    const wait=grace-(performance.now()-started);
    if(wait>0) timers.set(code,setTimeout(()=>release(code),wait));else release(code);
  }
  for(const code of wanted){
    if(!code)continue;
    if(timers.has(code))release(code);
    if(!holds.has(code)){
      holds.set(code,performance.now());
      eventFor(code,true);
    }
  }
  el('special').classList.toggle('held',!!chosen&&wanted.has(chosen));
  for(const [code,id] of Object.entries(controlIds))el(id).classList.toggle('held',wanted.has(code));
}
function direction(e){
  const r=pad.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
  if(x<-.27||x>1.27||y<-.32||y>1.32)return '';
  if(y>.53&&x>.13&&x<.87)return 'ArrowDown';
  return x<.5?'ArrowLeft':'ArrowRight';
}
function bind(node,code){
  node.addEventListener('pointerdown',e=>{
    if(mode||!ready||e.button!==0)return;
    e.preventDefault();
    node.setPointerCapture(e.pointerId);
    player.focus({preventScroll:true});
    active.set(e.pointerId,node.id==='special'?chosen:(code||direction(e)));reconcile();
  });
  if(node.id==='jump')node.addEventListener('pointermove',e=>{
    if(active.get(e.pointerId)!=='ArrowUp')return;
    const b=el('strike').getBoundingClientRect();
    if(Math.hypot(e.clientX-b.left-b.width/2,e.clientY-b.top-b.height/2)<b.width*.56){
      active.set(e.pointerId,'Space');reconcile();
    }
  });
  if(!code)node.addEventListener('pointermove',e=>{
    if(active.has(e.pointerId)){active.set(e.pointerId,direction(e));reconcile();}
  });
  for(const t of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(t,e=>{
    if(active.delete(e.pointerId))reconcile();
  });
}
bind(el('special'),'selected');bind(pad);bind(el('jump'),'ArrowUp');bind(el('strike'),'Space');
function resume(){
  sheet.hidden=true;mode='';keys.hidden=false;stage.inert=false;player.focus({preventScroll:true});game.resume();
}
function menu(name='pause'){
  if(!ready){pendingPause=true;return;}
  resetKeys(); game.suspend(); stage.inert=true;
  mode=name;sheet.hidden=false;keys.hidden=true;
  const choices=el('choices');
  choices.replaceChildren();
  function option(label,callback,cls=''){
    const node=document.createElement('button');
    node.className=cls;node.textContent=label;node.onclick=callback;choices.append(node);return node;
  }
  function info(text){const p=document.createElement('p');p.innerHTML=text;choices.append(p);}
  el('title').textContent={pause:'Paused',graphics:'Graphics',gear:'Secret weapons',guide:'Touch controls',restart:'Return to the title?'}[name];
  if(name==='pause'){
    option('Resume',resume,'primary');
    option('Weapons',()=>menu('gear'));
    option('Controls',()=>menu('guide'));
    option(muted?'Sound off':'Sound on',()=>{
      muted=!muted;localStorage.setItem('muted',muted?'yes':'no');game.volume=muted?0:1;menu();
    });
    option('Graphics',()=>menu('graphics'));
    option('Restart',()=>menu('restart'),'span');
  }else if(name==='graphics'){
    const pixels=graphics.resolution();
    const map=graphics.surface;
    info('<b>'+graphics.current+'</b>'+(pixels?' · '+pixels+' internal':'')+
         (map?'<br>Background texture · '+map:''));
    for(const [label,description] of [
      ['Original','Best for battery life'],
      ['HD','Balanced · recommended'],
      ['Ultra','Up to 4K · higher GPU use']
    ]){
      const button=option(label,()=>{graphics.choose(label);resume();},'preset');
      button.setAttribute('aria-pressed',String(label===graphics.current));
      button.setAttribute('aria-label',label);
      const note=document.createElement('small');
      note.textContent=description;button.append(note);
    }
    option('Back',()=>menu(),'primary');
  }else if(name==='gear'){
    info('Choose an unlocked power. Tap or hold its numbered button beside Attack to use it.');
    ['Justice','Purity','Compassion','Courage','Valor','Honor'].forEach((s,i)=>{
      const node=option(s,()=>{
        chosen='Digit'+(i+1);
        const b=el('special');
        b.textContent=String(i+1);b.hidden=false;
        b.setAttribute('aria-label','Use '+s);
        resume();
      },'slot');
      const b=document.createElement('b');b.textContent=i+1;node.prepend(b);
    });
    option('Back to game',resume,'primary');
  }else if(name==='guide'){
    info('<b>Move</b> with the left and right arrows. Slide down to crouch. Hold a direction as you jump or attack. Slide from Jump to Attack for an air strike.');
    info('<b>Weapons</b> open with the throwing star. For codes, tap Play on the title, then Enter Code. Tap the red field, type a code and tap Submit.');
    info('<b>Pause</b> with Ⅱ or Android Back. Use the original on-screen buttons for menus and scenes. Restart clears the current run.');
    option('Back',()=>menu(),'primary');
  }else{
    info('Restarting clears your current progress.');
    option('Cancel',()=>menu());option('Restart',()=>location.reload());
  }
}
el('menu').onclick=()=>menu();el('gear').onclick=()=>menu('gear');
window.freezeGame=()=>{if(!mode)menu();};
window.gameBack=()=>{
 if(!ready)return false;
 if(!mode)menu();else if(mode==='guide'||mode==='graphics'||mode==='restart')menu();else resume();
 return true;
};
window.addEventListener('keydown',e=>{
 if(e.code==='Escape'){e.preventDefault();if(!e.repeat)window.gameBack();}
},true);
window.addEventListener('blur',resetKeys);
window.addEventListener('resize',()=>{layout();graphics.size();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)window.freezeGame();});
document.addEventListener('contextmenu',e=>e.preventDefault());
layout();graphics.size();
game.load({url:'game/jack.swf',autoplay:'on',unmuteOverlay:'hidden',contextMenu:'off',allowScriptAccess:false,
 openUrlMode:'deny',allowNetworking:'none',splashScreen:false,warnOnUnsupportedContent:false,letterbox:'on',logLevel:'error'
}).then(()=>{
 game.volume=muted?0:1;ready=true;el('load').hidden=true;
 if(pendingPause||document.hidden)menu();
}).catch(()=>{el('status').textContent='Unable to start. Update Android System WebView and reopen the game.';}).finally(restoreContext);
