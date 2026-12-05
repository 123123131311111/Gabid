/* 0.10.8.2: подключается последним. Включает «ограничитель теней» на время отрисовки игрового мира. */
(function(){
'use strict';
const SG = window.SHADOW_GUARD;
if(!SG) return;
function guard(name){
  try {
    const orig = (0, eval)(name);
    if(typeof orig !== 'function') return;
    window.__sgTmp = function(){ const prev = SG.world; SG.world = true; try { return orig.apply(this, arguments); } finally { SG.world = prev; } };
    (0, eval)(name + ' = window.__sgTmp');
    delete window.__sgTmp;
  } catch(err) { console.warn('perf-late guard', name, err); }
}
['drawWorldObjects', 'fx973World', 'drawAmbientWorld', 'drawItemRangePreview'].forEach(guard);
})();
