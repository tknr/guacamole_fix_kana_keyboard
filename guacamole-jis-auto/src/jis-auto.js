;(function(){
  'use strict';
  if(window.GuacJIS) return;
  const prefix = 'jiskana.v1:' + location.pathname + ':';
  function route() {
    const m = /^#\/client\/([^?#/]+)\/?(?:[?].*)?$/.exec(location.hash);
    return m ? prefix+m[1] : '';
  }
  function enabled(){
    try {return !!route() && localStorage.getItem(route())==='1';}
    catch (_) {return false;}
  }
  let held='';
  function clear(){ held=''; }
  function set(value){
    if (!route()) return false;
    if(value) localStorage.setItem(route(),'1');
    else localStorage.removeItem(route());
    draw();
    return enabled();
  }
  function convert(e){
    if(e.code!=='IntlYen' || window.stopGuacJIS) return;
    if(e.type==='keydown' && !e.repeat){
      clear();
      const el=e.target;
      if(el && (el.isContentEditable || el.tagName==='INPUT' || el.tagName==='SELECT'
        || (el.tagName==='TEXTAREA' && el.parentNode!==document.body))) return;
      if(enabled() && document.querySelector('.client-view') &&
         !document.querySelector('#guac-menu.open') &&
         e.key==='\\' && !e.shiftKey && !e.altKey && !e.ctrlKey &&
         !e.metaKey && !e.isComposing && e.keyCode!==229) held=route();
    }
    if(!held || held!==route()) return;
    const n=e.type==='keypress'?165:10092;
    Object.defineProperties(e,{
      key:{value:'¥'},which:{value:n},keyCode:{value:n},
      charCode:{value:e.type==='keypress'?165:0}
    });
    if(e.type==='keyup') clear();
  }
  function draw(){
    const menu=document.querySelector('#guac-menu .menu-body');
    if(!menu || !route()) return;
    let box=menu.querySelector('#jis-kana-opt');
    if(!box){
      const section=document.createElement('div');
      section.className='menu-section';
      const label=document.createElement('label');
      label.className='content';
      box=document.createElement('input');
      box.type='checkbox';
      box.id='jis-kana-opt';
      label.append(box,' JISかな入力（ー／ろ）');
      section.appendChild(label);
      menu.prepend(section);
      box.addEventListener('change',function(){
        try {set(box.checked);}
        catch(_){box.checked=enabled();window.alert('このブラウザでは設定を保存できません。');}
      });
    }
    box.checked=enabled();
  }
  for(const type of ['keydown','keypress','keyup']) window.addEventListener(type,convert,true);
  window.addEventListener('blur',clear);
  window.addEventListener('hashchange',()=>{clear();draw();});
  window.addEventListener('storage',draw);
  window.GuacJIS=Object.freeze({enabled,enable:()=>set(true),disable:()=>set(false)});
  const observer=new MutationObserver(draw);
  observer.observe(document.documentElement,{childList:true,subtree:true});
  draw();
})();
