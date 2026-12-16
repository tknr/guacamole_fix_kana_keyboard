const fs=require('fs'),vm=require('vm'),assert=require('assert');
const js=require('child_process').execFileSync('unzip',['-p',process.argv[2],'guacamole-common-js/all.min.js']);
assert.equal(require('crypto').createHash('sha256').update(js).digest('hex'),'cc89f710ecc544477dbe6bfea453fab752dafa1b1ab9770f523676e7b744b44a');
const document=new EventTarget(),window=new EventTarget();
Object.assign(window,{setTimeout,clearTimeout,setInterval,clearInterval});
const ctx=vm.createContext({window,document,navigator:{platform:'Win32'},location:{hash:'#/client/test',href:'https://example.invalid/#/client/test'},AbortController,console});
vm.runInContext(js.toString(),ctx);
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
for(const mode of ['original','patched','restored']){
 if(mode==='patched')vm.runInContext(fs.readFileSync(__dirname+'/jis.js','utf8'),ctx);
 if(mode==='restored')window.stopGuacJIS();
 out=[];
 tap('IntlYen','\\');tap('IntlRo','\\');
 fire('keydown','ShiftLeft','Shift',16,true);
 tap('IntlYen','|',true);tap('IntlRo','_',true);
 fire('keyup','ShiftLeft','Shift',16,false);
 console.log(mode,JSON.stringify(out));
 assert.deepStrictEqual(out,mode==='patched'?[165,-165,...base.slice(2)]:base);
}
