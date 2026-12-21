'use strict';
const $ = s => document.querySelector(s);
const short = matchMedia('(max-width:740px), (max-height:500px)');
const area = $('#windows');
const apps = {
  workspace: ['Workspace Manager','folder'],
  mail: ['Mail','letter'],
  layers: ['Layer index','planet','layers.html'],
  terminal: ['Terminal','term'],
  archive: ['Writeups','folder','ctf-list.html'],
  billing: ['BillingV2','file','ctf1.html'],
  radio: ['The Void','wave','make%20me%20sad.html'],
  room: ['Listening room','wave','landscape.html'],
  movie: ['Wired.mp4','film'],
  memory: ['Memory ↗','pc','login.html'],
  about: ['About Wakura','file','about.html'],
  hardware: ['Hardware','pc','hardware.html'],
  etc: ['Directory','folder','dir.html'],
  signal: ['Hidden signal','planet','signal.html'],
  help: ['Help','file','help.html'],
  privacy: ['Privacy','file','privacy.html'],
  prefs: ['Preferences','pc']
};
const volumes = {
  'Wired':['layers','mail','radio','room','signal'],
  'Wakura':['about','hardware','etc','memory'],
  'Archive':['archive','billing','movie'],
  'System':['terminal','prefs','help','privacy']
};
const notes = {
  layers:'Explore all thirteen layers.',mail:'Three messages received.',radio:'Tune the dial to 96.0 MHz.',
  room:'Mix the wires, the rain and the fan.',signal:'An old riddle from this machine.',
  memory:'Encrypted notes open in their own tab.',terminal:'Type help for commands.',
  movie:'The original background video.',prefs:'Display and interface settings.',
  billing:'TryHackMe · Easy Linux',archive:'Capture the flag notebook.'
};
const glyphs = {
  workspace:'M2 6h7l3 3h10v11H2z M2 11h20',
  mail:'M2 5h20v14H2z M2 6l10 8L22 6',
  layers:'M12 2l10 6-10 6L2 8z M2 12l10 6 10-6 M2 16l10 6 10-6',
  terminal:'M4 5l7 7-7 7 M12 19h8',
  room:'M2 12h4l3-9 5 18 3-9h5',
  movie:'M6 3l14 9L6 21z',
  prefs:'M3 7h6m4 0h8M3 17h11m4 0h3M9 4h4v6H9zM14 14h4v6h-4z'
};
const openApps = new Map();
let order = 0;
const icon = name => '<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
function button(label, content, action) {
  const b = document.createElement('button');
  b.type = 'button';
  b.title = label;
  b.setAttribute('aria-label',label);
  b.innerHTML = content;
  b.onclick = action;
  return b;
}
function shortcut(id, label=apps[id][0]) {
  return button(apps[id][0], icon(apps[id][1])+label, () => launch(id));
}
function toolbar(target) {
  for (const [id,path] of Object.entries(glyphs)) {
    target.append(button(apps[id][0], '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round" d="'+path+'"/></svg>',()=>launch(id)));
  }
}
function clock() {
  const now = new Date();
  $('#hours').setAttribute('transform','rotate('+(now.getHours()*30+now.getMinutes()/2)+' 20 20)');
  $('#minutes').setAttribute('transform','rotate('+(now.getMinutes()*6)+' 20 20)');
  $('time span').textContent = now.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',hour12:false});
  $('time').title = now.toLocaleString();
}
function topWindow() {
  return [...openApps.values()].filter(w=>!w.hidden).sort((a,b)=>b.level-a.level)[0];
}
function raise(w) {
  if(w) {
    w.hidden=false;
    w.level=++order;
    w.style.zIndex=w.level;
  }
  for(const other of openApps.values()) {
    other.classList.toggle('active',other===w);
    other.task.setAttribute('aria-pressed',String(other===w));
    other.inert=short.matches && w!==other;
  }
  $('#current span').textContent=w ? apps[w.dataset.app][0].split(' ')[0] : 'Workspace';
  $('#current use').setAttribute('href','#'+(w?apps[w.dataset.app][1]:'folder'));
  $('#current').dataset.open=w?w.dataset.app:'workspace';
  $('#current').title=w?'Minimize '+apps[w.dataset.app][0]:'Workspace Manager';
  if(w && short.matches) w.task.scrollIntoView({block:'nearest',inline:'nearest'});
}
function minimize(w,close=false) {
  w.hidden=true;
  const video=w.querySelector('video');
  if(video) video.pause();
  if(w.dataset.app==='mail')stopVoice();
  if(close) {
    openApps.delete(w.dataset.app);
    w.task.remove();
    w.remove();
  }
  const next=topWindow();
  raise(next);
  (next?.querySelector('.title button') || $('#menu')).focus({preventScroll:true});
}
function move(w,x,y) {
  if(short.matches || w.classList.contains('max')) return;
  const left=Math.round(Math.max(0,Math.min(x,area.clientWidth-w.offsetWidth)));
  const top=Math.round(Math.max(0,Math.min(y,area.clientHeight-w.offsetHeight)));
  Object.assign(w.style,{left:left+'px',top:top+'px',maxWidth:(area.clientWidth-left)+'px',maxHeight:(area.clientHeight-top)+'px'});
}
function movable(w) {
  const bar=w.querySelector('.title');
  let drag;
  bar.onpointerdown=e=>{
    if(short.matches || e.target.closest('button') || w.classList.contains('max') || e.button!==0) return;
    drag=[e.clientX-w.offsetLeft,e.clientY-w.offsetTop];
    bar.setPointerCapture(e.pointerId);
    area.classList.add('dragging');
  };
  bar.onpointermove=e=>{if(drag)move(w,e.clientX-drag[0],e.clientY-drag[1]);};
  bar.onlostpointercapture=()=>{drag=null;area.classList.remove('dragging');};
  bar.ondblclick=e=>{if(!e.target.closest('button'))zoom(w);};
}
function zoom(w) {
  if(short.matches)return;
  const full=w.classList.toggle('max');
  const target=w.querySelector('[data-action=zoom]');
  target.title=full?'Restore':'Maximize';
  target.setAttribute('aria-label',target.title);
  if(!full)move(w,w.offsetLeft,w.offsetTop);
}
function launch(id) {
  menu(false);
  if(!Object.hasOwn(apps,id))return;
  const [name,picture,path]=apps[id];
  if(id==='memory') {
    window.open(path+'?v=navi1','_blank','noopener,noreferrer');
    return;
  }
  if(openApps.has(id)) {const existing=openApps.get(id);raise(existing);existing.querySelector(".console input")?.focus();return;}
  const w=document.createElement('section');
  w.className='win';
  w.dataset.app=id;
  w.setAttribute('aria-label',name);
  w.innerHTML='<div class="title"><button aria-label="Close" title="Close">×</button><strong></strong><button title="Minimize" aria-label="Minimize">−</button><button data-action="zoom" aria-label="Maximize" title="Maximize">□</button></div><div class="content"></div>';
  if(path)w.classList.add('reader');
  const title=w.querySelector('strong');
  title.textContent=name;
  const [exit,hide,grow]=w.querySelectorAll('.title button');
  exit.onclick=()=>minimize(w,true);
  hide.onclick=()=>minimize(w);
  grow.onclick=()=>zoom(w);
  w.onpointerdown=()=>{if(!w.classList.contains('active'))raise(w);};
  w.onfocusin=()=>{if(!w.classList.contains('active'))raise(w);};
  w.task=button(name,icon(picture)+name,()=>w===topWindow()?minimize(w):launch(id));
  $('#tasks').append(w.task);
  openApps.set(id,w);
  area.append(w);
  raise(w);
  movable(w);
  const x = area.clientWidth, y = area.clientHeight;
  const step = openApps.size % 5 * 18;
  if(id==='workspace') move(w,Math.max(98,x*.115),y*.09);
  else if(id==='mail') move(w,x-w.offsetWidth-Math.max(18,x*.036),Math.min(y-w.offsetHeight-46,y*.51));
  else move(w,(x-w.offsetWidth)/2+step,Math.max(0,(y-w.offsetHeight)/2-36+step));
  const body=w.querySelector('.content');
  if(path) reader(body,w,path);
  else if(id==='workspace') manager(body);
  else if(id==='mail') mailbox(body);
  else if(id==='terminal') shell(body);
  else if(id==='prefs') preferences(body);
  else if(id==='movie') body.innerHTML='<video controls playsinline preload="metadata" src="wired.mp4"></video>';
}
function reader(body,w,path) {
  const frame=document.createElement('iframe');
  frame.className='frame';
  frame.title=apps[w.dataset.app][0];
  frame.src=path+'?desktop=1';
  frame.onload=()=>{
    const page=frame.contentDocument;
    if(!page)return;
    page.addEventListener('pointerdown',()=>{menu(false);raise(w);},true);
    page.addEventListener('keydown',keys);
    for(const a of page.links) {
      if(a.origin!==location.origin || !a.pathname.endsWith('.html')) {
        a.target='_blank';a.rel='noopener noreferrer';continue;
      }
      if(a.hash)continue;
      const key=Object.keys(apps).find(id=>apps[id][2]===a.pathname.split('/').pop());
      if(key || a.pathname.endsWith('/index.html')) a.onclick=e=>{
        e.preventDefault();
        if(key) launch(key);
        else location.href='index.html';
      };
    }
  };
  body.append(frame);
}
function manager(body) {
  body.innerHTML='<div class="shelf"></div><div class="tools"></div><div class="trail"></div><div class="browser"><div></div><div></div><div class="preview"></div></div><div class="status">Workspace Manager <span></span></div>';
  const [folders,files,preview]=body.querySelector('.browser').children;
  for(const [id,title] of [['workspace','Home'],['hardware','My NAVI'],['layers','Wired'],['archive','Archive'],['terminal','Shell']]){
    const b=shortcut(id,title);
    if(id==='workspace')b.onclick=()=>choose('Wired');
    if(id==='hardware')b.innerHTML=icon('pc')+title;
    body.querySelector('.shelf').append(b);
  }
  toolbar(body.querySelector('.tools'));
  body.querySelector('.tools').insertAdjacentHTML('beforeend','<span>WAKURA &nbsp; / &nbsp; 01</span>');
  function select(id){
    for(const b of files.children)b.setAttribute('aria-pressed',String(b.id==='app-'+id));
    preview.innerHTML=icon(apps[id][1])+'<strong>'+apps[id][0]+'</strong><p>'+(notes[id]||'Wakura / '+apps[id][0])+'</p>';
    const go=button('Open '+apps[id][0],'Open →',()=>launch(id));
    go.className='launch';
    preview.append(go);
  }
  function choose(name) {
    for(const b of folders.children)b.setAttribute('aria-pressed',String(b.title===name));
    body.querySelector('.trail').innerHTML=icon('pc')+'navi &nbsp; / &nbsp; '+name;
    files.replaceChildren();
    for(const id of volumes[name]){
      const b=shortcut(id);
      b.id='app-'+id;
      b.onclick=e=>{
        if(e.detail===0 || b.getAttribute('aria-pressed')==='true')launch(id);
        else select(id);
      };
      files.append(b);
    }
    body.querySelector('.status span').textContent=volumes[name].length+' items';
    select(volumes[name][0]);
  }
  for(const name of Object.keys(volumes))folders.append(button(name,icon('folder')+name,()=>choose(name)));
  choose('Wired');
}

const letters=[
  ['02:17','No sender','Still awake?','I shut down my NAVI. The fan stopped.\n\nThen I heard it again, from the apartment across the street.','room'],
  ['96.0 MHz','Station 10','A number in the static','There is a voice between stations.\nDial 96.0 MHz and read what comes through.','radio'],
  ['RE: signal','Wakura','Five letters','That old login screen is still here. The first word of the title is the key.\n\nNo passwords. Just a memory.','signal']
];
const seen=new Set();
let speaking;
function stopVoice() {
  if(speaking) {
    speaking.textContent='Read aloud';
    speaking=null;
    speechSynthesis.cancel();
  }
}
window.addEventListener('pagehide',stopVoice);
function mailbox(body){
  function list(){
    stopVoice();
    body.innerHTML='<div class="actions">MAIL received_BOX//<small>LOCAL &nbsp; · &nbsp; 03</small></div><div class="messages"></div><div class="status">Mail Reader<span>Story messages</span></div>';
    letters.forEach(([tag,,subject],i)=>{
      const read=seen.has(i);
      const b=button(subject,icon('letter')+'<b>'+(read?'READ':'NEW')+'</b>'+tag,()=>show(i));
      b.classList.toggle('read',read);
      body.querySelector('.messages').append(b);
    });
  }
  function show(i){
    const [,from,subject,text,to]=letters[i];
    seen.add(i);
    $('#count').textContent=letters.length-seen.size || '';
    body.innerHTML='<div class="actions"><button>← Inbox</button><strong>'+subject+'</strong><small>From: '+from+'</small></div><div class="letter"></div>';
    body.querySelector('button').onclick=list;
    const letter=body.querySelector('.letter');
    letter.textContent=text;
    const voice=window.speechSynthesis?.getVoices().find(v=>v.localService && /^en/i.test(v.lang));
    if(voice){
      const read=button('Toggle local narration','Read aloud',()=>{
        if(speaking)return stopVoice();
        const line=new SpeechSynthesisUtterance(text);
        line.voice=voice;
        line.rate=.87;
        line.onend=line.onerror=()=>{if(speaking===read){read.textContent='Read aloud';speaking=null;}};
        speaking=read;
        read.textContent='Stop';
        speechSynthesis.speak(line);
      });
      read.id='read-aloud';
      body.querySelector('.actions').append(read);
    }
    letter.append(button('Open '+apps[to][0],apps[to][0]+' →',()=>launch(to)));
  }
  list();
}

function shell(body){
  body.innerHTML='<div class="console"><pre aria-live="polite"></pre><label>navi:~ $ <input aria-label="Command" autocapitalize="off" autocomplete="off" spellcheck="false"></label></div>';
  const input=body.querySelector('input'), log=body.querySelector('pre');
  const write=s=>{log.textContent=(log.textContent+s+'\n').slice(-10000);};
  const history=[];
  let cursor=0;
  write('Copland OS Enterprise  /  Wakura\nLocal shell · type help or ls.\n');
  input.onkeydown=e=>{
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      e.preventDefault();
      cursor=Math.max(0,Math.min(history.length,cursor+(e.key==='ArrowUp'?-1:1)));
      input.value=history[cursor]||'';return;
    }
    if(e.key!=='Enter' || e.isComposing)return;
    const raw=input.value.trim().slice(0,160);
    input.value='';
    if(!raw)return;
    history.push(raw);cursor=history.length;
    const [cmd,name]=raw.toLowerCase().split(/\s+/);
    write('$ '+raw);
    if(cmd==='help')write('ls · open <app> · mail · whoami · date · clear · exit\nExample: open radio');
    else if(cmd==='ls')write(Object.keys(apps).join('   '));
    else if(cmd==='whoami')write('guest@tachibana');
    else if(cmd==='date')write(new Date().toLocaleString());
    else if(cmd==='clear')log.textContent='';
    else if(cmd==='exit')minimize(body.closest('.win'),true);
    else if(cmd==='hello' && name==='navi')write('Good evening. You have '+(letters.length-seen.size)+' unread messages.');
    else if(cmd==='open' && Object.hasOwn(apps,name))launch(name);
    else if(Object.hasOwn(apps,cmd))launch(cmd);
    else write('Unknown command. Type help.');
    body.firstChild.scrollTop=body.firstChild.scrollHeight;
  };
  input.focus();
}
function preferences(body) {
  body.innerHTML='<div class="prefs"><strong>Copland OS Enterprise · Wakura</strong><label><input type="checkbox" id="day"> Daylight wallpaper</label><label><input type="checkbox" id="crt"> CRT scanlines</label><button>Show desktop</button><p>Drag a title bar to move. Double-click to maximize. Press / to launch an app, Esc to minimize. On phones, switch apps below.</p></div>';
  const day=body.querySelector('#day'),crt=body.querySelector('#crt');
  day.checked=$('#desk').classList.contains('day');
  crt.checked=!$('#desk').classList.contains('clean');
  day.onchange=()=>$('#desk').classList.toggle('day',day.checked);
  crt.onchange=()=>$('#desk').classList.toggle('clean',!crt.checked);
  body.querySelector('button').onclick=()=>{for(const w of openApps.values()) minimize(w);};
}
const launcher=$('#launcher'), field=$('#launcher input');
function filter(){
  const list=$('#launcher div');
  list.replaceChildren();
  const q=field.value.toLowerCase().trim();
  for(const [id,[name]] of Object.entries(apps))if((id+' '+name).toLowerCase().includes(q))list.append(shortcut(id));
  if(!list.children.length)list.textContent='Nothing found';
}
function menu(show) {
  launcher.hidden=!show;
  $('#menu').setAttribute('aria-expanded',String(show));
  if(show){field.value='';filter();launcher.scrollTop=0;field.focus();}
}
function keys(e){
  if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.defaultPrevented)return;
  if(e.key==='Escape'){
    if(!launcher.hidden){menu(false);$('#menu').focus();}
    else if(topWindow())minimize(topWindow());
  }
  if(e.key==='/'&&!e.target.closest('input,textarea,select,[contenteditable]')){
    e.preventDefault();menu(true);
  }
}
function resize(){
  for(const w of openApps.values()) {
    if(short.matches)continue;
    w.style.maxWidth=w.style.maxHeight='';
    if(!w.hidden)move(w,parseFloat(w.style.left)||30,parseFloat(w.style.top)||30);
    else {w.style.left='0px';w.style.top='0px';}
  }
  raise(topWindow());
}
$('#menu').onclick=()=>menu(launcher.hidden);
field.oninput=filter;
field.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('#launcher button')?.click();};
document.addEventListener('keydown',keys);
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#launcher,#menu'))menu(false);});
window.addEventListener('resize',resize);
for(const b of document.querySelectorAll('[data-open]'))b.onclick=()=>launch(b.dataset.open);
$('#current').onclick=()=>topWindow()?minimize(topWindow()):launch('workspace');
toolbar($('#tools'));
for(const [id,label] of [['workspace','Workspace'],['mail','Mail'],['archive','Writeups'],['room','Sound'],['memory','Memory ↗']])$('.desktop-icons').append(shortcut(id,label));
clock();
setInterval(clock,10000);
if(!short.matches)launch('mail');
launch('workspace');
if(!short.matches && area.clientWidth>=1200)raise(openApps.get('mail'));
const boot=$('#boot');
function start(){boot.hidden=true;}
boot.onclick=start;
if(matchMedia('(prefers-reduced-motion: reduce)').matches)start();
else setTimeout(start,1350);
