/* 0.11.0: поток, который собирает 3D-сетки бойцов, крипов и строений. Главный поток игры только показывает готовое. */
self.SKIN_DEFS = []; self.SKIN_BY_ID = {};
const V = (self.location.search || '');
importScripts('../../hero3d.js' + V, '../../demon3d.js' + V);
try { importScripts('../../update01005.js' + V); } catch(e) {}
try { importScripts('../../update01007.js' + V); } catch(e) {}
importScripts('../../heroes-v2.js' + V, '../../heroes-v2-cast.js' + V, '../../heroes-v3.js' + V, '../../heroes-v3-new.js' + V, './world-models.js' + V);
const H = self.Hero3D, streams = new Map();
const send = (msg, mesh) => {
  const tr = [mesh.pos.buffer]; if(mesh.col) tr.push(mesh.col.buffer); if(mesh.idx) tr.push(mesh.idx.buffer);
  msg.m = {nV: mesh.nV, pos: mesh.pos, col: mesh.col, idx: mesh.idx, same: mesh.same, prefix: mesh.prefix, ext: mesh.ext};
  self.postMessage(msg, tr);
};
const q = []; let busy = false;
const pump = () => {
  const job = q.shift(); if(!job){ busy = false; return; }
  const {d, f, st} = job;
  try {
    const mesh = H.buildMesh(d.def, f.t, f.pose, {det: d.det}, st.ref);
    if(!st.ref) st.ref = mesh.topo;
    send({t: 'frame', key: d.key, c: f.c, i: f.i, n: f.n}, mesh);
  } catch(err) { self.postMessage({t: 'bad', key: d.key, c: f.c, msg: String(err && err.stack || err).slice(0, 300)}); }
  setTimeout(pump, 0);
};
const start = () => { if(!busy){ busy = true; setTimeout(pump, 0); } };
self.onmessage = e => {
  const d = e.data; if(!d) return;
  if(d.t === 'clips'){
    const st = {ref: null}; let pr = d.first || 0;
    const jobs = d.frames.map(f => ({d, f, st}));
    /* первый кадр покоя — вперёд очереди, чтобы боец появился сразу; остальные — по порядку */
    let k = 0; while(k < q.length && q[k].lead) k++;
    jobs[0].lead = true; q.splice(k, 0, jobs[0]); const rest = jobs.slice(1), idle = String(d.key).endsWith('|idle'); let m = q.length; if(pr) m = k + 1; else if(!idle){ const n = q.findIndex((j, i) => i > k && String(j.d.key).endsWith('|idle')); if(n > 0) m = n; } q.splice(m, 0, ...rest); start();   /* бойцы матча важнее дыхания в меню */
  } else if(d.t === 'stream'){
    let st = streams.get(d.key); if(!st || d.reset){ if(streams.size > 6) streams.clear(); streams.set(d.key, st = {ref: null}); }
    try {
      const mesh = H.buildMesh(d.def, d.at, d.pose, {det: d.det, pedestal: d.ped}, st.ref);
      if(!st.ref) st.ref = mesh.topo;
      send({t: 'live', key: d.key, at: d.at, gen: d.gen}, mesh);
    } catch(err) { self.postMessage({t: 'bad', key: d.key, live: 1, msg: String(err && err.stack || err).slice(0, 300)}); }
  }
};
