import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const code = readFileSync(new URL('./jisime@tknr/mode.js',import.meta.url),'base64');
const {classify} = await import('data:text/javascript;base64,'+code);
function mozc(...modes) {
    const choices = modes.map(m=>({get_key:()=> 'InputMode.'+m,get_state:()=>1}));
    const mode = {get_key:()=> 'InputMode', get_sub_props:()=>({get:i=>choices[i]})};
    return {type:'ibus', id:'mozc-jp', properties:{get:i=>[mode][i]}};
}
for(const m of ['Hiragana','Katakana','HalfWidthKatakana']) assert.equal(classify(mozc(m)),'K');
for(const m of ['Direct','WideLatin','Latin']) assert.equal(classify(mozc(m)),'A');
assert.equal(classify({type:'xkb'}),'A');
for(const s of [null,mozc(),mozc('Other'),mozc('Direct','Hiragana'),{...mozc('Latin'),id:'other'}])
    assert.equal(classify(s),'?');
console.log('OK InputMode');
