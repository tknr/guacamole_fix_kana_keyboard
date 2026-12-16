// Guacamole 1.6.0, opt-in for the current client URL only.
// No storage, network calls or logging. Reload to remove.
(() => {
  'use strict';
  const route = location.href;
  if (!location.hash.startsWith('#/client/')) throw Error('Guacamole の接続画面で実行してください');
  if (window.stopGuacJIS) return;
  let held = false;
  const ac = new AbortController();
  function clear() { held = false; }
  function convert(e) {
    if (location.href !== route || e.code !== 'IntlYen') return;
    if (e.type === 'keydown' && !e.repeat) {
      held = e.key === '\\' && !e.shiftKey && !e.altKey && !e.ctrlKey &&
        !e.metaKey && !e.isComposing && e.keyCode !== 229;
    }
    if (!held) return;
    const n = e.type === 'keypress' ? 165 : 10092;
    Object.defineProperties(e, {
      key: {value:'¥'}, which: {value:n}, keyCode:{value:n},
      charCode:{value:e.type === 'keypress' ? 165 : 0}
    });
    if (e.type === 'keyup') clear();
  }
  const options = {capture:true,signal:ac.signal};
  for (const name of ['keydown','keypress','keyup']) window.addEventListener(name,convert,options);
  window.addEventListener('blur',clear,{signal:ac.signal});
  window.stopGuacJIS = () => { ac.abort(); delete window.stopGuacJIS; };
  window.addEventListener('hashchange',window.stopGuacJIS,{signal:ac.signal});
})();
