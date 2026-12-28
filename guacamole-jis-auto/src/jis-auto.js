;(function(){
  'use strict';
  if (window.GuacJIS) return;
  const prefix='jiskana.v1:'+location.pathname+':';
  function route(){
    const m=/^#\/client\/([^?#/]+)\/?(?:[?].*)?$/.exec(location.hash);
    return m ? prefix+m[1] : '';
  }
  const shiftPrefix='jiskana.shift:';
  function read(p=''){
    try {return !!route() && localStorage.getItem(p+route())==='1';}
    catch (_) {return false;}
  }
  const enabled=()=>read();
  const autoPrefix='jiskana.auto:';
  const autoEnabled=()=>enabled() && read(autoPrefix);
  const sessions=new Map();
  let hook=false;
  function mode(){
    const s=sessions.get(route());
    return s && performance.now()-s.time<2500 ? s.mode : '?';
  }
  function shiftEnabled(){
    const m=autoEnabled()?mode():'?';
    return enabled() && (m==='?' ? read(shiftPrefix) : m==='K');
  }
  // ManagedClient の生成直後、connect より前に対象の pipe だけを受け取る。
  function attach(managed){
    const client=managed.client, key=prefix+managed.id;
    const previous=client.onpipe, change=client.onstatechange;
    const session={mode:'?',time:-Infinity};
    sessions.set(key,session);
    let active=null;
    function update(m){
      if(sessions.get(key)!==session) return;
      session.mode=m;
      session.time=performance.now();
      if(route()===key) draw();
    }
    client.onpipe=function(stream,mime,name){
      if(name!=='jisime'||mime!=='application/octet-stream'){
        if(previous) return previous.apply(this,arguments);
        return stream.sendAck('Named pipes unsupported',0x0100);
      }
      active=stream;
      update('?');
      stream.onblob=data=>{
        if(active!==stream) return;
        try{
          const raw=data.length<=88?atob(data):'';
          update(/^[KA?]+$/.test(raw)?raw.slice(-1):'?');
        }catch(_){update('?');}
      };
      stream.onend=()=>{if(active===stream){active=null;update('?');}};
    };
    client.onstatechange=function(state){
      if(state>=window.Guacamole.Client.State.DISCONNECTING && sessions.get(key)===session){
        sessions.delete(key);
        draw();
      }
      if(change) return change.apply(this,arguments);
    };
    return managed;
  }
  if(window.angular){
    try{
      window.angular.module('client').config(['$provide',function(provider){
        provider.decorator('ManagedClient',['$delegate',function(service){
          const create=service.getInstance;
          service.getInstance=function(){return attach(create.apply(this,arguments));};
          hook=true;
          return service;
        }]);
      }]);
    }catch(_){hook=false;}
    window.setInterval(()=>{if(autoEnabled()) draw();},500);
  }
  function set(v,p=''){
    if(!route()) return false;
    if(v) localStorage.setItem(p+route(),'1');
    else localStorage.removeItem(p+route());
    draw();
    return read(p);
  }
  const held=new Map(),plain=new Set();
  let pending='',lastYen='未検出';
  function clear(){held.clear();plain.clear();pending='';}
  function reason(e){
    if(window.stopGuacJIS) return '手動版が有効';
    if(!enabled()) return '接続設定がオフ';
    if(!document.querySelector('.client-view')||document.querySelector('#guac-menu.open')) return 'リモート画面外';
    const el=e.target;
    if(el && (el.isContentEditable || el.tagName==='INPUT' || el.tagName==='SELECT' ||
      (el.tagName==='TEXTAREA' && el.parentNode!==document.body))) return 'ローカル入力欄';
    if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing||e.keyCode===229) return '修飾キーまたはIME変換中';
    return '';
  }
  function convert(e){
    const press=e.type==='keypress',down=e.type==='keydown';
    const code=press && (!e.code||e.code==='Unidentified') ? pending : e.code;
    if(down || press) pending='';
    if(!['IntlYen','Digit0','Equal'].includes(code)) return;
    if(down){
      if(e.repeat && plain.has(code)) return;
      if(!e.repeat){held.delete(code);plain.add(code);}
      if(!held.has(code)){
        const yen=code==='IntlYen'&&!e.shiftKey;
        if(!yen && (!e.shiftKey||code==='IntlYen'||!shiftEnabled())) return;
        const skip=reason(e);
        if(yen) lastYen=skip||'変換対象';
        if(skip) return;
        const [key,id]=yen ? ['¥',10092] : code==='Digit0' ? ['~',10048] : ['^',10160];
        plain.delete(code);
        held.set(code,{key,id,route:route()});
      }
      pending=code;
    }
    if(e.type==='keyup') plain.delete(code);
    const state=held.get(code);
    if(!state||state.route!==route()) return;
    if(e.type==='keyup'){
      held.delete(code);
      if(pending===code) pending='';
    }
    const n=press?state.key.charCodeAt(0):state.id;
    Object.defineProperties(e,{
      key:{value:state.key}, which:{value:n}, keyCode:{value:n},
      charCode:{value:press?n:0}
    });
    if(code==='IntlYen') lastYen='165 へ変換 '+e.type;
  }
  function draw(){
    const menu=document.querySelector('#guac-menu .menu-body');
    if(!menu||!route()) return;
    let box=menu.querySelector('#jis-kana-opt');
    let shift=menu.querySelector('#jis-kana-shift');
    let auto=menu.querySelector('#jis-kana-auto');
    let status=menu.querySelector('#jis-kana-mode');
    if(!box){
      const section=document.createElement('div');
      section.className='menu-section';
      function add(id,title,change){
        const label=document.createElement('label'),input=document.createElement('input');
        label.className='content';label.style.display='block';
        input.type='checkbox'; input.id=id;
        label.append(input,' '+title);section.appendChild(label);
        input.addEventListener('change',()=>{
          try{change(input.checked);}
          catch(_){draw();window.alert('このブラウザでは設定を保存できません。');}
        });
        return input;
      }
      box=add('jis-kana-opt','JISかな入力（ー／ろ）',v=>set(v));
      shift=add('jis-kana-shift','xrdp かな Shift補正（を／へ・英数にも影響）',v=>set(v,shiftPrefix));
      auto=add('jis-kana-auto','xrdp Mozc 自動切替（不明時は上の設定）',v=>set(v,autoPrefix));
      status=document.createElement('div');
      status.id='jis-kana-mode';
      section.appendChild(status);
      menu.prepend(section);
    }
    box.checked=enabled();
    if(shift){shift.disabled=!box.checked;shift.checked=enabled() && read(shiftPrefix);}
    if(auto){auto.disabled=!box.checked;auto.checked=autoEnabled();}
    if(status){
      const label=autoEnabled()?({K:'かな',A:'英数','?':'受信待ち・不明（手動値）'})[mode()]:'手動';
      const msg=label+' / Shift補正 '+(shiftEnabled()?'ON':'OFF');
      if(status.textContent!==msg) status.textContent=msg;
    }
  }
  for(const type of ['keydown','keypress','keyup']) window.addEventListener(type,convert,true);
  window.addEventListener('blur',clear);
  window.addEventListener('hashchange',()=>{clear();lastYen='未検出';draw();});
  window.addEventListener('storage',draw);
  window.GuacJIS=Object.freeze({version:'1.2',enabled,shiftEnabled,
    enable:()=>set(true),disable:()=>set(false),
    setShift:v=>set(!!v,shiftPrefix),
    setAuto:v=>set(!!v,autoPrefix),
    status:()=>({version:'1.2',enabled:enabled(),shift:shiftEnabled(),auto:autoEnabled(),mode:mode(),hook,lastYen})});
  new MutationObserver(draw).observe(document.documentElement,{childList:true,subtree:true});
  draw();
})();
