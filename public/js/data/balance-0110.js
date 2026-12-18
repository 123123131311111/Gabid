/* =========================================================
   DotaSense 0.11.0 — БАЛАНС: ближники против дальников.
   Подключается после balance-0108.js. Числа TUNE подобраны прогоном дуэлей «каждый с каждым» на уровнях 3, 9 и 16.
   • «Щит натиска»: ближник получает на 15% меньше урона от обычных атак героев, которые бьют его издалека (дальше 320);
     подошёл вплотную — бонуса нет, у дальника свой урон.
   • «Рывок»: ближник бежит на 10% быстрее, пока догоняет вражеского героя в пределах 750.
   • Сасыч: бьёт почти вдвое чаще, но каждый удар слабее.
   • Снайпер: «Выстрел в голову» замедляет слабее и не так сильно сбивает скорость атаки (в game.js).
   ========================================================= */
(function(){
'use strict';
if(typeof HERO_DEFS === 'undefined') return;
const B = window.__balance0110 = {farMul:0.85, farDist:320, chase:0.10, chaseDist:750};
const r2 = v => Math.round(v*100)/100;
const isMelee = d => d && d.atkRange > 0 && d.atkRange <= 250;
/* [здоровье, урон] — множители к итогам прошлых версий */
const TUNE = B.TUNE = {
  pyro:[1.2,1.15], warlord:[0.84,0.86], grisha:[1.12,1.1], golly:[1.18,1.18], sasych:[1.2,1.12],
  ilya:[0.82,0.82], malit:[1.05,1.05], arcady:[1.2,1.15], shadow:[1.14,1.14], electricGosha:[1.22,1.2],
  mo3gi:[0.86,0.84], tribupainer:[1.18,1.18], mageHunter:[1.14,1.12], regina:[0.91,0.91], yosyp:[0.85,0.84],
  dawnMaiden:[0.8,0.8], exileKnight:[0.86,0.84], juvsyut:[1.04,1.02], chip:[0.86,0.84], savely:[0.83,0.83],
  juggernaut:[0.85,0.84], earthshaker:[1.15,1.15], sniper:[1.15,0.97], vaspassir:[1.2,1.15], virsudi:[1.1,1.1],
  olex:[0.86,0.82], sensed:[0.86,0.84], psih:[0.96,0.95], marin:[1.12,1.12], vyselki:[0.76,0.72],
  prok:[0.86,0.82]
};
for(const d of HERO_DEFS){
  if(d.__bal0110) continue; d.__bal0110 = true;
  if(d.id === 'sasych'){ d.atkTime = 0.5; d.baseDmg = r2(d.baseDmg*0.70); d.dmgPerLvl = r2(d.dmgPerLvl*0.75); }
  const t = TUNE[d.id]; if(!t) continue;
  d.baseHp = Math.round(d.baseHp*t[0]); d.hpPerLvl = r2(d.hpPerLvl*t[0]); d.baseDmg = r2(d.baseDmg*t[1]); d.dmgPerLvl = r2(d.dmgPerLvl*t[1]);
}
const dmg0 = applyDamage;
applyDamage = function(target, amount, source){
  if(source && source.attack && amount > 0 && target && target.type === 'hero' && isMelee(target.def)){
    const h = source.source;
    if(h && h.type === 'hero' && h !== target && Math.hypot(h.x-target.x, h.y-target.y) > B.farDist) amount *= B.farMul;
  }
  return dmg0.call(this, target, amount, source);
};
const speed0 = Unit.prototype.getSpeed;
Unit.prototype.getSpeed = function(){
  let s = speed0.call(this);
  const t = this.attackTarget;
  if(t && this.type === 'hero' && t.type === 'hero' && !t.dead && isMelee(this.def)){
    const d = Math.hypot(t.x-this.x, t.y-this.y);
    if(d > 200 && d < B.chaseDist) s *= 1 + B.chase;
  }
  return s;
};
})();
