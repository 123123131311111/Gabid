/* 0.10.8.2: «ограничитель теней».
   Эффекты способностей рисуются с ctx.shadowBlur на каждом луче, кольце и искре — это гауссово размытие
   на каждую фигуру, самая дорогая операция canvas. У Гриши (взрывы стихий при каждом касте и смене сфер)
   это давало 1–4 FPS. Теперь в игровом мире размытые тени не считаются: свечение даёт общий bloom-проход
   и динамический свет (один раз на весь кадр), а не сотни отдельных размытий. В интерфейсе тени
   ограничены 6 px — текст и кнопки выглядят так же. В меню и при отрисовке спрайтов в кэш — без изменений. */
(function(){
'use strict';
const P = CanvasRenderingContext2D.prototype;
const d = Object.getOwnPropertyDescriptor(P, 'shadowBlur');
if(!d || !d.set) return;
const SG = window.SHADOW_GUARD = {world: false, on: true, skipped: 0};
let main = null;
Object.defineProperty(P, 'shadowBlur', {
  configurable: true, enumerable: d.enumerable,
  get(){ return d.get.call(this); },
  set(v){
    if(SG.on && v > 0){
      if(!main){ try { main = window.canvas && window.canvas.getContext ? window.canvas : document.getElementById('game'); } catch(e){} }
      if(main && this.canvas === main && typeof gameState !== 'undefined' && gameState !== 'menu'){
        if(SG.world){ SG.skipped++; v = 0; }
        else if(v > 6) v = 6;
      }
    }
    d.set.call(this, v);
  }
});
})();
