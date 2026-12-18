/* DotaSense 0.12.0 — пересмотр предметов. ↑ усилены те, что никто не брал; ↓ ослаблены те, без которых было не выиграть. */
(function(){
'use strict';
if(typeof SHOP_ITEMS === 'undefined') return;
const pc = n => x => n+' '+Math.round(x*100)+'%', nm = (n,u) => x => n+' '+String(Math.round(x*100)/100).replace('.',',')+(u||'');
const N = {cost:nm('цена'),damage:nm('урон'),cooldown:nm('перезарядка',' с'),hp:nm('здоровье'),speed:nm('скорость'),activeDuration:nm('действие',' с'),stunDuration:nm('оглушение',' с'),tickDamage:nm('урон в секунду'),damageResistance:pc('защита'),attackSpeed:pc('скорость атаки'),attackSpeedBonus:pc('скорость атаки'),cooldownReduction:pc('сокращение перезарядки'),manaRegen:pc('восстановление маны'),attackRange:nm('дальность'),auraDamage:nm('урон ауры'),burstDamage:nm('урон в секунду'),damageReduction:pc('снижение урона врагов')};
const CH = [], T = (id,kind,patch,desc,why) => { const i = SHOP_ITEMS[id]; if(!i) return; const was = {}; for(const k in patch) was[k] = i[k]; Object.assign(i,patch); const L = []; for(const k in patch) if(N[k] && was[k] !== patch[k]) L.push(N[k](was[k])+' → '+N[k](patch[k]).replace(/^[^\d]*/,'')); if(L.length && window.ITEM_CHANGES) (window.ITEM_CHANGES[id] ||= []).unshift({v:'0.12.0',t:(kind==='+'?'Усилен: ':'Ослаблен: ')+L.join(', ')+'.'}); if(desc) i.desc = desc; if(why && typeof GUIDE_ITEM_WHY !== 'undefined' && GUIDE_ITEM_WHY[id]) GUIDE_ITEM_WHY[id] = why; CH.push([id,kind]); };
/* ---------- ослаблены ---------- */
T('dagonEmpire','-',{cost:1900,damage:650,cooldown:16},'Активный: наносит выбранному вражескому бойцу 650 магического урона. КД 16 сек.','650 магического урона каждые 16 сек. — хорошо добивает.');
T('hatchet','-',{damage:12},'Пассивно: +12 урона. Активный: срубает ближайшее дерево в радиусе 150. КД 10 сек.');
T('arcadiaScar','-',{damage:160,cooldown:28},'Активный: на 7 сек. даёт +160 урона и ускоряет атаки в 3 раза относительно базовой скорости. КД 28 сек.','Активный: +160 урона и утроенная скорость атаки на 7 сек.');
T('munition','-',{attackSpeed:4.5},'Активный: на 3 сек. ускоряет атаки героя: +450% к скорости атаки. КД 18 сек.');
T('zamist','-',{damageResistance:.45,activeDuration:7},'Активный: на 7 секунд даёт +45% сопротивления урону, +100 к урону и +50 к скорости. КД 30 сек.','Замисть: +45% сопротивления урону, урон и скорость на 7 сек.');
SHOP_ITEMS.bkb.activeDuration = 10; SHOP_ITEMS.bkb.cooldown = 25; SHOP_ITEMS.mantledSteel.cooldown = 14;
T('bkb','-',{activeDuration:8,cooldown:40},'Активный: на 8 сек. снижает урон обычных атак на 72% и снимает оглушение. КД 40 сек.','БКБ: на 8 сек. режет урон атак на 72% и снимает оглушение.');
T('thoredHead','-',{cost:1900,stunDuration:2.2,tickDamage:160},'Активный: бросается в ближайшего врага (сначала в бойцов) и оглушает его на 2,2 сек., нанося 160 урона каждую секунду оглушения. Дальность 700. КД 20 сек.','Бросается в ближайшего врага: стан 2,2 сек. и 160 урона каждую секунду.');
T('ilyaHair','-',{stunDuration:2,cooldown:28},'Пассивно: +10 скорости, +60 урона и -20% урона от обычных атак. Активный: оглушает выбранного врага на 2 сек. КД 28 сек.','Оглушает цель на 2 сек. + урон и защита от атак.');
T('mantledSteel','-',{cooldown:20},'Активный: создаёт 3 точные копии героя на 7 секунд. КД 20 сек.');
T('evsyutinBrain','-',{cost:1900});
T('fingerBrain','-',{hp:300,attackSpeedBonus:.3},'Пассивно: +300 к максимальному и текущему здоровью и +30% к скорости атаки.');
T('enemy302','-',{cooldownReduction:.2},'Пассивно: сокращает перезарядку всех обычных способностей героя на 20%. На предметы не влияет.','-20% к перезарядке способностей.');
T('refresherOrb','-',{cooldown:95}); SHOP_ITEMS.refresherOrb.desc = SHOP_ITEMS.refresherOrb.desc.replace(/КД\s*80/g,'КД 95');
T('smolly','-',{cooldown:30},'Пассивно: +600 к максимальному и текущему здоровью. Активный: оглушает всех вражеских героев в радиусе 450 на 2 сек. КД 30 сек.');
T('windWaker','-',{cost:900});
T('gur','-',{damage:110},'Активный: подбрасывает выбранного врага на 0,8 сек. и даёт герою на 12 сек. +110 урона, +100 скорости передвижения и ускорение атак. КД 28 сек.');
/* ---------- усилены ---------- */
T('fangs','+',{damage:30},'Пассивно: +30 к урону обычных атак и +5 к урону каждой способности.','+30 к урону атак и +5 к урону способностей.');
T('manaTome','+',{manaRegen:.25},'Пассивно: увеличивает восстановление маны на 25%.','+25% к восстановлению маны — дёшево и полезно в начале.');
T('brainEye','+',{cost:1700,attackRange:160},'Пассивно: +160 к дальности атаки героя.','+160 к дальности атаки — для дальнобойных.');
T('eggGolly','+',{cost:1300,activeDuration:4},'Активный: на 4 секунды даёт +250 к скорости передвижения. КД 25 секунд.','+250 скорости на 4 сек. для рывка или отхода.');
T('dianaPants','+',{cost:3100,auraDamage:60}); SHOP_ITEMS.dianaPants.desc = SHOP_ITEMS.dianaPants.desc.replace(/небольшой урон \(35\)/,'урон (60)');
T('dianaKitty','+',{burstDamage:130,damageReduction:.12}); SHOP_ITEMS.dianaKitty.desc = SHOP_ITEMS.dianaKitty.desc.replace('на 9%','на 12%').replace(/\b100 (?=[а-я]*\s*урона|урона)/,'130 ');
if(typeof GUIDE_ITEM_WHY !== 'undefined'){ GUIDE_ITEM_WHY.dianaKitty = 'Круг -12% урона врагов вокруг героя; актив: 130 урона/сек. в круге 5 сек.'; GUIDE_ITEM_WHY.octarineCore = '+450 здоровья и маны, +6 маны/сек и -30% к перезарядке способностей и предметов.'; }
T('pt','+',{speed:55}); SHOP_ITEMS.pt.desc = SHOP_ITEMS.pt.desc.replace(/\+15 (к )?скорости/,'+55 $1скорости');
T('manaHooves','+',{cost:1000});
T('disperser','+',{cost:2200});
T('octarineCore','+',{cooldownReduction:.3}); SHOP_ITEMS.octarineCore.desc = SHOP_ITEMS.octarineCore.desc.replace(/([-−])25%/,'$130%');
T('girfsyutin','+',{cost:3700});
T('semenHead','+',{damage:110},'Пассивно: +110 к урону.','+110 урона за 1200 — дешёвая прибавка к урону.');
/* ---------- рецепты: цена = части + сборка ---------- */
if(typeof RECIPES !== 'undefined'){
  if(RECIPES.superBlink) RECIPES.superBlink.fee = 900;
  for(let k=0;k<2;k++) for(const id in RECIPES){ const r = RECIPES[id], it = SHOP_ITEMS[id]; if(!it) continue; const sum = r.parts.reduce((a,p)=>a+(SHOP_ITEMS[p]?(SHOP_ITEMS[p].totalCost||SHOP_ITEMS[p].cost):0),0)+r.fee; it.cost = it.totalCost = sum; if(it.recipe) it.recipe.fee = r.fee; }
  if(SHOP_ITEMS.superBlink) SHOP_ITEMS.superBlink.desc = SHOP_ITEMS.superBlink.desc.replace('1400 монет','900 монет');
  T('archmageRobe','-',{cooldownReduction:.32}); SHOP_ITEMS.archmageRobe.desc = SHOP_ITEMS.archmageRobe.desc.replace(/35%/,'32%');
}
/* карточки магазина — копии, обновляем и их */
if(typeof SHOP_ITEM_VIEWS !== 'undefined'){ for(const v of SHOP_ITEM_VIEWS) if(SHOP_ITEMS[v.id]) for(const k in SHOP_ITEMS[v.id]){ const d = Object.getOwnPropertyDescriptor(v,k); if(!d || d.writable) v[k] = SHOP_ITEMS[v.id][k]; } if(typeof shopViewById !== 'undefined') shopViewById = null; }
})();
