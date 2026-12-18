/* DotaSense 0.13.0 — МАГАЗИН: панель справа во всю высоту. Карта остаётся видна, и по ней можно ходить, не закрывая лавку. */
(function(){
'use strict';
if(!window.UI) return;
const {C,plate,cut,lin,diamond,text,fit,width,lines,icon,coin,rule,inside} = UI;
const lay0 = shopLayout;
shopLayout = function(){
  if(VW < 1100||VH < 560) return lay0.apply(this,arguments); const p = combatHudLayout().panel, guideW = 250, gap = 6, gw = Math.min(620,Math.max(492,VW*.38)), w = guideW+gw+14*2+12+14, x = VW-w-8, y = 62, full = p.x+p.w+30 < x, h = Math.min(820,(full?shopButtonRect().y-10:Math.min(p.y-14,shopButtonRect().y-8))-y), r = {x,y,w,h}, headerH = 52, tabsH = 40, gx = x+14+guideW+12, gy = y+headerH+tabsH+6, gh = h-headerH-tabsH-18, columns = Math.max(5,Math.floor((gw+gap)/(84+gap))), itemW = Math.floor((gw-gap*(columns-1))/columns), visibleRows = Math.max(1,Math.floor((gh+gap)/(84+gap))), cellH = Math.min(112,Math.floor((gh+gap)/visibleRows)-gap), totalRows = Math.max(1,Math.ceil(shopFilteredIds().length/columns));
  return {r,wide:true,compact:false,dock:true,guideW,detailsW:0,headerH,tabsH,footerH:0,gx,gy,gw,gh,cellH,itemW,gap,columns,visibleRows,totalRows};
};
const cl0 = shopCloseRect; shopCloseRect = function(L){ L = L||shopLayout(); return L.dock?{x:L.r.x+L.r.w-44,y:L.r.y+11,w:32,h:32}:cl0(L); };
const se0 = shopSearchRect; shopSearchRect = function(L){ L = L||shopLayout(); return L.dock?{x:L.gx,y:L.r.y+11,w:230,h:32}:se0(L); };
const tb0 = shopTabRect; shopTabRect = function(i,L){ L = L||shopLayout(); if(!L.dock) return tb0(i,L); const n = SHOP_TABS.length, w = (L.gw-5*(n-1))/n; return {x:L.gx+i*(w+5),y:L.r.y+L.headerH,w,h:34}; };
let sc = 0;
function draw(h){
  const L = shopLayout(); if(!L.dock) return false; const r = L.r, now = performance.now()/1000; shopScrollRow = clamp(shopScrollRow,0,Math.max(0,L.totalRows-L.visibleRows)); const ids = shopFilteredIds(), hid = shopHoveredId(L);
  plate(r.x,r.y,r.w,r.h,'solid',14,{gems:[[0,.5]],tint:'rgba(150,96,40,.22)',shadow:24}); text('ЛАВКА',r.x+26,r.y+28,27,'#fff3d2','left',{t:1,sp:2}); coin(r.x+130,r.y+27,8); text(shownGold(h),r.x+144,r.y+28,19,'#ffe08a');
  const s = shopSearchRect(L); plate(s.x,s.y,s.w,s.h,'slot',7,{plain:1,shadow:0,...(shopSearchFocus?{edge:'#ffe9b4'}:{})}); icon('lens',s.x+17,s.y+16,7,shopSearchFocus?'#ffe9b4':C.mute); const t = shopSearch||(shopSearchFocus?'':'Найти предмет'); const d = text(t,s.x+33,s.y+17,15,shopSearch?'#fff3d2':'#7d7668','left',{w:500,max:s.w-62}); if(shopSearchFocus&&Math.floor(now*2)%2===0){ ctx.fillStyle = '#ffe9b4'; ctx.fillRect(s.x+34+(shopSearch?width(d,15,{w:500}):0),s.y+8,1.5,16); } if(shopSearch) icon('close',s.x+s.w-15,s.y+16,5,C.gold);
  const c = shopCloseRect(L), hc = inside(c); plate(c.x,c.y,c.w,c.h,hc?'redHot':'red',7,{plain:1,shadow:4}); icon('close',c.x+16,c.y+16,6.5,'#fff3d8'); text('Esc',c.x-10,c.y+17,12.5,C.mute,'right',{w:500});
  SHOP_TABS.forEach((n,i) => { const q = shopTabRect(i,L), on = !shopGuideOpen&&shopTab===i, hv = inside(q); plate(q.x,q.y,q.w,q.h,on?'hot':'tile',6,{plain:1,shadow:3,...(on?{edge:'#ffe39a'}:{})}); text(n,q.x+q.w/2,q.y+q.h/2+1,12.5,on?'#fff3d2':hv?'#f0dfb8':'#b3a78f','center',{max:q.w-8}); if(on) diamond(ctx,q.x+q.w/2,q.y+q.h,4,'#ffd88a'); });
  /* советы для бойца */
  const gx = r.x+14, gh = L.gh+4; plate(gx,L.gy,L.guideW,gh,'slot',8,{plain:1,shadow:0}); text('Сборка для тебя',gx+13,L.gy+20,18,'#ffe9b4','left',{t:1}); const b = h.def&&CREATOR_BUILDS[h.def.id]; text(b?b.title:h.def?h.def.name:'',gx+13,L.gy+41,12.5,C.mute,'left',{w:400,max:L.guideW-26}); let last = -1;
  for(const q of shopGuideSlots(L)){ if(q.rect.y+q.rect.h > L.gy+gh-36) continue; if(q.heading!==last){ last = q.heading; text(q.cat,gx+13,q.heading+10,12.5,C.gold,'left',{w:500}); } const it = shopView(q.id), k = q.rect, ok = h.coins >= it.cost, own = shopOwnedCount(q.id); ctx.globalAlpha = ok||own?1:.5; drawItemIcon(it,k.x+k.w/2,k.y+k.h/2,k.w); ctx.globalAlpha = 1; if(hid===q.id){ cut(ctx,k.x-1,k.y-1,k.w+2,k.h+2,6); ctx.lineWidth = 2; ctx.strokeStyle = '#ffe9b4'; ctx.stroke(); } if(own) diamond(ctx,k.x+k.w-5,k.y+5,5,'#4fb85a'); }
  if(!b) lines('Для этого бойца пока нет готовой сборки.',L.guideW-26,14,{w:400}).forEach((l,i) => text(l,gx+13,L.gy+70+i*18,14,C.mute,'left',{w:400}));
  /* предметы */
  ctx.save(); ctx.beginPath(); ctx.rect(L.gx-6,L.gy-4,L.gw+12,L.gh+8); ctx.clip(); if(!ids.length) text('Ничего не нашлось',L.gx+L.gw/2,L.gy+60,20,C.mute,'center',{t:1});
  ids.forEach((id,i) => { const row = Math.floor(i/L.columns); if(row < shopScrollRow||row >= shopScrollRow+L.visibleRows) return; const it = shopView(id), q = shopItemRect(i,L), hv = hid===id, ok = h.coins >= it.cost, own = shopOwnedCount(id), z = Math.min(q.w-18,q.h-41); plate(q.x,q.y,q.w,q.h,hv?'hot':'tile',7,{plain:1,shadow:2,...(hv?{edge:'#fff0c4'}:ok?{}:{edge:'#4c4a46'})}); ctx.globalAlpha = ok?1:.46; drawItemIcon(it,q.x+q.w/2,q.y+7+z/2,z*(hv?1.06:1)); ctx.globalAlpha = 1; text(it.name,q.x+q.w/2,q.y+q.h-25,11.5,ok?'#e8dcc2':'#8f8778','center',{w:500,max:q.w-8}); const cw = width(String(it.cost),13.5), X = q.x+q.w/2-cw/2+6; coin(X-9,q.y+q.h-11,4.6); text(it.cost,X,q.y+q.h-10,13.5,ok?'#ffe08a':'#e58a7c','left');
    if(RECIPES[id]){ const rs = recipeStatus(h,id); plate(q.x+4,q.y+4,24,16,rs.missing.length?'gold':'green',4,{plain:1,shadow:0}); text(rs.have.length+'/'+RECIPES[id].parts.length,q.x+16,q.y+12.5,10.5,rs.missing.length?'#2c1904':'#fff','center',{sh:0}); } if(own){ diamond(ctx,q.x+q.w-11,q.y+11,9,'#1d5a22'); diamond(ctx,q.x+q.w-11,q.y+11,7.5,'#4fb85a'); text(own,q.x+q.w-11,q.y+12,10.5,'#fff','center'); } }); ctx.restore();
  if(L.totalRows > L.visibleRows){ const X = L.gx+L.gw+5, H = L.gh-4, th = Math.max(34,H*L.visibleRows/L.totalRows), to = (H-th)*shopScrollRow/(L.totalRows-L.visibleRows); sc += (to-sc)*.3; ctx.fillStyle = '#060708'; ctx.fillRect(X,L.gy,5,H); ctx.fillStyle = C.gold; ctx.fillRect(X,L.gy+sc,5,th); }
  return true;
}
window.Shop13 = {draw};
})();
