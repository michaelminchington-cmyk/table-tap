// Oddsoup: save files. Every game is kept on this device; inside Claude they are also copied to the
// player's own private storage, so another device can carry on. Newest copy wins; deletions are remembered.
const Saves = (() => {
  const INDEX = 'oddsoup-saves', DATA = id => 'oddsoup-save-' + id, HALL = 'oddsoup-hall', OLD = 'oddsoup1', memory = {};
  const get = k => { try { const v = localStorage.getItem(k); if (v != null) return JSON.parse(v); } catch {} return memory[k] ?? null; };
  const put = (k, v) => { memory[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); delete memory[k]; return true; } catch { return false; } };
  const drop = k => { delete memory[k]; try { localStorage.removeItem(k); } catch {} };
  let idx = {cur:null, list:[], gone:{}, sound:true}, cloud = null, status = 'device', busy = false, pushed = {};
  { const v = get(INDEX); if (v && Array.isArray(v.list)) idx = {...idx, ...v, list:v.list.filter(m => m && typeof m.id === 'string'), gone:v.gone || {}}; }
  const newId = () => 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const flush = () => put(INDEX, idx);
  function write(meta, data) { const ok = put(DATA(meta.id), data); meta.saved = Date.now(); const i = idx.list.findIndex(m => m.id === meta.id); if (i < 0) idx.list.push(meta); else idx.list[i] = meta; return flush() && ok; }
  function remove(id) { idx.list = idx.list.filter(m => m.id !== id); idx.gone[id] = Date.now(); if (idx.cur === id) idx.cur = null; drop(DATA(id)); flush(); push(); }
  const hall = () => get(HALL) || [];
  function addHall(e) { const h = hall(); if (h.some(o => o.id === e.id)) return; put(HALL, [...h, e].slice(-60)); push(); }

  // ---- the copy in the player's Claude account ----
  const race = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Error('timeout')), ms))]);
  async function connect(onChange) {
    try { if (!self.claude?.use) return; const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db || !user) return; const me = await user.id(); if (!me) return;
      cloud = {db, base:'data/users/' + me, ready:false}; await pull(onChange); } catch (e) { status = 'device'; cloud = null; }
  }
  // Bring in anything newer. Never treat a missing or cached answer as "nothing is stored".
  async function pull(onChange) {
    const snap = await race(cloud.db.collection(cloud.base).get(), 20000); let changed = false;
    for (const d of snap.docs) { const v = d.data(); if (d.id === 'hall') { const mine = hall(), more = (v.list || []).filter(e => !mine.some(o => o.id === e.id)); if (more.length) { put(HALL, [...mine, ...more].slice(-60)); changed = true; } continue; }
      if (!v || typeof v.saved !== 'number') continue; const here = idx.list.find(m => m.id === d.id);
      if (v.gone) { if (here && here.saved < v.saved && d.id !== idx.cur) { idx.list = idx.list.filter(m => m.id !== d.id); drop(DATA(d.id)); changed = true; } idx.gone[d.id] = v.saved; pushed[d.id] = v.saved; continue; }
      if (idx.gone[d.id] > v.saved) continue;
      let data; try { data = JSON.parse(v.data); } catch { continue; } if (!data || !data.world || !v.meta) continue;
      if (!here) { put(DATA(d.id), data); idx.list.push({...v.meta, id:d.id, saved:v.saved}); pushed[d.id] = v.saved; changed = true; }
      else if (here.saved < v.saved) { if (d.id !== idx.cur) { put(DATA(d.id), data); Object.assign(here, v.meta, {id:d.id, saved:v.saved}); pushed[d.id] = v.saved; changed = true; }
        else { const id = newId(); put(DATA(id), {...data, id}); idx.list.push({...v.meta, id, title:(v.meta.title || 'Game') + ' (other device)', saved:v.saved}); changed = true; } } // both moved on: keep both
      else pushed[d.id] = here.saved === v.saved ? v.saved : 0; }
    flush(); cloud.ready = !snap.metadata?.fromCache; status = cloud.ready ? 'account' : 'device'; if (changed) onChange(); if (cloud.ready) push(); else setTimeout(() => cloud && pull(onChange).catch(() => {}), 30000);
  }
  async function push() {
    if (!cloud?.ready || busy) return; busy = true;
    try { for (const m of [...idx.list]) { if (pushed[m.id] === m.saved) continue; const data = get(DATA(m.id)), saved = m.saved; if (!data) continue; const text = JSON.stringify(data); if (text.length > 700000) continue;
        await race(cloud.db.doc(cloud.base + '/' + m.id).set({meta:JSON.parse(JSON.stringify(m)), data:text, saved}), 20000); pushed[m.id] = saved; }
      for (const [id, t] of Object.entries(idx.gone)) if (pushed[id] !== t) { await race(cloud.db.doc(cloud.base + '/' + id).set({gone:true, saved:t}), 20000); pushed[id] = t; }
      const h = hall(); if (h.length && pushed.hall !== h[h.length - 1].id) { await race(cloud.db.doc(cloud.base + '/hall').set({list:h, saved:Date.now()}), 20000); pushed.hall = h[h.length - 1].id; }
      status = 'account'; } catch { status = 'failed'; } finally { busy = false; }
  }
  return {newId, write, remove, hall, addHall, connect, push, flush, read:id => get(DATA(id)), old:() => get(OLD), get idx(){return idx}, get status(){return status}};
})();
