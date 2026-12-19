'use strict';
/* DotaSense 0.11.0 — сервер: раздача файлов, аккаунты, лобби и матч.
   Как устроен онлайн:
   - у каждого игрока есть постоянный id и ключ: обрыв связи или F5 возвращают его в тот же матч;
   - своим героем управляет сам игрок (его клиент — источник правды о позиции, HP и смерти);
   - крипов, лес, Рошана, башни и ботов считает один клиент — «хост мира»; остальные видят то же самое.
     Хост вышел или завис — мир сразу подхватывает другой игрок;
   - сервер хранит HP строений, счёт, часы матча, варды и снимки героев для возвращения. */
const path = require('path');
const fs = require('fs');
const zlib = require('zlib');
const crypto = require('crypto');
/* библиотеки: обычные из node_modules, а если хостинг не выполнил npm install — вшитая копия server-libs.js */
const lib = require('./libs');
const express = lib('express');
const http = require('http');
const { Server } = lib('socket.io');
const accounts = require('./accounts');
const MAP = require('./public/js/data/map-layout.js');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { pingInterval:5000, pingTimeout:8000, maxHttpBufferSize:2e5, serveClient:false, perMessageDeflate:false, cors:{ origin:true, methods:['GET','POST'] } });
const PORT = process.env.PORT || 3000;
accounts.connect().catch(() => console.error('accounts: MongoDB unavailable; account API will retry when requested'));

/* true — без аккаунта можно играть в обычных лобби как «Гость-1234»; в рейтинг гостей не пускает */
const ALLOW_GUESTS = true;
const SLOTS_PER_TEAM = 4;
const MAX_SLOTS = SLOTS_PER_TEAM * 2;
const MODE_SIZES = {'1v1':1,'2v2':2,'3v3':3,'4v4':4};
const RULESETS = ['turbo','allpick'];
const WORLD_SIZE = MAP.WORLD;
const BASES = MAP.bases;
const TICK_MS = 33;               /* 30 раз в секунду: чем чаще рассылка, тем меньше лишняя задержка */
const AWAY_AFTER = 4000;          /* через сколько мс после обрыва героем начинает играть бот */
const LOBBY_GRACE = 15000;        /* сколько держим место в лобби после обрыва */
const EMPTY_ROOM_TTL = 60000;     /* матч без единого игрока живёт ещё минуту */
const HOST_STALL = 6000;          /* хост мира молчит дольше — передаём мир другому */
const RANKED_TOWER_HP = 2.1;
const HERO_IDS = ['pyro','warlord','grisha','golly','sasych','ilya','malit','arcady','illusionist','shadow','electricGosha','mo3gi','tribupainer','mageHunter','regina','yosyp','dawnMaiden','exileKnight','juvsyut','chip','savely','juggernaut','earthshaker','sniper','vaspassir','virsudi','olex','sensed','psih','marin','vyselki','prok'];

const rooms = Object.create(null);
const playerRoom = new Map();     /* id игрока -> комната */
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const num = (v, lo, hi, d=0) => Number.isFinite(v) ? clamp(v, lo, hi) : d;
const makeRoomId = () => { let id; do { id = Math.random().toString(36).slice(2, 8).toUpperCase(); } while(id.length < 6 || rooms[id]); return id; };
const pidOf = socket => socket.data.pid || null;
const roomOf = socket => rooms[playerRoom.get(pidOf(socket))];
const toPlayer = (id, ...args) => { const p = rooms[playerRoom.get(id)]?.players[id]; if(p && p.sid) io.to(p.sid).emit(...args); };

/* Частые сообщения (позиции, мир): если у игрока забит канал — пропускаем ему этот кадр, а не копим очередь */
function stream(room, ev, data, exceptSid){
  for(const p of humansOf(room)){
    if(!p.sid || p.sid === exceptSid) continue;
    const s = io.sockets.sockets.get(p.sid);
    if(s && s.conn.writeBuffer.length < 12) s.emit(ev, data);
  }
}

/* ===================== HTTP ===================== */
app.use('/api', (req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if(req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.get('/api/healthz', (_req, res) => res.json({ status:'ok' }));
app.use((req, res, next) => { if(!accounts.handle(req, res)) next(); });
/* Сжатие + кэш. Версия каждого файла (?v=) считается из его содержимого, поэтому браузер качает игру один раз,
   а после любой правки файла сам берёт новую — руками ничего менять не надо. */
const PUB = path.join(__dirname, 'public');
const TYPES = {'.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml'};
const fileCache = new Map();
function textFile(rel){
  const file = path.join(PUB, rel);
  if(!file.startsWith(PUB + path.sep)) return null;
  let st; try { st = fs.statSync(file); } catch(_) { return null; }
  if(!st.isFile()) return null;
  const isHtml = rel.endsWith('.html'), old = fileCache.get(rel);
  if(old && old.m === st.mtimeMs && !isHtml) return old;
  let body = fs.readFileSync(file);
  if(isHtml) body = Buffer.from(body.toString('utf8').replace(/(src|href)="(\.\/[^"?]+\.(?:js|css))(?:\?[^"]*)?"/g, (m, at, u) => { const f = textFile(u.slice(2)); return f ? at + '="' + u + '?v=' + f.tag + '"' : m; }));
  const tag = crypto.createHash('sha1').update(body).digest('hex').slice(0, 12);
  if(old && old.tag === tag){ old.m = st.mtimeMs; return old; }
  const entry = {m:st.mtimeMs, tag, body, gz:zlib.gzipSync(body, {level:7}), br:null, type:TYPES[path.extname(rel)]};
  zlib.brotliCompress(body, {params:{[zlib.constants.BROTLI_PARAM_QUALITY]:9}}, (err, br) => { if(!err) entry.br = br; });
  fileCache.set(rel, entry);
  return entry;
}
app.use((req, res, next) => {
  if(req.method !== 'GET' && req.method !== 'HEAD') return next();
  let rel; try { rel = decodeURIComponent(req.path).slice(1) || 'index.html'; } catch(_) { return next(); }
  if(!TYPES[path.extname(rel)]) return next();
  const f = textFile(path.normalize(rel)); if(!f) return next();
  const enc = String(req.headers['accept-encoding'] || ''), etag = '"' + f.tag + '"';
  res.setHeader('Content-Type', f.type); res.setHeader('ETag', etag); res.setHeader('Vary', 'Accept-Encoding');
  res.setHeader('Cache-Control', req.query.v === f.tag ? 'public, max-age=31536000, immutable' : 'no-cache');
  if(req.headers['if-none-match'] === etag) return res.status(304).end();
  let out = f.body;
  if(f.br && /\bbr\b/.test(enc)){ out = f.br; res.setHeader('Content-Encoding', 'br'); }
  else if(/\bgzip\b/.test(enc)){ out = f.gz; res.setHeader('Content-Encoding', 'gzip'); }
  res.setHeader('Content-Length', out.length);
  req.method === 'HEAD' ? res.end() : res.end(out);
});
app.use(express.static(PUB, { maxAge:'7d' }));

/* ===================== ЛОББИ ===================== */
function createRoom(hostId, hostNick=''){
  const room = {id:makeRoomId(), hostId, started:false, over:false, players:Object.create(null), emptyAt:0,
    settings:{name:(hostNick ? 'Лобби ' + hostNick : 'Лобби').slice(0,28), mode:'3v3', ruleset:'turbo', fillBots:true, ranked:false}};
  rooms[room.id] = room;
  return room;
}
const teamSize = room => MODE_SIZES[room.settings.mode] || 3;
const humansOf = room => Object.values(room.players).filter(player => !player.bot);
const slotTeam = slot => Math.floor(slot / SLOTS_PER_TEAM);
function freeSlotsOf(room, team){
  const used = new Set(Object.values(room.players).map(player => player.slot));
  const result = [];
  for(let i=0;i<teamSize(room);i++){ const slot = team*SLOTS_PER_TEAM+i; if(!used.has(slot)) result.push(slot); }
  return result;
}
function findOpenRoom(){ return Object.values(rooms).find(room => !room.started && humansOf(room).length < teamSize(room)*2); }
function createLobbyPlayer(id, slot, identity={}){
  const frame = ['iron','veteran','dominion','legend'].includes(identity.frame) ? identity.frame : 'iron';
  return {
    id, slot, team:slot < 0 ? -1 : slotTeam(slot), bot:false, hero:null,
    key:crypto.randomBytes(12).toString('hex'), sid:null, offAt:0, away:false, left:false,
    nick:typeof identity.nick === 'string' ? identity.nick.slice(0,16) : '',
    title:typeof identity.title === 'string' ? identity.title.slice(0,32) : '',
    frame
  };
}
function nextOpenSlot(room){
  const light = freeSlotsOf(room, 0), dark = freeSlotsOf(room, 1);
  const players = humansOf(room);
  const counts = [players.filter(player => player.team === 0).length, players.filter(player => player.team === 1).length];
  const order = counts[0] <= counts[1] ? [light, dark] : [dark, light];
  for(const list of order) if(list.length) return list[0];
  return undefined;
}
function pickFreeHero(room, preferred){
  const taken = new Set(Object.values(room.players).map(player => player.hero).filter(Boolean));
  if(preferred && HERO_IDS.includes(preferred) && !taken.has(preferred)) return preferred;
  const pool = HERO_IDS.filter(id => !taken.has(id));
  return pool[Math.floor(Math.random()*pool.length)] || HERO_IDS[0];
}
/* После смены режима/размера лобби: игроки, которым не хватило места, становятся «неопределившимися». */
function repackRoom(room){
  const size = teamSize(room);
  const people = humansOf(room);
  const keep = [];
  for(const player of people){
    const ok = player.slot >= 0 && (player.slot % SLOTS_PER_TEAM) < size;
    if(ok) keep.push(player); else { player.slot = -1; player.team = -1; }
  }
  for(const player of people){
    if(player.slot >= 0) continue;
    const slot = nextOpenSlot(room);
    if(Number.isInteger(slot)){ player.slot = slot; player.team = slotTeam(slot); }
  }
}
const publicPlayer = p => ({id:p.id, slot:p.slot, team:p.team, bot:!!p.bot, hero:p.hero, heroId:p.hero, nick:p.nick, title:p.title, frame:p.frame, away:!!p.away});
function lobbyPayload(room){
  return {roomId:room.id, hostId:room.hostId, started:room.started, settings:{...room.settings}, teamSize:teamSize(room),
    players:Object.values(room.players).map(publicPlayer)};
}
function emitLobby(room){ io.to(room.id).emit('lobbyUpdate', lobbyPayload(room)); }
function emitOnlineCount(){ io.emit('update-online', {count:io.engine.clientsCount}); }
function destroyRoom(room){
  for(const id of Object.keys(room.players)) if(playerRoom.get(id) === room.id) playerRoom.delete(id);
  io.in(room.id).socketsLeave(room.id);
  delete rooms[room.id];
}
function removeFromLobby(room, id, reason){
  const p = room.players[id]; if(!p) return;
  delete room.players[id]; playerRoom.delete(id);
  const target = p.sid && io.sockets.sockets.get(p.sid);
  if(target){ target.leave(room.id); target.data.pid = null; if(reason) target.emit('room:left', {reason}); }
  if(!humansOf(room).length) destroyRoom(room);
  else { if(room.hostId === id) room.hostId = humansOf(room)[0].id; emitLobby(room); }
}

/* ===================== МАТЧ ===================== */
function startRoom(room){
  if(!room || room.started) return false;
  const humans = humansOf(room);
  if(!humans.length || humans.some(player => player.slot < 0 || !player.hero)) return false;
  const counts = [0,1].map(t => humans.filter(player => player.team === t).length);
  if(!room.settings.fillBots){
    if(humans.length < 2 || !counts[0] || !counts[1] || Math.abs(counts[0]-counts[1]) > 1) return false;
  } else {
    for(const team of [0,1]) for(const slot of freeSlotsOf(room, team)){
      const id = 'bot:' + room.id + ':' + slot;
      room.players[id] = {id, slot, team, bot:true, hero:pickFreeHero(room), nick:'Бот', title:'', frame:'iron'};
    }
  }
  room.started = true; room.startedAt = Date.now(); room.goAt = 0; room.seed = (Math.random()*1e9) | 0;
  const hpMul = room.settings.ruleset === 'allpick' ? 2.5 : 1;
  const towerHp = Math.round(6000 * (room.settings.ranked ? Math.min(hpMul, RANKED_TOWER_HP) : hpMul)), raxHp = Math.round(2800 * hpMul), ancientHp = Math.round(43200 * 1.08 * hpMul);
  room.towers = Object.create(null);
  const add = (id, team, hp, p) => { room.towers[id] = {id, team, hp, maxHp:hp, alive:true, x:p.x, y:p.y}; };
  for(const t of MAP.towers) add(`tower:${t.team}:${t.lane}:${t.tier}`, t.team, towerHp, t);
  for(const team of [0,1]){
    for(const b of MAP.barracks[team]) add(`rax:${team}:${b.lane}`, team, raxHp, b);
    add(`ancient:${team}`, team, ancientHp, BASES[team]);
  }
  room.state = Object.create(null); room.bySlot = [];
  for(const m of Object.values(room.players)){
    const a = ((m.slot % SLOTS_PER_TEAM)/SLOTS_PER_TEAM)*Math.PI*2, u = 340 + Math.cos(a)*95, v = 340 + Math.sin(a)*95;
    const st = {id:m.id, slot:m.slot, team:m.team, bot:m.bot, alive:true, x:m.team === 0 ? u : WORLD_SIZE-v, y:m.team === 0 ? WORLD_SIZE-v : u,
      gold:600, k:0, d:0, a:0, dmgLog:Object.create(null), row:null, snap:null, dirty:false};
    room.state[m.id] = st; room.bySlot[m.slot] = st; m.ready = false;
  }
  room.hostId = pickHost(room); room.hostSeen = Date.now();
  for(const m of humans) sendBegin(room, m);
  return true;
}
function sendBegin(room, m, resume){
  toPlayer(m.id, 'match:begin', {id:m.id, roomId:room.id, hostId:room.hostId, seed:room.seed, settings:{...room.settings}, resume:!!resume,
    roster:Object.values(room.players).map(publicPlayer), state:fullState(room), snap:resume ? room.state[m.id].snap : null});
}
const elapsed = room => room.goAt ? Math.max(0, Date.now() - room.goAt) : 0;
function fullState(room){
  return {m:elapsed(room), over:room.over ? room.winner : null,
    players:Object.values(room.state).map(p => ({id:p.id, slot:p.slot, x:Math.round(p.x), y:Math.round(p.y), alive:p.alive, gold:p.gold, k:p.k, d:p.d, a:p.a, row:p.row, snap:p.snap})),
    towers:Object.values(room.towers).map(t => [t.id, t.hp, t.maxHp, t.alive ? 1 : 0])};
}
const online = p => !p.bot && !!p.sid && !p.left;
/* Хост мира: видимая вкладка важнее скрытой, текущий хост — при равенстве остаётся */
function pickHost(room, skip){
  const list = humansOf(room).filter(p => online(p) && p.id !== skip);
  if(!list.length) return room.hostId;
  list.sort((a,b) => (a.hidden?1:0)-(b.hidden?1:0) || (b.id===room.hostId?1:0)-(a.id===room.hostId?1:0) || (a.rtt||99)-(b.rtt||99));
  return list[0].id;
}
function setHost(room, id){
  if(!id || id === room.hostId) return;
  room.hostId = id; room.hostSeen = Date.now();
  sendRoster(room);
}
function sendRoster(room){ io.to(room.id).emit('roster', {hostId:room.hostId, roster:Object.values(room.players).map(publicPlayer)}); }
const controls = (room, pid, slot) => {        /* может ли игрок pid говорить за героя в этом слоте */
  const st = room.bySlot[slot]; if(!st) return null;
  if(st.id === pid) return st;
  const m = room.players[st.id];
  return room.hostId === pid && (m.bot || m.away) ? st : null;
};
const ownerOf = (room, st) => { const m = room.players[st.id]; return m.bot || m.away ? room.hostId : st.id; };
function endMatch(room, winner){
  if(room.over) return;
  room.over = true; room.winner = winner; room.overAt = Date.now();
  io.to(room.id).emit('over', {winner});
}
function hurtTower(room, id, amount, bySlot){
  const t = room.towers[id];
  if(!t || !t.alive || room.over || !(amount > 0)) return;
  const by = room.bySlot[bySlot]; if(by && by.team === t.team) return;
  t.hp = Math.max(0, t.hp - Math.min(amount, 6000)); t.dirty = true;
  if(t.hp <= 0){
    t.alive = false; t.dirty = false;
    io.to(room.id).emit('tw', [[t.id, 0, t.maxHp, 0, by ? by.slot : -1]]);
    if(id.startsWith('ancient:')) endMatch(room, 1 - t.team);
  }
}
/* «Смерть» сообщает только хозяин героя; сервер один раз считает убийство, смерть и помощь */
function heroDied(room, victim, bySlot, respawn){
  if(!victim.alive || room.over) return;
  const now = Date.now();
  victim.alive = false; victim.d++;
  let killer = room.bySlot[bySlot]; if(killer && killer.team === victim.team) killer = null;
  if(killer) killer.k++;
  const maxHp = victim.row ? victim.row[5] : 900, as = [];
  for(const [slot, e] of Object.entries(victim.dmgLog)){
    const h = room.bySlot[slot];
    if(!h || h === killer || h.team === victim.team || now - e.t > 10000 || e.n < maxHp*.2) continue;
    h.a++; as.push(h.slot);
  }
  victim.dmgLog = Object.create(null);
  io.to(room.id).emit('kill', {v:victim.slot, by:killer ? killer.slot : -1, as, r:num(respawn, 0, 120, 8), sc:Object.values(room.state).map(p => [p.slot, p.k, p.d, p.a])});
}
const WARD_CFG = {cost:50, duration:150, radius:900, castRange:900, maxStack:4, maxPerTeam:6, minGap:160, baseBan:520, edge:80};
function handleWardBuy(socket, data, ack){
  const reply = typeof ack === 'function' ? ack : () => {};
  const room = roomOf(socket); const player = room?.state?.[pidOf(socket)];
  if(!room || !room.started || !player || player.bot) return reply({ok:false, reason:'state'});
  if(!player.alive) return reply({ok:false, reason:'dead'});
  const now = Date.now();
  if(now - (player.wardBuyAt || 0) < 150) return reply({ok:false, reason:'busy'});
  player.wardBuyAt = now;
  const have = clamp(Math.floor(Number(data && data.have) || 0), 0, WARD_CFG.maxStack);
  player.wardStock = Math.min(player.wardStock || 0, have);   /* клиент мог продать стопку */
  if(player.wardStock >= WARD_CFG.maxStack) return reply({ok:false, reason:'full'});
  if((Number(player.gold) || 0) < WARD_CFG.cost) return reply({ok:false, reason:'gold', cost:WARD_CFG.cost});
  player.gold -= WARD_CFG.cost;
  player.goldHoldUntil = now + 1500; player.gold0 = player.gold;
  player.wardStock++;
  player.wardRefundable = true;
  reply({ok:true, cost:WARD_CFG.cost, stock:player.wardStock});
}
function handleWardDiscard(socket){   /* клиент не смог выдать предмет (слот занят) — возврат */
  const room = roomOf(socket); const player = room?.state?.[pidOf(socket)];
  if(!room || !player || !player.wardRefundable || !(player.wardStock > 0)) return;
  if(Date.now() - (player.wardBuyAt || 0) > 5000) return;
  player.wardRefundable = false;
  player.wardStock--; player.gold += WARD_CFG.cost; player.goldHoldUntil = 0;
}
function handleWardPlace(socket, data, ack){
  const reply = typeof ack === 'function' ? ack : () => {};
  const room = roomOf(socket); const player = room?.state?.[pidOf(socket)];
  if(!room || !room.started || !player || player.bot) return reply({ok:false, reason:'state'});
  const rid = String(data && data.rid || '').slice(0,24);
  if(rid && player.wardLastRid === rid) return reply(player.wardLastRes || {ok:false, reason:'dup'});   /* повтор/двойной клик */
  const done = res => { player.wardLastRid = rid; player.wardLastRes = res; reply(res); };
  if(!player.alive) return done({ok:false, reason:'dead'});
  if(!(player.wardStock > 0)) return done({ok:false, reason:'stock'});
  const x = Number(data && data.x), y = Number(data && data.y);
  if(!Number.isFinite(x) || !Number.isFinite(y) || x < WARD_CFG.edge || y < WARD_CFG.edge ||
     x > WORLD_SIZE - WARD_CFG.edge || y > WORLD_SIZE - WARD_CFG.edge) return done({ok:false, reason:'bounds'});
  if(Math.hypot(x - player.x, y - player.y) > WARD_CFG.castRange + 300) return done({ok:false, reason:'far'});
  for(const base of BASES) if(Math.hypot(x - base.x, y - base.y) < WARD_CFG.baseBan) return done({ok:false, reason:'base'});
  for(const tower of Object.values(room.towers || {}))
    if(tower.alive && Math.hypot(x - tower.x, y - tower.y) < 60) return done({ok:false, reason:'blocked'});
  room.wards = room.wards || [];
  const mine = room.wards.filter(w => w.team === player.team);
  if(mine.length >= WARD_CFG.maxPerTeam) return done({ok:false, reason:'limit'});
  if(mine.some(w => Math.hypot(x - w.x, y - w.y) < WARD_CFG.minGap)) return done({ok:false, reason:'near'});
  room.wardSeq = (room.wardSeq || 0) + 1;
  const ward = {id:'w' + room.wardSeq, team:player.team, owner:player.id, x, y, expiresAt:Date.now() + WARD_CFG.duration * 1000};
  room.wards.push(ward);
  player.wardStock--;
  player.wardRefundable = false;
  const payload = {id:ward.id, x:ward.x, y:ward.y, life:WARD_CFG.duration};
  for(const member of humansOf(room))
    if(member.team === player.team && member.id !== player.id) toPlayer(member.id, 'ward:placed', payload);
  done({ok:true, ward:payload});
}
function tickWards(room){
  if(!room.wards || !room.wards.length) return;
  const now = Date.now();
  const expired = room.wards.filter(w => w.expiresAt <= now);
  if(!expired.length) return;
  room.wards = room.wards.filter(w => w.expiresAt > now);
  for(const ward of expired) for(const member of humansOf(room)) if(member.team === ward.team) toPlayer(member.id, 'ward:expired', {id:ward.id});
}
function tickRoom(room, now){
  const people = humansOf(room);
  for(const p of people) if(!room.started && !p.sid && now - p.offAt > LOBBY_GRACE){ removeFromLobby(room, p.id); if(!rooms[room.id]) return; }
  if(!room.started) return;
  const live = people.filter(online);
  if(!live.length){ if(!room.emptyAt) room.emptyAt = now; if(now - room.emptyAt > (people.some(p => !p.left) && !room.over ? EMPTY_ROOM_TTL : 0)) destroyRoom(room); return; }
  room.emptyAt = 0;
  if(room.over){ if(now - room.overAt > 120000) destroyRoom(room); return; }
  if(!room.goAt && (live.every(p => p.ready) || now - room.startedAt > 15000)){ room.goAt = now; io.to(room.id).emit('go', {m:0}); }
  let changed = false;
  for(const p of people){
    const away = p.left || (!p.sid && now - p.offAt > AWAY_AFTER);
    if(away !== p.away){ p.away = away; changed = true; }
  }
  const host = room.players[room.hostId];
  if(!host || !online(host) || (live.length > 1 && now - room.hostSeen > HOST_STALL)){
    const next = pickHost(room, live.length > 1 ? room.hostId : null);
    if(next !== room.hostId){ room.hostId = next; changed = true; }
    room.hostSeen = now;
  }
  if(changed) sendRoster(room);
  tickWards(room);
  const rows = [];
  for(const st of Object.values(room.state)) if(st.dirty){ st.dirty = false; rows.push(st.row); }
  const msg = {m:elapsed(room), h:rows}; room.tickN = (room.tickN || 0) + 1;
  if(room.tickN % 45 === 1) msg.q = Object.values(room.state).map(st => [st.slot, Math.round((room.players[ownerOf(room, st)] || {}).rtt || 0)]).concat([[-1, Math.round((host && host.rtt) || 0)]]);
  if(rows.length || room.tickN % 6 === 0 || msg.q) stream(room, 'st', msg);
  const tw = []; for(const t of Object.values(room.towers)) if(t.dirty){ t.dirty = false; tw.push([t.id, Math.round(t.hp), t.maxHp, 1, -1]); }
  if(tw.length) io.to(room.id).emit('tw', tw);
}

/* ===================== СОКЕТЫ ===================== */
function attach(socket, room, p){
  const old = p.sid && p.sid !== socket.id && io.sockets.sockets.get(p.sid);
  if(old){ old.data.pid = null; old.leave(room.id); old.emit('room:left', {reason:'Игра открыта в другой вкладке.'}); }
  p.sid = socket.id; p.offAt = 0; p.hidden = false; socket.data.pid = p.id;
  socket.join(room.id); playerRoom.set(p.id, room.id);
  socket.emit('session', {id:p.id, key:p.key});
}
let guestSeq = 1000 + Math.floor(Math.random()*8000);
io.on('connection', socket => {
  emitOnlineCount();
  /* Любая ошибка в одном сообщении не должна ронять сервер */
  const on = (ev, fn) => socket.on(ev, (...args) => { try { const r = fn(...args); if(r && r.catch) r.catch(err => console.error('socket', ev, err)); } catch(err) { console.error('socket', ev, err); } });
  on('ping:t', cb => { if(typeof cb === 'function') cb(); });
  on('rtt', ms => { const p = roomOf(socket)?.players[pidOf(socket)]; if(p) p.rtt = num(ms, 0, 5000, 99); });
  on('resume', (data, ack) => {
    const done = typeof ack === 'function' ? ack : () => {};
    const id = data && String(data.id || ''), room = rooms[playerRoom.get(id)], p = room && room.players[id];
    if(!p || p.bot || p.left || p.key !== data.key || room.over) return done({ok:false});
    const wasAway = p.away;
    attach(socket, room, p);
    if(!room.started){ emitLobby(room); return done({ok:true}); }
    p.away = false; p.ready = true;
    if(!data.live) sendBegin(room, p, true);
    sendRoster(room);
    done({ok:true, started:true, away:wasAway, state:fullState(room)});
  });
  on('match:join', async data => {
    data = data || {};
    const cur = roomOf(socket);
    if(cur){
      if(!cur.started) return emitLobby(cur);
      leaveMatch(cur, pidOf(socket), socket);
    }
    if(socket.data.joining) return;
    socket.data.joining = true;
    let profile = null, failed = false;
    try { if(data.accountToken) profile = await accounts.profileForToken(data.accountToken); }
    catch(err) { failed = true; console.error('accounts: multiplayer authentication failed', err && err.name ? err.name : 'Error'); }
    finally { socket.data.joining = false; }
    if(!socket.connected) return;
    if(!profile){
      if(!ALLOW_GUESTS) return socket.emit('room:error', failed ? {code:'ACCOUNT_CHECK_FAILED', message:'Не удалось проверить аккаунт. Попробуйте ещё раз.'} : {code:'ACCOUNT_REQUIRED', message:'Для игры в мультиплеер войдите в аккаунт.'});
      profile = {nick:'Гость-' + (++guestSeq), guest:true};
    }
    const code = String(data.code || '').trim().toUpperCase().slice(0, 8);
    let room;
    if(code){
      room = rooms[code];
      if(!room) return socket.emit('room:error', {message:'Лобби ' + code + ' не найдено. Проверьте код.'});
      if(room.started) return socket.emit('room:error', {message:'В лобби ' + code + ' матч уже идёт.'});
    } else if(!data.create) room = Object.values(rooms).find(r => !r.started && !(r.settings.ranked && profile.guest) && Number.isInteger(nextOpenSlot(r)));
    if(room && room.settings.ranked && profile.guest) return socket.emit('room:error', {code:'ACCOUNT_REQUIRED', message:'В рейтинговое лобби нужен аккаунт.'});
    if(room && !Number.isInteger(nextOpenSlot(room))) return socket.emit('room:error', {message:'Лобби заполнено.'});
    const id = 'p' + crypto.randomBytes(6).toString('hex');
    room = room || createRoom(id, profile.nick);
    const p = createLobbyPlayer(id, nextOpenSlot(room), profile);
    p.guest = !!profile.guest; p.hero = pickFreeHero(room);
    room.players[id] = p;
    if(!room.players[room.hostId]) room.hostId = id;
    attach(socket, room, p); emitLobby(room);
  });
  on('room:select', data => {
    const room = roomOf(socket), pid = pidOf(socket), player = room?.players?.[pid];
    if(!room || room.started || !player || !data) return;
    const others = Object.values(room.players).filter(o => o.id !== pid);
    if(Number.isInteger(data.slot) && data.slot >= 0 && data.slot < MAX_SLOTS && (data.slot % SLOTS_PER_TEAM) < teamSize(room) && !others.some(o => o.slot === data.slot)){ player.slot = data.slot; player.team = slotTeam(data.slot); }
    if(typeof data.heroId === 'string' && HERO_IDS.includes(data.heroId) && others.filter(o => o.hero === data.heroId).length < (room.settings.ranked ? 1 : 2)) player.hero = data.heroId;
    emitLobby(room);
  });
  /* Настройки лобби — только владелец комнаты. */
  on('room:settings', data => {
    const room = roomOf(socket);
    if(!room || room.started || !data) return;
    if(room.hostId !== pidOf(socket)) return socket.emit('room:error',{message:'Настройки меняет только владелец лобби.'});
    if(typeof data.mode === 'string' && MODE_SIZES[data.mode]) room.settings.mode = data.mode;
    if(typeof data.ruleset === 'string' && RULESETS.includes(data.ruleset)) room.settings.ruleset = data.ruleset;
    if(typeof data.fillBots === 'boolean') room.settings.fillBots = data.fillBots;
    if(typeof data.ranked === 'boolean'){
      if(data.ranked && humansOf(room).some(p => p.guest)) socket.emit('room:error', {message:'Рейтинг недоступен: в лобби есть гости без аккаунта.'});
      else room.settings.ranked = data.ranked;
    }
    if(room.settings.ranked){
      room.settings.mode = '4v4'; room.settings.ruleset = 'allpick'; room.settings.fillBots = true;
      /* В рейтинге герои уникальны: повторы переназначаем. */
      const seen = new Set();
      for(const member of humansOf(room)){
        if(member.hero && seen.has(member.hero)){ member.hero = null; member.hero = pickFreeHero(room); }
        seen.add(member.hero);
      }
    }
    if(typeof data.name === 'string') room.settings.name = data.name.replace(/[<>]/g,'').trim().slice(0,28) || room.settings.name;
    repackRoom(room);
    emitLobby(room);
  });
  on('room:swap', () => {
    const room = roomOf(socket);
    if(!room || room.started || room.hostId !== pidOf(socket)) return;
    for(const player of humansOf(room)){ if(player.slot >= 0){ player.slot = (player.slot + SLOTS_PER_TEAM) % MAX_SLOTS; player.team = slotTeam(player.slot); } }
    emitLobby(room);
  });
  on('room:balance', () => {
    const room = roomOf(socket);
    if(!room || room.started || room.hostId !== pidOf(socket)) return;
    const people = humansOf(room);
    for(const player of people){ player.slot = -1; player.team = -1; }
    people.forEach((player, index) => {
      const team = index % 2;
      const slot = freeSlotsOf(room, team)[0] ?? freeSlotsOf(room, 1-team)[0];
      if(Number.isInteger(slot)){ player.slot = slot; player.team = slotTeam(slot); }
    });
    emitLobby(room);
  });
  on('room:kick', data => {
    const room = roomOf(socket);
    if(!room || room.started || room.hostId !== pidOf(socket) || !data || data.id === pidOf(socket) || !room.players[data.id]) return;
    removeFromLobby(room, data.id, 'Владелец лобби исключил вас.');
  });
  on('room:leave', () => { const room = roomOf(socket); if(room && !room.started) removeFromLobby(room, pidOf(socket), 'Вы покинули лобби.'); });
  on('room:disband', () => {
    const room = roomOf(socket);
    if(!room || room.started || room.hostId !== pidOf(socket)) return;
    for(const p of humansOf(room)) removeFromLobby(room, p.id, 'Лобби распущено.');
  });
  on('room:start', () => {
    const room = roomOf(socket), fail = message => socket.emit('room:error', {message});
    if(!room || room.started) return fail('Комната уже запущена.');
    if(room.hostId !== pidOf(socket)) return fail('Стартовать может только хост.');
    for(const p of humansOf(room)) if(!p.sid) removeFromLobby(room, p.id);
    const people = humansOf(room);
    if(people.some(p => p.slot < 0)) return fail('Есть игроки без места. Пусть займут слот.');
    if(!room.settings.fillBots && people.length < 2) return fail('Нужен ещё игрок или включите ботов.');
    if(!startRoom(room)) return fail('Распределите игроков по командам поровну (или включите ботов).');
  });
  /* ----- матч ----- */
  const inMatch = fn => data => { const room = roomOf(socket), pid = pidOf(socket); if(room && room.started && !room.over && data != null){ if(room.hostId === pid) room.hostSeen = Date.now(); fn(room, pid, data); } };
  on('ready', inMatch((room, pid) => { room.players[pid].ready = true; }));
  on('hidden', inMatch((room, pid, v) => { room.players[pid].hidden = !!v; if(v && room.hostId === pid) setHost(room, pickHost(room)); }));
  on('st', inMatch((room, pid, data) => {
    if(!Array.isArray(data.h)) return;
    for(const r of data.h.slice(0, 8)){
      if(!Array.isArray(r) || r.length < 11 || !r.every(Number.isFinite)) continue;
      const st = controls(room, pid, r[0]); if(!st) continue;
      st.x = clamp(r[1], 0, WORLD_SIZE); st.y = clamp(r[2], 0, WORLD_SIZE); st.gold = clamp(r[8], 0, 1e8);
      if(Date.now() < (st.goldHoldUntil || 0)) st.gold = Math.min(st.gold, st.gold0 ?? st.gold);
      if(r[9] & 1) st.alive = true;                       /* возрождение; смерть приходит отдельным событием */
      st.row = [st.slot, st.x, st.y, r[3], r[4], Math.max(1, r[5]), r[6], r[7], st.gold, st.alive ? r[9] : r[9] & ~1, r[10], num(data.t, 0, 1e13)];
      st.dirty = true;
    }
  }));
  on('snap', inMatch((room, pid, d) => { const st = controls(room, pid, d.s); if(!st || JSON.stringify(d).length > 12000) return; st.snap = d; socket.to(room.id).emit('snap', d); }));
  on('hits', inMatch((room, pid, list) => {
    if(!Array.isArray(list)) return;
    const out = new Map();
    for(const [by, to, dmg] of list.slice(0, 200)){
      const src = controls(room, pid, by), target = room.bySlot[to];
      if(!src || !target || src.team === target.team || !(dmg > 0) || !target.alive) continue;
      const d = Math.min(dmg, 8000), e = target.dmgLog[by] || (target.dmgLog[by] = {t:0, n:0}), now = Date.now();
      if(now - e.t > 10000) e.n = 0; e.t = now; e.n += d;
      const owner = ownerOf(room, target); if(!out.has(owner)) out.set(owner, []);
      out.get(owner).push([by, to, d]);
    }
    for(const [owner, l] of out) toPlayer(owner, 'hits', l);
  }));
  on('thits', inMatch((room, pid, list) => {
    if(!Array.isArray(list)) return;
    for(const [by, id, dmg] of list.slice(0, 200)) if(by < 0 ? room.hostId === pid : controls(room, pid, by)) hurtTower(room, String(id), Number(dmg), by);
  }));
  on('dead', inMatch((room, pid, d) => { const st = controls(room, pid, d.s); if(st) heroDied(room, st, d.by, d.r); }));
  /* Визуальные события героя: удар, способность, предмет, руна; сервер только проверяет хозяина и пересылает */
  on('ev', inMatch((room, pid, d) => {
    if(typeof d !== 'object' || (d.k === 'tw' ? room.hostId !== pid : !controls(room, pid, d.s))) return;
    if(d.k === 'cc' || d.k === 'sh'){ const t = room.bySlot[d.to]; if(t) toPlayer(ownerOf(room, t), 'ev', d); return; }
    socket.to(room.id).emit('ev', d);
  }));
  /* Мир: только от хоста */
  on('cr', inMatch((room, pid, buf) => { if(room.hostId !== pid || !Buffer.isBuffer(buf) || buf.length > 12000) return; room.hostSeen = Date.now(); stream(room, 'cr', buf, socket.id); }));
  /* призванные существа и копии героя: только от того, кто этим героем управляет */
  on('su', inMatch((room, pid, d) => {
    if(!Array.isArray(d.o) || !Array.isArray(d.r) || d.r.length > 60 || !d.o.slice(0, 8).every(s => controls(room, pid, s))) return;
    const r = d.r.filter(q => Array.isArray(q) && q.length < 14 && controls(room, pid, q[0]));
    stream(room, 'su', {t:num(d.t, 0, 1e13), o:d.o.slice(0, 8), r}, socket.id);
  }));
  for(const ev of ['crn','crd']) on(ev, inMatch((room, pid, d) => { if(room.hostId === pid) socket.to(room.id).emit(ev, d); }));
  on('crh', inMatch((room, pid, list) => { if(Array.isArray(list)) toPlayer(room.hostId, 'crh', list.slice(0, 300).filter(h => controls(room, pid, h[1]))); }));
  on('world?', inMatch((room, pid) => { if(room.hostId !== pid) toPlayer(room.hostId, 'world?'); }));
  on('ward:buy', (data, ack) => handleWardBuy(socket, data, ack));
  on('ward:discard', () => handleWardDiscard(socket));
  on('ward:place', (data, ack) => handleWardPlace(socket, data, ack));
  function leaveMatch(room, pid, sock){
    const p = room.players[pid]; if(!p) return;
    p.left = true; p.sid = null; p.offAt = Date.now(); sock.leave(room.id); sock.data.pid = null; playerRoom.delete(pid);
    if(!room.over) sock.to(room.id).emit('note', {text:(p.nick || 'Игрок') + ' вышел — за героя играет бот'});
  }
  on('match:leave', () => { const room = roomOf(socket); if(room && room.started) leaveMatch(room, pidOf(socket), socket); });
  on('disconnect', () => {
    emitOnlineCount();
    const room = roomOf(socket), p = room?.players[pidOf(socket)];
    if(!p || p.sid !== socket.id) return;
    p.sid = null; p.offAt = Date.now();
    if(room.started && !room.over) io.to(room.id).emit('note', {text:(p.nick || 'Игрок') + ' потерял связь'});
  });
});
let lastErr = 0;
setInterval(() => {
  const now = Date.now();
  for(const room of Object.values(rooms)) try { tickRoom(room, now); } catch(err) { if(now - lastErr > 5000){ lastErr = now; console.error('tick', err); } }
}, TICK_MS);
server.listen(PORT, () => console.log(`DotaSense server on ${PORT}`));
