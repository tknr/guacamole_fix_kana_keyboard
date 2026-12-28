const fs=require('fs'),vm=require('vm'),assert=require('assert');
const js=process.argv[2].endsWith('.js')?fs.readFileSync(process.argv[2]):require('child_process').execFileSync('unzip',['-p',process.argv[2],'guacamole-common-js/all.min.js']);
const expected=process.argv[2].endsWith('/Keyboard.js')?'23ebbe5ea000f4d0d5518e59fabe887db06711e661d0e7c1563b459b13672303':'cc89f710ecc544477dbe6bfea453fab752dafa1b1ab9770f523676e7b744b44a';
assert.equal(require('crypto').createHash('sha256').update(js).digest('hex'),expected);
const src=require('child_process').execFileSync('unzip',['-p',__dirname+'/jis-kana-auto-1.2.jar','jis-auto.js']).toString();
const storage=new Map();
function start(){
const document=new EventTarget(),window=new EventTarget();
Object.assign(window,{setTimeout,clearTimeout,setInterval,clearInterval});
const location={hash:'#/client/rdp',pathname:'/guacamole/'};
const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
let box;const inputs=[];
const menu={querySelector:id=>inputs.find(b=>"#"+b.id===id),prepend:()=>{}};
document.createElement=t=>{const el=Object.assign(new EventTarget(),{style:{},append(){},appendChild(){}});if(t==='input')inputs.push(el);return el;};
document.querySelector=s=>s==='.client-view'?true:s==='#guac-menu .menu-body'?menu:null;
let now=0;
const service={getInstance:id=>({id,client:{}})};
window.Guacamole={Client:{State:{DISCONNECTING:4}}};
window.angular={module:()=>({config:arr=>arr[1]({decorator:(name,d)=>{assert.equal(name,'ManagedClient');d[1](service);}})})};
window.setInterval=()=>{};
const ctx=vm.createContext({performance:{now:()=>now},atob,window,document,navigator:{platform:'Win32'},location,localStorage,MutationObserver:class{observe(){}},console});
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
const api=window.GuacJIS;
function check(label,expected){
 assert.deepStrictEqual(out,expected);
 console.log('OK',label,out.join(' '));out=[];
}
function toggle(i,v){inputs[i].checked=v;inputs[i].dispatchEvent(new Event('change'));}
function route(id){location.hash='#/client/'+id;window.dispatchEvent(new Event('hashchange'));}
const slash=String.fromCharCode(92);
function yenRo(){tap('IntlYen',slash);tap('IntlRo',slash);}
if(!storage.size){
 yenRo();check('off',[92,-92,92,-92]);
 toggle(0,true);toggle(1,true);
}
assert(api.shiftEnabled());
for(const press of [true,false]){
 fire('keydown','ShiftLeft','Shift',16,true);
 for(const [code,key,num] of [['Digit0','Unidentified',48],['Minus','=',173],['Equal','~',160],['IntlYen','|',220],['IntlRo','_',220]]){
   fire('keydown',code,key,num,true);
   if(press||code!=='Digit0')fire('keypress',code,key,num,true);
   fire('keyup',code,key,num,true);
 }
 fire('keyup','ShiftLeft','Shift',16,false);yenRo();
 check('Shift then Yen/Ro',[65505,126,-126,61,-61,94,-94,124,-124,95,-95,-65505,165,-165,92,-92]);
}
fire('keydown','IntlYen','Unidentified',220);
fire('keypress','',slash,220);
fire('keyup','IntlYen',slash,220);
check('missing keypress code',[165,-165]);
tap('Digit0','0');tap('Equal','^');check('plain',[48,-48,94,-94]);
route('vnc');toggle(0,true);assert(!api.shiftEnabled());
yenRo();check('VNC',[165,-165,92,-92]);
route('rdp');assert(api.shiftEnabled());
toggle(1,false);assert(!api.shiftEnabled());yenRo();check('shift disabled',[165,-165,92,-92]);toggle(1,true);
const managed=service.getInstance('rdp');
function openPipe(m){
 const stream={};
 m.client.onpipe(stream,'application/octet-stream','jisime');
 return value=>stream.onblob(btoa(value));
}
const send=openPipe(managed);
const auto=v=>api.setAuto(v);
assert(api.status().hook);
assert(!api.status().auto);
send('A');assert(api.shiftEnabled()); // 手動 ON
auto(true);assert(!api.shiftEnabled());
function pair(label,expected){
 fire('keydown','ShiftLeft','Shift',16,true);
 for(const [code,key,num] of [['Equal','~',160],['Digit0','0',48]]){
   for(const t of ['keydown','keypress','keyup']) fire(t,code,key,num,true);
 }
 fire('keyup','ShiftLeft','Shift',16,false);
 check(label,[65505,...expected,-65505]);
}
pair('Latin',[126,-126,48,-48]);
send('K');pair('Kana',[94,-94,126,-126]);
api.setShift(false);
fire('keydown','ShiftLeft','Shift',16,true);
fire('keydown','Equal','~',160,true);
send('A');
fire('keypress','Equal','~',160,true);
fire('keyup','Equal','~',160,true);
fire('keyup','ShiftLeft','Shift',16);
check('mid-key switch',[65505,94,-94,-65505]);
send('K');assert(api.shiftEnabled());
now+=2501;assert(!api.shiftEnabled());
send('AK');assert(api.shiftEnabled());
send('invalid');assert(!api.shiftEnabled());
send('K');route('vnc');assert(!api.shiftEnabled());assert.equal(api.status().mode,'?');
route('rdp');assert(api.shiftEnabled());
const next=service.getInstance('rdp');
const sendNext=openPipe(next);
sendNext('A');send('K');assert(!api.shiftEnabled());
sendNext('K');managed.client.onstatechange(4);assert(api.shiftEnabled());
next.client.onstatechange(5);assert(!api.shiftEnabled());
sendNext('K');assert(!api.shiftEnabled());
api.setShift(true);sendNext('A');assert(api.shiftEnabled());
auto(false);assert(api.shiftEnabled());
console.log('OK timeout, invalid, routes, reconnect, disconnect, fallback');
}
start();start();
