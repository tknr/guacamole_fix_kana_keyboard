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
  const shiftEnabled=()=>enabled() && read(shiftPrefix);
  function set(v,p=''){
    if(!route()) return false;
    if(v) localStorage.setItem(p+route(),'1');
    else localStorage.removeItem(p+route());
    draw();
    return read(p);
  }
  const held=new Map();
  let pending='',lastYen='未検出';
  function clear(){held.clear();pending='';}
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
      if(!e.repeat) held.delete(code);
      if(!held.has(code)){
        const yen=code==='IntlYen'&&!e.shiftKey;
        if(!yen && (!e.shiftKey||code==='IntlYen'||!shiftEnabled())) return;
        const skip=reason(e);
        if(yen) lastYen=skip||'変換対象';
        if(skip) return;
        const [key,id]=yen ? ['¥',10092] : code==='Digit0' ? ['~',10048] : ['^',10160];
        held.set(code,{key,id,route:route()});
      }
      pending=code;
    }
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
      menu.prepend(section);
    }
    box.checked=enabled();
    if(shift){shift.disabled=!box.checked;shift.checked=shiftEnabled();}
  }
  for(const type of ['keydown','keypress','keyup']) window.addEventListener(type,convert,true);
  window.addEventListener('blur',clear);
  window.addEventListener('hashchange',()=>{clear();lastYen='未検出';draw();});
  window.addEventListener('storage',draw);
  window.GuacJIS=Object.freeze({version:'1.1',enabled,shiftEnabled,
    enable:()=>set(true),disable:()=>set(false),
    setShift:v=>set(!!v,shiftPrefix),
    status:()=>({version:'1.1',enabled:enabled(),shift:shiftEnabled(),lastYen})});
  new MutationObserver(draw).observe(document.documentElement,{childList:true,subtree:true});
  draw();
})();
