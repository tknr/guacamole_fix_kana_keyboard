const fs=require('fs'),vm=require('vm'),assert=require('assert');
const js=require('child_process').execFileSync('unzip',['-p',process.argv[2],'guacamole-common-js/all.min.js']);
assert.equal(require('crypto').createHash('sha256').update(js).digest('hex'),'cc89f710ecc544477dbe6bfea453fab752dafa1b1ab9770f523676e7b744b44a');
const src=require('child_process').execFileSync('unzip',['-p',__dirname+'/jis-kana-auto-1.0.jar','jis-auto.js']).toString();
const storage=new Map();
function start(){
const document=new EventTarget(),window=new EventTarget();
Object.assign(window,{setTimeout,clearTimeout,setInterval,clearInterval});
const location={hash:'#/client/rdp',pathname:'/guacamole/'};
const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
let box;
const menu={querySelector:()=>box,prepend:()=>{}};
document.createElement=t=>{const el=Object.assign(new EventTarget(),{append(){},appendChild(){}});if(t==='input')box=el;return el;};
document.querySelector=s=>s==='.client-view'?true:s==='#guac-menu .menu-body'?menu:null;
const ctx=vm.createContext({window,document,navigator:{platform:'Win32'},location,localStorage,MutationObserver:class{observe(){}},console});
vm.runInContext(js.toString(),ctx);
vm.runInContext(src,ctx);
const k=new ctx.Guacamole.Keyboard(document);
let out=[];
k.onkeydown=n=>{out.push(n);return false};
k.onkeyup=n=>out.push(-n);
function fire(type,code,key,num,shiftKey=false){
 const n=type==='keypress'?key.charCodeAt(0):num;
 const e=new Event(type,{cancelable:true});
 for(const [prop,value] of Object.entries({code,key,which:n,keyCode:n,shiftKey,location:code==='ShiftLeft'?1:0,altKey:false,ctrlKey:false,metaKey:false,getModifierState:()=>false})) Object.defineProperty(e,prop,{value,configurable:true});
 window.dispatchEvent(e);document.dispatchEvent(e);
}
function tap(code,key,shift=false){
 for(const t of ['keydown','keypress','keyup']) fire(t,code,key,220,shift);
}
const base=[92,-92,92,-92,65505,124,-124,95,-95,-65505];
return function(id,change,expected){
 location.hash='#/client/'+id;window.dispatchEvent(new Event('hashchange'));
 if(change!==null){box.checked=change;box.dispatchEvent(new Event('change'));}
 assert.equal(box.checked,expected);
 out=[];
 tap('IntlYen','\\');tap('IntlRo','\\');
 fire('keydown','ShiftLeft','Shift',16,true);
 tap('IntlYen','|',true);tap('IntlRo','_',true);
 fire('keyup','ShiftLeft','Shift',16,false);
 assert.deepStrictEqual(out,expected?[165,-165,...base.slice(2)]:base);
 console.log(id,expected,JSON.stringify(out));
};}
let run=start();
run('rdp',null,false);run('rdp',true,true);run('vnc',null,false);run('vnc',true,true);
run=start();run('rdp',null,true);run('vnc',null,true);run('other',null,false);
run('vnc',false,false);run('rdp',null,true);
