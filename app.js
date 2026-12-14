// ============================================================
// LITPAX IMS — app.js v4.9
// API URL: change here if redeployed
// ============================================================

const API = 'https://script.google.com/macros/s/AKfycbz0TwdfPplnHZxhnQK2hRH9Ywpy1yoE1VRmxRCiKxcnUu9CIXqa1e1WQCvJADX3mwn4/exec';

function setEl(id, val) { const el = document.getElementById(id); if (el) el.textContent = val; }
function showEl(id, show) { const el = document.getElementById(id); if (el) el.style.display = show ? 'inline' : 'none'; }

const DEPTS = ['Volt Wing','Ampere Wing','Volt x Ampere Wing','Mega Grid','Cathodic Wing','Future Cell','Phoenix Wing','Other'];

// ── INWARD APPROVAL — har category ka Raw Material inward Accountant ke paas jaata hai ──
function needsApprovalUI(cat, purpose) { return (purpose || 'Raw Material') === 'Raw Material'; }

// ── ROLES & PINS ──
// PINs ab yahan NAHI hain — backend verify karta hai (source me kuch nahi dikhta)
const ROLES = {
admin:   { name: 'Admin',   homePage: 'dashboard', pages: ['dashboard','inward','outward','dispatch','wip','items','opening','bom','indent','stock','reorder','closing','adc','ledger','pcount','settings'] },
  ajay:    { name: 'Ajay',    homePage: 'inward',    pages: ['inward','outward','diary','pcount','items','opening','bom','indent','stock','reorder'] },
  sandeep: { name: 'Nishant', homePage: 'dispatch',  pages: ['dispatch','received','wip','stock','items','bom'] },
  purchase:  { name: 'Purchase',  redirect: 'https://litpax-technology.github.io/SOMS/?pin=1111' },

};

let _currentRole = null;
let _selectedRole = null;

function selectRole(role) {
  _selectedRole = role;
  document.querySelectorAll('.role-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('role-' + role).classList.add('active');
  document.getElementById('login-pin').focus();
  document.getElementById('login-err').style.display = 'none';
}

// ── PIN SECURITY ──
let _pinAttempts = 0;
let _pinLocked   = false;
let _lockTimer   = null;

async function doLogin() {
  const pin = document.getElementById('login-pin').value;
  const err = document.getElementById('login-err');

  if (!_selectedRole) {
    err.textContent = '❌ Pehle role select karo';
    err.style.display = 'block';
    return;
  }

  if (_pinLocked) {
    err.style.display = 'block';
    err.textContent = '🔒 Account locked — wait karo';
    return;
  }

  // Redirect roles (Purchase/Transport) — SOMS ka apna login, yahan verify nahi
  if (ROLES[_selectedRole].redirect) {
    window.location.href = ROLES[_selectedRole].redirect;
    return;
  }

  const btn = document.querySelector('.login-btn');
  if (btn) { btn.disabled = true; btn.style.opacity = '0.6'; }

  let res;
  try {
    res = await api('login', { role: _selectedRole, pin });   // ← backend verify
  } catch (e) {
    if (btn) { btn.disabled = false; btn.style.opacity = '1'; }
    err.style.display = 'block';
    err.textContent = '⚠ Server busy — dobara try karo';
    return;
  }
  if (btn) { btn.disabled = false; btn.style.opacity = '1'; }

  if (!res || !res.ok) {
    _pinAttempts++;
    document.getElementById('login-pin').value = '';

    if (_pinAttempts >= 3) {
      _pinLocked = true;
      let secs = 30;
      err.style.display = 'block';
      const tick = () => {
        err.textContent = `🔒 3 galat attempts — ${secs}s baad try karo`;
        if (secs <= 0) {
          _pinLocked   = false;
          _pinAttempts = 0;
          err.textContent = '❌ Galat PIN — dobara try karo';
          clearInterval(_lockTimer);
        }
        secs--;
      };
      tick();
      _lockTimer = setInterval(tick, 1000);
    } else {
      err.style.display = 'block';
      err.textContent = `❌ Galat PIN — ${3 - _pinAttempts} attempts bache`;
    }
    return;
  }

  // Correct PIN ✓
  _pinAttempts = 0;
  _pinLocked   = false;
  clearInterval(_lockTimer);
  _currentRole = res.role;
  sessionStorage.setItem('lpx_role', _currentRole);
  sessionStorage.setItem('lpx_name', res.name || (ROLES[_currentRole]||{}).name || '');
  showApp();
}

function showApp() {
  document.getElementById('login-screen').style.display = 'none';
  document.getElementById('app-shell').style.display = 'flex';
  applyRoleUI();
  const role = ROLES[_currentRole];
  showPage(role ? role.homePage : 'dashboard');
}

function applyRoleUI() {
  const role = ROLES[_currentRole];
  if (!role) return;
  document.querySelectorAll('.ni[data-page]').forEach(ni => {
    const page = ni.getAttribute('data-page');
    ni.style.display = role.pages.includes(page) ? 'flex' : 'none';
  });
  document.querySelectorAll('.ng').forEach(ng => {
    const items = ng.querySelectorAll('.ni[data-page]');
    const hasVisible = Array.from(items).some(i => i.style.display !== 'none');
    const label = ng.querySelector('.ng-label');
    if (label) label.style.display = hasVisible ? '' : 'none';
  });
  const greetEl = document.getElementById('dash-greeting');
  if (greetEl) {
    const now = new Date();
    const hr = now.getHours();
    const g = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
    greetEl.textContent = `${g}, ${role.name} 👋`;
  }
  const lb = document.getElementById('logout-btn');
  if (lb) lb.style.display = 'block';
  const rl = document.getElementById('logout-role-label');
  if (rl) rl.textContent = role.name;
  // Sidebar today activity — admin only
  const sbTxnNg = document.getElementById('sb-txn-ng');
  if (sbTxnNg) sbTxnNg.style.display = _currentRole === 'admin' ? 'block' : 'none';
}

function logout() {
  sessionStorage.removeItem('lpx_role');
  sessionStorage.removeItem('lpx_name');
  _currentRole = null; _selectedRole = null;
  document.getElementById('login-screen').style.display = 'flex';
  document.getElementById('app-shell').style.display = 'none';
  const lb2 = document.getElementById('logout-btn');
  if (lb2) lb2.style.display = 'none';
  document.getElementById('login-pin').value = '';
  document.querySelectorAll('.role-btn').forEach(b => b.classList.remove('active'));
}

// ── STATE ──
let _items   = [];
let _stocks  = [];
let _boms    = [];
let _bomRows = [];
let _editItemName = null;
let _editBomName  = null;
let _clRows  = [];
let _clDate  = '';

// ── UTILS ──
function htmlEnc(s) { return String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/'/g,'&#39;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

// ── ITEM PHOTO HELPERS ──
function imgUrl(id, w) { return id ? `https://drive.google.com/thumbnail?id=${id}&sz=w${w || 400}` : ''; }

function compressImage(file, maxW = 800, q = 0.7) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, maxW / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', q).split(',')[1]);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Photo read nahi hui (format support nahi)')); };
    img.src = url;
  });
}

function previewItemImg(input) {
  const prev = document.getElementById('f-img-prev');
  const f = input.files && input.files[0];
  if (!f) return;
  prev.src = URL.createObjectURL(f);
  prev.style.display = 'block';
}

function setItemImgFields(item) {
  document.getElementById('f-desc').value = item ? (item.desc || '') : '';
  document.getElementById('f-img').value = '';
  const prev = document.getElementById('f-img-prev');
  if (item && item.imgId) { prev.src = imgUrl(item.imgId, 200); prev.style.display = 'block'; }
  else { prev.removeAttribute('src'); prev.style.display = 'none'; }
}

function renderItemPic(boxId, s) {
  const el = document.getElementById(boxId);
  if (!el) return;
  if (!s || (!s.imgId && !s.desc)) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="item-pic-box">
    ${s.imgId ? `<img src="${imgUrl(s.imgId, 160)}" data-n="${htmlEnc(s.name)}" onclick="viewItem(this.dataset.n)" alt="">` : ''}
    <div class="d">${s.desc ? htmlEnc(s.desc) : ''}</div>
  </div>`;
}

function viewItem(name) {
  const s = _stocks.find(x => x.name === name) || _items.find(x => x.name === name);
  if (!s) return;
  document.getElementById('iv-name').textContent = s.name;
  document.getElementById('iv-meta').innerHTML =
    `${catBadge(s.cat)} <span style="color:var(--muted);">Stock: <b style="color:var(--navy);font-family:var(--mono);">${s.currentStock ?? '—'} ${s.unit || ''}</b></span>`;
  document.getElementById('iv-desc').textContent = s.desc || 'Description nahi daala gaya';
  const img = document.getElementById('iv-img'), no = document.getElementById('iv-noimg');
  if (s.imgId) { img.src = imgUrl(s.imgId, 1000); img.style.display = 'block'; no.style.display = 'none'; }
  else { img.removeAttribute('src'); img.style.display = 'none'; no.style.display = 'flex'; }
  document.getElementById('item-view').classList.add('open');
}

function today() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function fmtD(d) {
  if (!d) return '—';
  try { return new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }); }
  catch(e) { return d; }
}
function fmtDT(ts) {
  if (!ts) return '—';
  try { return new Date(ts).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); }
  catch(e) { return ts; }
}

function newReqId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
const _reqIds = {};

// ── API (auto-retry: Apps Script ke random 404 ko chup-chaap handle karta hai) ──
const _pendingCalls = {};

// AFTER
const _writeActions = [
  'addInward','addOutward','addOutwardBulk','uploadOutwardPhoto','addDispatch','addDirectDispatch','updateDispatch','deleteDispatch',
  'addItem','updateItem','deleteItem','renameItemEverywhere',
  'saveBomItems','addBomModel','deleteBomModel',
  'createPO','addPOItem','receivePOItem','cancelPO','cancelPOItem',
  'addRequest','addRequestBulk','closeRequest','cancelRequest',
  'setOpeningStock','saveSnapshot','migrateCategories','uploadItemImage','uploadInwardPhoto','saveConfig',
  'addDiary','updateDiary','setDiaryStatus','markDiaryDone',
  'addPhysicalCount','shortClosePOItem'
];

async function api(action, body) {
  const key = action + JSON.stringify(body || {});
  if (_pendingCalls[key]) return _pendingCalls[key]; // same request in-flight — usi ka wait

  const isWrite = _writeActions.includes(action);
  const maxAttempts = isWrite ? 1 : 3;   // write = koi retry nahi (duplicate se bachaav)
  if (isWrite && body && !body.reqId) body = { ...body, reqId: newReqId() };

  const promise = (async () => {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60000);
      try {
        let r;
        if (body) {
          r = await fetch(API, {
            method: 'POST',
            redirect: 'follow',
            headers: { 'Content-Type': 'text/plain' },
            body: JSON.stringify({ action, ...body }),
            signal: controller.signal,
          });
        } else {
          r = await fetch(`${API}?action=${action}`, { redirect: 'follow', signal: controller.signal });
        }
        const text = await r.text();
        if (!text.trim().startsWith('{') && !text.trim().startsWith('[')) {
          throw new Error('__retry__');            // 404 / HTML aaya — retry
        }
        const d = JSON.parse(text);
        if (d.error) throw new Error(d.error);       // asli business error — turant fail
        setDot('ok', 'Connected');
        return d;
      } catch (e) {
        if (e.name === 'AbortError') {               // 60s me jawab nahi — dobara mat bhejo
          setDot('err', 'Slow');
          throw new Error('Server 60s me respond nahi kiya — dobara try karo');
        }
        if (e.message !== '__retry__') throw e;      // real error → band
        if (attempt < 5) {
          await new Promise(res => setTimeout(res, attempt * 150)); // 0.15s, 0.3s, 0.45s, 0.6s — fast retry
        }
      } finally {
        clearTimeout(timeoutId);
      }
    }
    setDot('err', 'Offline');
    throw new Error('Server thodi der busy hai — dobara try karo');
  })();

  _pendingCalls[key] = promise;
  return promise.finally(() => { delete _pendingCalls[key]; });
}


// ── INIT ──
window.onload = async function() {
  const setVal = (id, val) => { const el = document.getElementById(id); if(el) el.value = val; };
  setVal('cl-date', today());
  setVal('in-date', today());
  setVal('out-date', today());
  setVal('dis-date', today());
  setVal('in-date-f', today());
  setVal('out-date-f', today());
  setDot('loading', 'Connecting...');

  // Session restore PEHLE — config fail ho tab bhi login bacha rahe
  const savedRole = sessionStorage.getItem('lpx_role');
  if (savedRole && ROLES[savedRole]) {
    _currentRole = savedRole;
    showApp();
  } else {
    document.getElementById('login-screen').style.display = 'flex';
    document.getElementById('app-shell').style.display = 'none';
  }

  try { await loadConfig(); } catch(e) {}
};

// ── CONNECTION ──
function setDot(state, label) {
  const d = document.getElementById('api-dot');
  const l = document.getElementById('api-lbl');
  if (d) d.className = 'dot ' + state;
  if (l) l.textContent = label;
}

// ── NAV ──
function showPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.ni').forEach(n => n.classList.remove('active'));
  const pg = document.getElementById('page-' + id);
  if (pg) pg.classList.add('active');
  document.querySelectorAll('.ni').forEach(n => {
    if (n.getAttribute('onclick') === `showPage('${id}')`) n.classList.add('active');
  });
  if (id === 'dashboard')    loadDash();
  if (id === 'inward')       loadInward();
  if (id === 'outward')      loadOutward();
  if (id === 'diary')        loadDiary();
  if (id === 'pcount')       loadPhysicalCountPage();
  if (id === 'dispatch')     { const d = document.getElementById('dis-filter-date'); if(d && !d.value) d.value = today(); loadDispatch(); }
  if (id === 'items')        loadItems();
  if (id === 'bom')          loadBom();
  if (id === 'stock')        loadStock();
  if (id === 'reorder')      loadReorder();
  if (id === 'closing')      { document.getElementById('cl-date').value = today(); genClosing(); }
  if (id === 'opening')      loadOpeningStock();
  if (id === 'indent')       loadIndents();
  if (id === 'wip')          loadWip();
  if (id === 'adc')          initADC();
  if (id === 'ledger')       initLedger();
  if (id === 'received')     { const d = document.getElementById('recv-date'); if(d) d.value = today(); loadReceived(); }
  if (id === 'settings')     loadSettings();
}

// ── BADGES ──
function catBadge(c) {
  const m = {
    'Cells':'b-cells','BMS':'b-bms','Charger':'b-charger',
    'Nickel/Busbar':'b-nickel','Box':'b-box','Wire':'b-wire',
    'Consumables':'b-con','Tools':'b-tools','Packaging':'b-pkg',
    'Raw Material':'b-rm'
  };
  return `<span class="badge ${m[c] || 'b-rm'}">${c || '—'}</span>`;
}
function stBadge(s) {
  if (s === 'Critical') return `<span class="badge b-cr">● Critical</span>`;
  if (s === 'Reorder')  return `<span class="badge b-ro">▲ Reorder</span>`;
  return `<span class="badge b-ok">✓ OK</span>`;
}
function depBadge(d) {
  return d ? `<span class="badge b-dep">${d}</span>` : '—';
}

// ── DASHBOARD (ADMIN) ──
async function migrateCategories() {
  try {
    const r = await api('migrateCategories');
    toast(`✓ ${r.message} — page reload ho raha hai`, 'ok');
    setTimeout(() => location.reload(), 1500);
  } catch(e) { toast(e.message, 'err'); }
}

async function loadDash() {
  const now = new Date();
  const hr = now.getHours();
  const greeting = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  const greetEl = document.getElementById('dash-greeting');
  if (greetEl) {
    const rname = _currentRole ? ROLES[_currentRole].name : 'Admin';
    greetEl.textContent = `${greeting}, ${rname} 👋`;
  }
  setEl('dash-date', now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
  try {
    const d = await api('getDashboard');
    _stocks = d.stocks || [];
    setEl('s-total', d.totalItems || 0);
    setEl('s-ro',    d.reorderCount || 0);
    setEl('s-wip',   (d.wipItems||[]).length || 0);

    const nb = document.getElementById('nb');
    if (nb) { nb.style.display = d.reorderCount > 0 ? 'inline' : 'none'; nb.textContent = d.reorderCount; }
    const nbi = document.getElementById('nb-indent');
    if (nbi) { nbi.style.display = d.pendingIndents > 0 ? 'inline' : 'none'; nbi.textContent = d.pendingIndents; }
    const nbr = document.getElementById('nb-req');
    if (nbr) { nbr.style.display = d.pendingRequests > 0 ? 'inline' : 'none'; nbr.textContent = d.pendingRequests; }

    loadSbActivity();
    renderReorderChart(d.stocks || []);
    renderWipChart(d.wipItems || []);
    renderCategoryChart(d.stocks || []);

    setDot('ok', 'Connected');
  } catch(e) {
    toast(e.message, 'err');
    setDot('err', 'Error');
  }
}

// ── INWARD ──
async function loadInward() {
  const dateF = document.getElementById('in-date-f').value;
  document.getElementById('in-tb').innerHTML = `<tr class="lrow"><td colspan="9"><span class="loader"></span></td></tr>`;
  try {
    const rows = await api('getInward', dateF ? { date: dateF } : {});
    renderInward(rows);
    loadInwardApprovals();
  } catch(e) { toast(e.message, 'err'); }
}
function renderInward(rows) {
  const tb = document.getElementById('in-tb');
  const em = document.getElementById('in-empty');
  if (!rows.length) { tb.innerHTML = ''; em.style.display = 'block'; return; }
  em.style.display = 'none';
  tb.innerHTML = rows.map(r => `<tr>
    <td style="color:var(--muted);font-size:12px;">${fmtD(r.date)}</td>
    <td style="font-weight:500;">${r.itemName}</td>
    <td style="font-family:var(--mono);font-weight:700;color:var(--green);">+${r.qty}</td>
    <td style="color:var(--muted);font-size:12px;">${r.unit || '—'}</td>
    <td>${r.supplier || '—'}</td>
    <td style="font-family:var(--mono);font-size:11px;color:var(--muted);">${r.invoice || '—'}</td>
    <td style="font-size:12px;color:var(--muted);">${r.by || '—'}</td>
    <td style="font-size:12px;color:var(--muted);">${r.remarks || '—'}${r.approvedBy ? `<div><span class="badge b-ok" style="font-size:9px;">✓ Approved — ${htmlEnc(r.approvedBy)}</span></div>` : ''}</td>
    <td>${photoBtn(r)}</td>
  </tr>`).join('');
}

async function loadInwardApprovals() {
  const card = document.getElementById('in-apr-card');
  const tb   = document.getElementById('in-apr-tb');
  if (!card || !tb) return;
  try {
    const d = await api('getPendingInwards', {});
    const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - 15);
    const rows = (d.data || []).filter(p => p.status === 'Pending' ||
      (p.status === 'Rejected' && new Date(p.actionAt) >= cutoff));
    if (!rows.length) { card.style.display = 'none'; return; }
    card.style.display = '';
    const pend = rows.filter(p => p.status === 'Pending').length;
    setEl('in-apr-count', `${pend} pending · ${rows.length - pend} rejected (15 din)`);
    tb.innerHTML = rows.map(p => `<tr>
      <td style="color:var(--muted);font-size:12px;">${fmtD(p.date)}</td>
      <td style="font-weight:500;">${htmlEnc(p.itemName)} ${catBadge(p.cat)}</td>
      <td style="font-family:var(--mono);font-weight:700;">${p.qty} <span style="font-size:10px;color:var(--muted);">${p.unit || ''}</span></td>
      <td style="font-family:var(--mono);font-size:11px;color:var(--muted);">${htmlEnc(p.source === 'PO' ? p.poId : (p.invoice || '—'))}</td>
      <td>${p.status === 'Pending' ? '<span class="badge b-dep">⏳ Pending</span>' : '<span class="badge b-cr">✕ Rejected</span>'}</td>
      <td style="font-size:12px;">${p.status === 'Rejected'
        ? `<b style="color:var(--red);">${htmlEnc(p.reason)}</b>${p.actionBy ? ' — ' + htmlEnc(p.actionBy) : ''}<div style="font-size:10px;color:var(--muted);">Theek karke dobara entry karo</div>`
        : `<span style="color:var(--muted);">${htmlEnc(p.remarks || '—')}</span>`}</td>
      <td>${photoBtn(p)}</td>
    </tr>`).join('');
  } catch (e) { card.style.display = 'none'; }
}

// ── INWARD — ek entry me multiple items (har item alag approval me jata hai) ──
let _inRows = [];   // [{ cat, item, qty }]

async function openInwardModal() {
  _reqIds.inward = newReqId();
  document.getElementById('in-date').value = today();
  document.getElementById('in-supplier').value = '';
  document.getElementById('in-invoice').value = '';
  document.getElementById('in-by').value = 'Ajay';
  document.getElementById('in-remarks').value = '';
  resetInPhotos();
  updInwardBillHint();
  document.getElementById('in-rows').innerHTML =
    '<div style="padding:12px 4px;font-size:12px;color:var(--muted);"><span class="loader"></span> Items load ho rahe hain...</div>';
  document.getElementById('inward-modal').classList.add('open');
  if (!_stocks.length) {
    try { _stocks = await api('getStockSummary'); _items = _stocks; }
    catch (e) { toast(e.message, 'err'); }
  }
  _inRows = [{ cat: '', item: '', qty: '' }];
  renderInRows();
}

function renderInRows() {
  const wrap = document.getElementById('in-rows');
  if (!wrap) return;
  const single = _inRows.length === 1;
  wrap.innerHTML = _inRows.map((r, i) => `
    <div class="out-row">
      <select class="inp" onchange="setInCat(${i}, this.value)">${outCatOpts(r.cat)}</select>
      <select class="inp" onchange="setInItem(${i}, this.value)">${outItemOpts(r.cat, r.item)}</select>
      <input class="inp" type="number" min="0" step="any" placeholder="Qty" value="${htmlEnc(r.qty)}"
        oninput="setInQty(${i}, this.value)" style="font-family:var(--mono);font-weight:600;">
      <button type="button" class="btn brd bsm" onclick="removeInRow(${i})" ${single ? 'disabled style="opacity:.35;"' : ''}>✕</button>
      <div class="out-row-info" id="in-info-${i}"></div>
    </div>`).join('');
  updAllInInfo();
}

function updAllInInfo() {
  _inRows.forEach((r, i) => {
    const el = document.getElementById('in-info-' + i);
    if (!el) return;
    const s = r.item ? _stocks.find(x => x.name === r.item) : null;
    if (!s) { el.innerHTML = ''; return; }
    const u = htmlEnc(s.unit || '');
    let h = `Stock: <b style="font-family:var(--mono);">${s.currentStock} ${u}</b> · ROP: <b style="font-family:var(--mono);">${s.reorderPoint} ${u}</b> · In Transit: <b style="font-family:var(--mono);">${s.mit || 0} ${u}</b>`;
    if (_inRows.some((x, j) => j !== i && x.item === r.item)) h += ` · <b style="color:var(--red);">⚠ Ye item doosri row me bhi hai</b>`;
    el.innerHTML = h;
  });
  const n = _inRows.filter(r => r.item && Number(r.qty) > 0).length;
  setEl('in-row-count', n ? `${n} item ready` : '');
}

function setInCat(i, v)  { _inRows[i].cat = v; _inRows[i].item = ''; renderInRows(); }
function setInItem(i, v) { _inRows[i].item = v; updAllInInfo(); }
function setInQty(i, v)  { _inRows[i].qty = v; updAllInInfo(); }
function addInRow() {
  const last = _inRows[_inRows.length - 1];
  _inRows.push({ cat: last ? last.cat : '', item: '', qty: '' });   // pichhli row ki category carry
  renderInRows();
}
function removeInRow(i) {
  if (_inRows.length <= 1) return;
  _inRows.splice(i, 1);
  renderInRows();
}

async function saveInward() {
  const rows = _inRows.filter(r => r.item || String(r.qty).trim() !== '');
  if (!rows.length) { toast('Kam se kam ek item daalo', 'err'); return; }
  const seen = new Set();
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i], q = Number(r.qty) || 0;
    if (!r.item)          { toast(`Row ${i + 1}: item select karo`, 'err'); return; }
    if (q <= 0)           { toast(`${r.item}: valid qty daalo`, 'err'); return; }
    if (seen.has(r.item)) { toast(`${r.item} do baar daala hai`, 'err'); return; }
    seen.add(r.item);
  }
  const date = document.getElementById('in-date').value;
  const inPurposeChk = document.querySelector('input[name="in-purpose"]:checked')?.value || 'Raw Material';
  const invoiceVal   = document.getElementById('in-invoice').value.trim();
  if (inPurposeChk === 'Raw Material' && !invoiceVal) {
    toast('PO / Invoice No. mandatory hai', 'err');
    document.getElementById('in-invoice').focus();
    return;
  }

  if (needsApprovalUI('', inPurposeChk) && !_inPhotos.length &&
      !confirm('📄 Bill ki photo upload nahi ki — Accountant ko verify karne me dikkat hogi.\n\nFir bhi bina photo ke bhejein?')) return;

  const btn = document.getElementById('in-btn');
  btn.disabled = true; btn.textContent = 'Saving...';
  try {
    const photoIds = [];
    for (let i = 0; i < _inPhotos.length; i++) {
      btn.textContent = `Photo ${i + 1}/${_inPhotos.length} upload...`;
      const data = await compressImage(_inPhotos[i].file, 1200, 0.75);
      const up = await api('uploadInwardPhoto', { data, mime: 'image/jpeg' });
      photoIds.push(up.id);
    }
    btn.textContent = 'Saving...';
    const inPurpose = document.querySelector('input[name="in-purpose"]:checked')?.value || 'Raw Material';
    // Har item purane addInward se alag jaata hai (same bill/photo) — backend me koi change nahi
    let pending = 0, saved = 0;
    for (let i = 0; i < rows.length; i++) {
      btn.textContent = `Saving ${i + 1}/${rows.length}...`;
      try {
        const res = await api('addInward', {
          reqId: _reqIds.inward + '-' + i,   // har item ka alag reqId (double-save guard)
          itemName: rows[i].item, qty: Number(rows[i].qty), date,
          purpose:  inPurpose,
          supplier: inPurpose === 'Raw Material' ? document.getElementById('in-supplier').value : '',
          invoice:  invoiceVal,
          by:       document.getElementById('in-by').value || 'Ajay',
          remarks:  document.getElementById('in-remarks').value,
          photos:   photoIds.join(','),
        });
        if (res && res.pending) pending++; else saved++;
      } catch (e) {
        // Jo pehle chale gaye wo ho gaye; baaki ke liye bata do
        throw new Error(`${rows[i].item}: ${e.message} — ${i} item pehle hi chale gaye, baaki dobara daalo`);
      }
    }
    if (pending) toast(`⏳ ${pending} item Accountant approval ke liye bhej diye — approve hote hi stock me aa jayenge`, 'warn');
    else toast(`Inward saved ✓ — ${saved} item`, 'ok');
    closeM('inward-modal');
    _stocks = [];
    loadInward();
    loadDash();
  } catch(e) { toast(e.message, 'err'); }
  finally { btn.disabled = false; btn.textContent = 'Save Inward'; }
}

function updInwardPurpose() {
  const purpose = document.querySelector('input[name="in-purpose"]:checked')?.value;
  const supWrap = document.getElementById('in-supplier-wrap');
  if (supWrap) supWrap.style.display = purpose === 'From Production' ? 'none' : '';
  updInwardBillHint();
}

function updInwardBillHint() {
  const cat = document.getElementById('in-cat')?.value || '';
  const purpose = document.querySelector('input[name="in-purpose"]:checked')?.value || 'Raw Material';
  const el = document.getElementById('in-bill-hint');
  if (el) el.style.display = needsApprovalUI(cat, purpose) ? '' : 'none';
}

// ── INWARD PHOTOS ──
let _inPhotos = [];               // [{ file, url }]
const IN_PHOTO_MAX = 3;

function renderInPhotos() {
  const list = document.getElementById('in-photo-list');
  if (!list) return;
  list.innerHTML = _inPhotos.map((p, i) =>
    `<div class="in-photo-th"><img src="${p.url}" alt=""><button type="button" onclick="removeInwardPhoto(${i})">✕</button></div>`
  ).join('');
  document.getElementById('in-photo-add').style.display = _inPhotos.length >= IN_PHOTO_MAX ? 'none' : '';
}

function addInwardPhotos(input) {
  const files = [...(input.files || [])];
  input.value = '';
  for (const f of files) {
    if (_inPhotos.length >= IN_PHOTO_MAX) { toast(`Max ${IN_PHOTO_MAX} photos`, 'warn'); break; }
    if (f.type && !f.type.startsWith('image/')) continue;
    _inPhotos.push({ file: f, url: URL.createObjectURL(f) });
  }
  renderInPhotos();
}

function removeInwardPhoto(i) {
  const p = _inPhotos[i];
  if (p) URL.revokeObjectURL(p.url);
  _inPhotos.splice(i, 1);
  renderInPhotos();
}

function resetInPhotos() {
  _inPhotos.forEach(p => URL.revokeObjectURL(p.url));
  _inPhotos = [];
  renderInPhotos();
}

// ── PO RECEIVE PHOTOS ──
let _recvPhotos = [];

function renderRecvPhotos() {
  const list = document.getElementById('recv-photo-list');
  if (!list) return;
  list.innerHTML = _recvPhotos.map((p, i) =>
    `<div class="in-photo-th"><img src="${p.url}" alt=""><button type="button" onclick="removeRecvPhoto(${i})">✕</button></div>`
  ).join('');
  document.getElementById('recv-photo-add').style.display = _recvPhotos.length >= IN_PHOTO_MAX ? 'none' : '';
}

function addRecvPhotos(input) {
  const files = [...(input.files || [])];
  input.value = '';
  for (const f of files) {
    if (_recvPhotos.length >= IN_PHOTO_MAX) { toast(`Max ${IN_PHOTO_MAX} photos`, 'warn'); break; }
    if (f.type && !f.type.startsWith('image/')) continue;
    _recvPhotos.push({ file: f, url: URL.createObjectURL(f) });
  }
  renderRecvPhotos();
}

function removeRecvPhoto(i) {
  const p = _recvPhotos[i];
  if (p) URL.revokeObjectURL(p.url);
  _recvPhotos.splice(i, 1);
  renderRecvPhotos();
}

function resetRecvPhotos() {
  _recvPhotos.forEach(p => URL.revokeObjectURL(p.url));
  _recvPhotos = [];
  renderRecvPhotos();
}

function updRecvBillHint(itemName) {
  const el = document.getElementById('recv-bill-hint');
  const show = cat => {
    if (_currentPOReceive && _currentPOReceive.itemName === itemName) _currentPOReceive.cat = cat || '';
    if (el) el.style.display = needsApprovalUI(cat, 'Raw Material') ? '' : 'none';
  };
  const it = _stocks.find(s => s.name === itemName) || _items.find(s => s.name === itemName);
  if (it) { show(it.cat); return; }
  if (el) el.style.display = 'none';
  api('getStockSummary').then(d => { _stocks = d; _items = d; const x = d.find(s => s.name === itemName); show(x ? x.cat : ''); }).catch(() => {});
}

// Table / Ledger ke liye 📷 button
function photoBtn(r) {
  const ids = String(r.photos || '').split(',').filter(Boolean);
  if (!ids.length) return '<span style="color:var(--light);">—</span>';
  return `<button class="ph-btn" data-ids="${htmlEnc(ids.join(','))}" data-t="${htmlEnc((r.itemName || '') + ' · ' + fmtD(r.date))}" onclick="openPhotos(this.dataset.ids,this.dataset.t)">📷 ${ids.length}</button>`;
}

// ── PHOTO GALLERY ──
let _pvIds = [], _pvIdx = 0;

function openPhotos(ids, title) {
  _pvIds = String(ids || '').split(',').filter(Boolean);
  if (!_pvIds.length) return;
  _pvIdx = 0;
  document.getElementById('pv-title').textContent = title || 'Photos';
  pvShow();
  document.getElementById('photo-view').classList.add('open');
}

function pvShow() {
  const id = _pvIds[_pvIdx];
  document.getElementById('pv-img').src = imgUrl(id, 1600);
  const multi = _pvIds.length > 1;
  document.getElementById('pv-prev').style.display = multi ? '' : 'none';
  document.getElementById('pv-next').style.display = multi ? '' : 'none';
  document.getElementById('pv-meta').innerHTML =
    `${_pvIdx + 1} / ${_pvIds.length} &nbsp;·&nbsp; <a href="https://drive.google.com/file/d/${id}/view" target="_blank" rel="noopener">Full size ↗</a>`;
}

function pvMove(d) {
  _pvIdx = (_pvIdx + d + _pvIds.length) % _pvIds.length;
  pvShow();
}

// ── OUTWARD ──
async function loadOutward() {
  const dateF    = document.getElementById('out-date-f').value;
  const deptF    = document.getElementById('out-dept-f').value;
  const itemF    = document.getElementById('out-item-f')?.value || '';
  const purposeF = document.getElementById('out-purpose-f')?.value || '';
  document.getElementById('out-tb').innerHTML = `<tr class="lrow"><td colspan="10"><span class="loader"></span></td></tr>`;
  try {
    const body = {};
    if (dateF) body.date = dateF;
    if (deptF) body.department = deptF;
    let rows = await api('getOutward', body);
    const itemF_el = document.getElementById('out-item-f');
    if (itemF_el && itemF_el.options.length <= 1) {
      const allItems = [...new Set(rows.map(r => r.itemName).filter(Boolean))].sort();
      allItems.forEach(i => { const o = document.createElement('option'); o.value = i; o.textContent = i; itemF_el.appendChild(o); });
      if (itemF) itemF_el.value = itemF;
    }
    if (itemF) rows = rows.filter(r => r.itemName === itemF);
    if (purposeF) rows = rows.filter(r => (r.purpose||'Production') === purposeF);
    renderOutward(rows);
  } catch(e) { toast(e.message, 'err'); }
}
function renderOutward(rows) {
  const tb = document.getElementById('out-tb');
  const em = document.getElementById('out-empty');
  if (!rows.length) { tb.innerHTML = ''; em.style.display = 'block'; return; }
  em.style.display = 'none';
  tb.innerHTML = rows.map(r => {
    const purpose = r.purpose || 'Production';
    const purBadge = purpose === 'Production'
      ? `<span class="badge b-in">🏭 Production</span>`
      : `<span class="badge b-con">🔧 Repair</span>`;
    return `<tr>
    <td style="color:var(--muted);font-size:12px;">${fmtD(r.date)}</td>
    <td style="font-weight:500;">${r.itemName}</td>
    <td style="font-family:var(--mono);font-weight:700;color:var(--red);">-${r.qty}</td>
    <td style="color:var(--muted);font-size:12px;">${r.unit || '—'}</td>
    <td>${purBadge}</td>
    <td>${depBadge(r.department)}</td>
    <td style="font-size:12px;">${r.issuedTo || '—'}</td>
    <td style="font-size:12px;color:var(--muted);">${r.by || '—'}</td>
    <td style="font-size:12px;color:var(--muted);">${r.remarks || '—'}</td>
    <td>${photoBtn(r)}</td>
  </tr>`;}).join('');
}
function clearOutFilters() {
  document.getElementById('out-date-f').value = '';
  document.getElementById('out-dept-f').value = '';
  const itemF = document.getElementById('out-item-f');
  if (itemF) { itemF.innerHTML = '<option value="">All Items</option>'; }
  const purF = document.getElementById('out-purpose-f');
  if (purF) purF.value = '';
  loadOutward();
}

// ── OUTWARD — multi item + photos ──
let _outRows   = [];   // [{ cat, item, qty }]
let _outPhotos = [];

async function openOutwardModal(pre) {
  pre = pre || {};
  _diaryCommitIds = pre.diaryIds || [];
  _reqIds.outward = newReqId();
  document.getElementById('out-date').value     = today();
  document.getElementById('out-dept').value     = pre.department || '';
  document.getElementById('out-issuedto').value = pre.issuedTo || '';
  document.getElementById('out-by').value       = 'Ajay';
  document.getElementById('out-remarks').value  = pre.remarks || '';
  const prod = document.querySelector('input[name="out-purpose"][value="Production"]');
  if (prod) prod.checked = true;
  resetOutPhotos();
  document.getElementById('out-rows').innerHTML =
    '<div style="padding:12px 4px;font-size:12px;color:var(--muted);"><span class="loader"></span> Stock load ho raha hai...</div>';
  document.getElementById('outward-modal').classList.add('open');
  if (!_stocks.length) {
    try { _stocks = await api('getStockSummary'); _items = _stocks; }
    catch (e) { toast(e.message, 'err'); }
  }
  if (pre.rows && pre.rows.length) {
    _outRows = pre.rows.map(r => {
      const st = _stocks.find(x => x.name === r.item);
      return { cat: st ? st.cat : '', item: st ? st.name : r.item, qty: r.qty };
    });
  } else {
    const s = pre.itemName ? _stocks.find(x => x.name === pre.itemName) : null;
    _outRows = [{ cat: s ? s.cat : '', item: s ? s.name : '', qty: pre.qty || '' }];
  }
  renderOutRows();
}

function outCatOpts(sel) {
  const cats = (_config.catOrder && _config.catOrder.length)
    ? _config.catOrder : [...new Set(_stocks.map(s => s.cat).filter(Boolean))];
  return '<option value="">-- Category --</option>' +
    cats.map(c => `<option value="${htmlEnc(c)}" ${c === sel ? 'selected' : ''}>${htmlEnc(c)}</option>`).join('');
}

function outItemOpts(cat, sel) {
  if (!cat) return '<option value="">-- Pehle Category --</option>';
  return '<option value="">-- Select Item --</option>' +
    _stocks.filter(s => s.cat === cat)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(s => `<option value="${htmlEnc(s.name)}" ${s.name === sel ? 'selected' : ''}>${htmlEnc(s.name)}</option>`).join('');
}

function renderOutRows() {
  const wrap = document.getElementById('out-rows');
  if (!wrap) return;
  const single = _outRows.length === 1;
  wrap.innerHTML = _outRows.map((r, i) => `
    <div class="out-row">
      <select class="inp" onchange="setOutCat(${i}, this.value)">${outCatOpts(r.cat)}</select>
      <select class="inp" onchange="setOutItem(${i}, this.value)">${outItemOpts(r.cat, r.item)}</select>
      <input class="inp" type="number" min="0" step="any" placeholder="Qty" value="${htmlEnc(r.qty)}"
        oninput="setOutQty(${i}, this.value)" style="font-family:var(--mono);font-weight:600;">
      <button type="button" class="btn brd bsm" onclick="removeOutRow(${i})" ${single ? 'disabled style="opacity:.35;"' : ''}>✕</button>
      <div class="out-row-info" id="out-info-${i}"></div>
    </div>`).join('');
  updAllOutInfo();
}

function updAllOutInfo() {
  _outRows.forEach((_, i) => updOutRowInfo(i));
  const n = _outRows.filter(r => r.item && Number(r.qty) > 0).length;
  setEl('out-row-count', n ? `${n} item ready` : '');
}

function updOutRowInfo(i) {
  const el = document.getElementById('out-info-' + i);
  const r  = _outRows[i];
  if (!el || !r) return;
  if (!r.item) { el.innerHTML = ''; return; }
  const s = _stocks.find(x => x.name === r.item);
  if (!s) { el.innerHTML = '<span style="color:var(--red);">Item stock me nahi mila</span>'; return; }
  const q   = Number(r.qty) || 0;
  const dup = _outRows.some((x, j) => j !== i && x.item === r.item);
  let h = `Available: <b style="color:var(--navy);font-family:var(--mono);">${s.currentStock} ${htmlEnc(s.unit || '')}</b>`;
  if (s.imgId) h += ` · <span style="color:var(--accent);cursor:pointer;" data-n="${htmlEnc(s.name)}" onclick="viewItem(this.dataset.n)">📷 Photo</span>`;
  if (dup) h += ` · <b style="color:var(--red);">⚠ Ye item doosri row me bhi hai</b>`;
  else if (q > s.currentStock) h += ` · <b style="color:var(--red);">⛔ Stock se zyada</b>`;
  el.innerHTML = h;
}

function setOutCat(i, v)  { _outRows[i].cat = v; _outRows[i].item = ''; renderOutRows(); }
function setOutItem(i, v) { _outRows[i].item = v; updAllOutInfo(); }
function setOutQty(i, v)  { _outRows[i].qty = v; updAllOutInfo(); }

function addOutRow() {
  const last = _outRows[_outRows.length - 1];
  _outRows.push({ cat: last ? last.cat : '', item: '', qty: '' });   // pichhli row ki category carry
  renderOutRows();
}

function removeOutRow(i) {
  if (_outRows.length <= 1) return;
  _outRows.splice(i, 1);
  renderOutRows();
}

// ── OUTWARD PHOTOS ──
function renderOutPhotos() {
  const list = document.getElementById('out-photo-list');
  if (!list) return;
  list.innerHTML = _outPhotos.map((p, i) =>
    `<div class="in-photo-th"><img src="${p.url}" alt=""><button type="button" onclick="removeOutwardPhoto(${i})">✕</button></div>`
  ).join('');
  document.getElementById('out-photo-add').style.display = _outPhotos.length >= IN_PHOTO_MAX ? 'none' : '';
}

function addOutwardPhotos(input) {
  const files = [...(input.files || [])];
  input.value = '';
  for (const f of files) {
    if (_outPhotos.length >= IN_PHOTO_MAX) { toast(`Max ${IN_PHOTO_MAX} photos`, 'warn'); break; }
    if (f.type && !f.type.startsWith('image/')) continue;
    _outPhotos.push({ file: f, url: URL.createObjectURL(f) });
  }
  renderOutPhotos();
}

function removeOutwardPhoto(i) {
  const p = _outPhotos[i];
  if (p) URL.revokeObjectURL(p.url);
  _outPhotos.splice(i, 1);
  renderOutPhotos();
}

function resetOutPhotos() {
  _outPhotos.forEach(p => URL.revokeObjectURL(p.url));
  _outPhotos = [];
  renderOutPhotos();
}

async function saveOutward() {
  const department = document.getElementById('out-dept').value;
  if (!department) { toast('Department select karo', 'err'); return; }
  const rows = _outRows.filter(r => r.item || String(r.qty).trim() !== '');
  if (!rows.length) { toast('Kam se kam ek item daalo', 'err'); return; }

  const seen = new Set();
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i], q = Number(r.qty) || 0;
    if (!r.item)          { toast(`Row ${i + 1}: item select karo`, 'err'); return; }
    if (q <= 0)           { toast(`${r.item}: valid qty daalo`, 'err'); return; }
    if (seen.has(r.item)) { toast(`${r.item} do baar daala hai`, 'err'); return; }
    seen.add(r.item);
    const s = _stocks.find(x => x.name === r.item);
    if (s && q > s.currentStock) { toast(`${r.item}: available sirf ${s.currentStock} ${s.unit || ''}`, 'err'); return; }
  }

  const btn = document.getElementById('out-btn');
  btn.disabled = true; btn.textContent = 'Saving...';
  try {
    const photoIds = [];
    for (let i = 0; i < _outPhotos.length; i++) {
      btn.textContent = `Photo ${i + 1}/${_outPhotos.length} upload...`;
      const data = await compressImage(_outPhotos[i].file, 1200, 0.75);
      const up = await api('uploadOutwardPhoto', { data, mime: 'image/jpeg' });
      photoIds.push(up.id);
    }
    btn.textContent = 'Saving...';
    const res = await api('addOutwardBulk', {
      reqId:    _reqIds.outward,
      department,
      purpose:  document.querySelector('input[name="out-purpose"]:checked')?.value || 'Production',
      issuedTo: document.getElementById('out-issuedto').value,
      by:       document.getElementById('out-by').value || 'Ajay',
      remarks:  document.getElementById('out-remarks').value,
      photos:   photoIds.join(','),
      items:    rows.map(r => ({ itemName: r.item, qty: Number(r.qty) })),
    });
    toast(`Outward saved ✓ — ${res.count} items`, 'ok');
    if (_diaryCommitIds.length) {
      try { await api('markDiaryDone', { ids: _diaryCommitIds, batchId: res.batchId }); }
      catch (e) { toast('Outward ho gaya, par diary update nahi hui — Diary refresh karo', 'warn'); }
      _diaryCommitIds = [];
      loadDiary();
    }
    closeM('outward-modal');
    resetOutPhotos();
    _stocks = [];
    loadOutward();
    loadDash();
  } catch (e) { toast(e.message, 'err'); }
  finally { btn.disabled = false; btn.textContent = 'Save Outward'; }
}

// ── DISPATCH ──
async function loadDispatch() {
  document.getElementById('dis-tb').innerHTML = `<tr class="lrow"><td colspan="9"><span class="loader"></span></td></tr>`;
  try {
    const dateEl = document.getElementById('dis-filter-date');
    const date = dateEl ? dateEl.value : '';
    const params = date ? { date } : {};
    const rows = await api('getDispatch', params);
    renderDispatch(rows);
  } catch(e) { toast(e.message, 'err'); }
}

function renderDispatch(rows) {
  const tb = document.getElementById('dis-tb');
  const em = document.getElementById('dis-empty');
  if (!rows.length) { tb.innerHTML = ''; em.style.display = 'block'; return; }
  em.style.display = 'none';
  tb.innerHTML = rows.map(r => `<tr>
    <td style="color:var(--muted);font-size:12px;">${fmtD(r.date)}</td>
    <td style="font-weight:600;">${r.bomModel}</td>
    <td style="font-family:var(--mono);font-weight:700;color:var(--accent);">${r.qtyProduced}</td>
    <td>${r.dispatchTo || '—'}</td>
    <td style="font-family:var(--mono);font-size:11px;">${r.orderRef || '—'}</td>
    <td style="font-size:12px;color:var(--muted);">${r.by || '—'}</td>
    <td>${r.bomVerified === 'YES' || r.bomVerified === 'Direct' ? '<span class="badge b-ok">✓ Yes</span>' : '<span class="badge b-ro">Pending</span>'}</td>
    <td style="font-size:12px;color:var(--muted);">${r.remarks || '—'}</td>
    <td style="white-space:nowrap;">
      <button class="btn bg bsm" style="font-size:11px;padding:4px 8px;" onclick="openEditDispatch(${JSON.stringify(r).replace(/"/g,'&quot;')})">✏️</button>
      <button class="btn brd bsm" style="font-size:11px;padding:4px 8px;margin-left:4px;" onclick="deleteDispatch('${r.id}','${r.bomModel}')">🗑</button>
    </td>
  </tr>`).join('');
}

function openEditDispatch(r) {
  document.getElementById('edit-dis-id').value      = r.id;
  document.getElementById('edit-dis-model').value   = r.bomModel;
  document.getElementById('edit-dis-qty').value     = r.qtyProduced;
  document.getElementById('edit-dis-date').value    = r.date;
  document.getElementById('edit-dis-to').value      = r.dispatchTo || '';
  document.getElementById('edit-dis-ref').value     = r.orderRef || '';
  document.getElementById('edit-dis-remarks').value = r.remarks || '';
  document.getElementById('edit-dispatch-modal').classList.add('open');
}

async function saveEditDispatch() {
  const id = document.getElementById('edit-dis-id').value;
  const body = {
    id,
    qtyProduced: Number(document.getElementById('edit-dis-qty').value),
    date:        document.getElementById('edit-dis-date').value,
    dispatchTo:  document.getElementById('edit-dis-to').value,
    orderRef:    document.getElementById('edit-dis-ref').value,
    remarks:     document.getElementById('edit-dis-remarks').value,
  };
  try {
    await api('updateDispatch', body);
    toast('Dispatch updated ✓', 'ok');
    closeM('edit-dispatch-modal');
    loadDispatch();
  } catch(e) { toast(e.message, 'err'); }
}

async function deleteDispatch(id, model) {
  if (!confirm(`"${model}" dispatch delete karna chahte ho?`)) return;
  try {
    await api('deleteDispatch', { id });
    toast('Dispatch deleted ✓', 'ok');
    loadDispatch();
  } catch(e) { toast(e.message, 'err'); }
}

async function openDispatchModal() {
  _reqIds.dis = newReqId(); _reqIds.dd = newReqId();
  resetDispatchType();
  if (!_stocks.length) {
    try { const d = await api('getDashboard'); _stocks = d.stocks || []; _items = _stocks; } catch(e) {}
  }
  document.getElementById('dispatch-modal').classList.add('open');
}

function resetDispatchType() {
  document.getElementById('dis-type-step').style.display    = 'block';
  document.getElementById('dis-battery-step').style.display = 'none';
  document.getElementById('dis-charger-step').style.display = 'none';
  document.getElementById('dis-btn').style.display = 'none';
  document.getElementById('dd-btn').style.display  = 'none';
}

async function selectDispatchType(type) {
  document.getElementById('dis-type-step').style.display = 'none';

  if (type === 'battery') {
    document.getElementById('dis-battery-step').style.display = 'block';
    document.getElementById('dis-btn').style.display = 'block';
    document.getElementById('dd-btn').style.display  = 'none';
    _disCellVar = 'Main'; _disBmsVar = 'Main'; _disLastModel = '';
    await populateBomSelect('dis-bom');
    document.getElementById('dis-qty').value  = 1;
    document.getElementById('dis-date').value = today();
    document.getElementById('dis-by').value   = 'Nishant';
    document.getElementById('dis-to').value   = '';
    document.getElementById('dis-ref').value  = '';
    document.getElementById('dis-remarks').value = '';
    document.getElementById('dis-preview').innerHTML = '';

  } else {
    document.getElementById('dis-charger-step').style.display = 'block';
    document.getElementById('dd-btn').style.display  = 'block';
    document.getElementById('dis-btn').style.display = 'none';
    document.getElementById('dd-date').value = today();
    document.getElementById('dd-by').value   = 'Nishant';
    document.getElementById('dd-qty').value  = '';
    document.getElementById('dd-to').value   = '';
    document.getElementById('dd-invoice').value = '';
    document.getElementById('dd-ref').value  = '';
    document.getElementById('dd-remarks').value = '';
    document.getElementById('dd-wip-info').style.display = 'none';
    document.getElementById('dd-summary').style.display  = 'none';
    document.getElementById('dd-error').style.display    = 'none';
    document.getElementById('dd-btn').disabled = true;

    const chargerWip = _stocks.filter(s => s.cat === 'Charger' && (s.wip || 0) > 0);
    const sel = document.getElementById('dd-item');
    if (chargerWip.length) {
      sel.innerHTML = '<option value="">-- Select Charger --</option>' +
        chargerWip.map(s => `<option value="${s.name}">${s.name} (WIP: ${s.wip} ${s.unit})</option>`).join('');
    } else {
      sel.innerHTML = '<option value="">-- No chargers in WIP --</option>';
      const errEl = document.getElementById('dd-error');
      errEl.style.display = 'block';
      errEl.textContent = '⚠ Koi charger WIP mein nahi hai — pehle Ajay se outward karwao';
    }
  }
}

function updDirectDispatchInfo() {
  const itemName = document.getElementById('dd-item').value;
  const wip = document.getElementById('dd-wip-info');
  const btn = document.getElementById('dd-btn');
  const err = document.getElementById('dd-error');
  const sum = document.getElementById('dd-summary');
  err.style.display = 'none'; sum.style.display = 'none';
  if (!itemName) { wip.style.display = 'none'; btn.disabled = true; return; }
  const stock = _stocks.find(s => s.name === itemName);
  if (stock) {
    document.getElementById('dd-wip-qty').textContent  = stock.wip || 0;
    document.getElementById('dd-wip-unit').textContent = stock.unit || 'Pcs';
    wip.style.display = 'block';
    btn.disabled = false;
  }
  updDirectDispatchQty();
}

function updDirectDispatchQty() {
  const itemName = document.getElementById('dd-item').value;
  const qty      = Number(document.getElementById('dd-qty').value) || 0;
  const btn      = document.getElementById('dd-btn');
  const sum      = document.getElementById('dd-summary');
  const err      = document.getElementById('dd-error');
  if (!itemName || !qty) { sum.style.display = 'none'; return; }
  const stock = _stocks.find(s => s.name === itemName);
  if (!stock) return;
  const wipQty = stock.wip || 0;
  if (qty > wipQty) {
    err.style.display = 'block';
    err.textContent = `⛔ WIP mein sirf ${wipQty} ${stock.unit} hai — ${qty} dispatch nahi ho sakta`;
    sum.style.display = 'none';
    btn.disabled = true;
  } else {
    err.style.display = 'none';
    sum.style.display = 'block';
    sum.innerHTML = `✓ <b>${qty} ${stock.unit}</b> dispatch hogi &nbsp;|&nbsp; WIP mein bachega: <b>${wipQty - qty} ${stock.unit}</b>`;
    btn.disabled = false;
  }
}

async function saveDirectDispatch() {
  const itemName   = document.getElementById('dd-item').value;
  const qty        = Number(document.getElementById('dd-qty').value);
  const dispatchTo = document.getElementById('dd-to').value.trim();
  const date       = document.getElementById('dd-date').value;
  if (!itemName)       { toast('Item select karo', 'err'); return; }
  if (!qty || qty <= 0){ toast('Qty daalo', 'err'); return; }
  if (!dispatchTo)     { toast('Dispatch To mandatory hai', 'err'); return; }
  if (!date)           { toast('Date daalo', 'err'); return; }
  const btn = document.getElementById('dd-btn');
  btn.disabled = true; btn.textContent = 'Processing...';
  try {
    const r = await api('addDirectDispatch', {
      reqId: _reqIds.dd,
      itemName, qty, date, dispatchTo,
      invoiceNo: document.getElementById('dd-invoice').value,
      orderRef:  document.getElementById('dd-ref').value,
      by:        document.getElementById('dd-by').value || 'Sandeep',
      remarks:   document.getElementById('dd-remarks').value,
    });
    toast(`✓ ${r.itemName} — ${r.qty} dispatched | WIP remaining: ${r.remaining}`, 'ok');
    closeM('dispatch-modal');
    _stocks = [];
    loadDispatch();
    loadDash();
  } catch(e) {
    toast('⛔ ' + e.message, 'err');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Confirm Charger Dispatch';
  }
}

let _disPreviewSeq = 0;
let _disCellVar = 'Main', _disBmsVar = 'Main', _disLastModel = '';

function setDisVar(kind, val) {
  if (kind === 'cell') _disCellVar = val; else _disBmsVar = val;
  updDispatchPreview();
}

async function updDispatchPreview() {
  const bomName = document.getElementById('dis-bom').value;
  const preview = document.getElementById('dis-preview');
  const btn     = document.getElementById('dis-btn');
  if (!bomName) { preview.innerHTML = ''; return; }
  if (bomName !== _disLastModel) { _disCellVar = 'Main'; _disBmsVar = 'Main'; _disLastModel = bomName; }
  const seq = ++_disPreviewSeq;
  try {
    const items = await api('getBomItems', { bomName, cellVar: _disCellVar, bmsVar: _disBmsVar });
    if (seq !== _disPreviewSeq) return;                        // purani call — naya keystroke aa chuka, skip
    const qty = Number(document.getElementById('dis-qty').value) || 1;   // await ke BAAD padho

    // Main/Backup toggle — sirf tab jab Master me backup ho
    const mdl = _boms.find(x => x.bomName === bomName) || {};
    const tog = (kind, label, mainN, backN, cur) => backN ? `
      <div style="display:flex;align-items:center;gap:8px;margin-top:6px;font-size:12px;">
        <span style="min-width:40px;color:var(--muted);font-weight:600;">${label}</span>
        <select class="inp" style="font-size:12px;padding:4px 8px;" onchange="setDisVar('${kind}',this.value)">
          <option value="Main" ${cur === 'Main' ? 'selected' : ''}>Main — ${htmlEnc(mainN || '—')}</option>
          <option value="Backup" ${cur === 'Backup' ? 'selected' : ''}>Backup — ${htmlEnc(backN)}</option>
        </select>
      </div>` : '';
    const varHtml = tog('cell', 'Cell', mdl.cell1, mdl.cell2, _disCellVar) + tog('bms', 'BMS', mdl.bms1, mdl.bms2, _disBmsVar);

    if (!items.length) { preview.innerHTML = varHtml + '<div style="color:var(--red);font-size:12px;margin-top:10px;">Master me is model ka Cell/BMS nahi bhara</div>'; if (btn) btn.disabled = true; return; }
        const normKey = (str) => String(str || '')
      .replace(/[\u2018\u2019\u2032]/g, "'")
      .replace(/[\u201C\u201D\u2033]/g, '"')
      .replace(/\u00A0/g, ' ')
      .replace(/\s+/g, ' ')
      .trim().toLowerCase();

    const stockMap = {};
    _stocks.forEach(s => { stockMap[normKey(s.name)] = s; });

    let hasShortage = false;
    const rows = items.map(bi => {
      const needed = bi.qty * qty;
      const s = stockMap[normKey(bi.component)];
      const storeQty = s ? s.currentStock : 0;
      const wipQty   = s ? (s.wip || 0) : 0;
      const avail    = storeQty + wipQty;
      const ok = avail >= needed;
      if (!ok) hasShortage = true;
      return `<div class="bom-preview-row">
        <span class="comp">${bi.component}</span>
        <span class="qty" style="color:${ok ? 'var(--green)' : 'var(--red)'}">
          ${needed} ${bi.unit} ${ok ? '✓' : `⚠ (avail: ${avail})`}
        </span>
      </div>`;
    });

    preview.innerHTML = varHtml + `<div class="bom-preview">
      <div class="bp-title">Components required (×${qty})</div>
      ${rows.join('')}
      ${hasShortage ? `<div style="margin-top:10px;padding:8px 10px;background:#fef2f2;border:1px solid #fecaca;border-radius:6px;font-size:12px;color:var(--red);font-weight:600;">⛔ Insufficient stock — dispatch nahi ho sakta</div>` : ''}
    </div>`;

    if (btn) {
      btn.disabled = hasShortage;
      btn.style.opacity = hasShortage ? '0.4' : '1';
      btn.style.cursor  = hasShortage ? 'not-allowed' : 'pointer';
    }
  } catch(e) { preview.innerHTML = ''; }
}

async function saveDispatch() {
  const bomModel    = document.getElementById('dis-bom').value;
  const qtyProduced = Number(document.getElementById('dis-qty').value);
  const date        = document.getElementById('dis-date').value;
  if (!bomModel) { toast('Select a BOM model', 'err'); return; }
  if (!qtyProduced || qtyProduced <= 0) { toast('Enter a valid quantity', 'err'); return; }
  const btn = document.getElementById('dis-btn');
  if (btn.disabled) { toast('Stock insufficient — dispatch nahi ho sakta', 'err'); return; }
  btn.disabled = true; btn.textContent = 'Processing...';
  try {
    const r = await api('addDispatch', {
      reqId: _reqIds.dis,
      bomModel, qtyProduced, date,
      cellVar: _disCellVar, bmsVar: _disBmsVar,
      dispatchTo: document.getElementById('dis-to').value,
      orderRef:   document.getElementById('dis-ref').value,
      by:         document.getElementById('dis-by').value || 'Sandeep',
      remarks:    document.getElementById('dis-remarks').value,
    });
    toast(`Dispatch saved ✓ — ${r.componentsConsumed} components deducted`, 'ok');
    closeM('dispatch-modal');
    _stocks = [];
    loadDispatch();
    loadDash();
  } catch(e) { toast('⛔ ' + e.message, 'err'); }
  finally { btn.disabled = false; btn.style.opacity = '1'; btn.textContent = 'Confirm Dispatch'; }
}

// ── ITEMS ──
async function loadItems() {
  document.getElementById('items-tb').innerHTML = `<tr class="lrow"><td colspan="13"><span class="loader"></span></td></tr>`;
  try {
    const d = await api('getDashboard');
    _stocks = d.stocks || [];
    _items  = _stocks.map(s => s);
    filterItems();
  } catch(e) { toast(e.message, 'err'); }
}

function filterItems() {
  const s  = document.getElementById('item-search').value.toLowerCase();
  const cf = document.getElementById('item-cat-f').value;
  const fl = _items.filter(i =>
    (!s  || i.name.toLowerCase().includes(s)) &&
    (!cf || i.cat === cf)
  );
  const tb = document.getElementById('items-tb');
  const em = document.getElementById('items-empty');
  if (!fl.length) { tb.innerHTML = ''; em.style.display = 'block'; return; }
  em.style.display = 'none';
  tb.innerHTML = fl.map(item => {
    const pct = item.maxL > 0 ? Math.min(100, Math.round(item.currentStock / item.maxL * 100)) : 0;
    const bc  = item.status === 'OK' ? 'var(--green)' : item.status === 'Reorder' ? 'var(--orange)' : 'var(--red)';
    return `<tr>
      <td><div class="item-cell" data-n="${htmlEnc(item.name)}" onclick="viewItem(this.dataset.n)">
        ${item.imgId ? `<img class="item-thumb" src="${imgUrl(item.imgId, 120)}" loading="lazy" alt="">` : `<span class="item-thumb ph">📦</span>`}
        <div>
          <div style="font-weight:600;color:var(--navy);">${item.name}</div>
          ${item.desc ? `<div class="item-desc-mini">${htmlEnc(item.desc)}</div>` : ''}
        </div>
      </div></td>
      <td>${catBadge(item.cat)}</td>
      <td style="color:var(--muted);font-size:12px;">${item.unit || '—'}</td>
      <td style="font-family:var(--mono);">${item.adc || 0}</td>
      <td style="font-family:var(--mono);">${item.lt || 0}d</td>
      <td style="font-family:var(--mono);">${item.sf || 1}</td>
      <td style="font-family:var(--mono);">${item.moq || 0}</td>
      <td style="font-family:var(--mono);">${item.maxL || 0}</td>
      <td style="font-family:var(--mono);color:var(--orange);font-weight:600;">${item.reorderPoint}</td>
      <td>${(item.mit || 0) > 0 ? `<span style="font-family:var(--mono);color:var(--purple);">🚚${item.mit}</span>` : '—'}</td>
      <td>
        <span style="font-family:var(--mono);font-weight:700;font-size:15px;">${item.currentStock}</span>
        <div class="sbw"><div class="sbf" style="width:${pct}%;background:${bc};"></div></div>
      </td>
      <td>${stBadge(item.status)}</td>
      <td style="white-space:nowrap;">
        <button class="btn bg bsm" onclick="editItem('${item.name.replace(/'/g,"\\'")}')">Edit</button>
        <button class="btn bg bsm" onclick="openRename('${item.name.replace(/'/g,"\\'")}')">Rename</button>
        <button class="btn brd bsm" onclick="delItem('${item.name.replace(/'/g,"\\'")}')">Del</button>
      </td>
    </tr>`;
  }).join('');
}

// ── CATEGORY / BRAND CONFIG ──
let _config = {
  categories:  ['Cells','BMS','Charger','Nickel/Busbar','Box','Wire','Consumables','Tools','Packaging'],
  brands:      { 'Cells':['DMEGC','EVE','CATL','Other'], 'BMS':['JK','JBD','Daly','Solar','Other'], 'Charger':['Charge Q','Litpax','Indian','AXIOM','SHAKTI','XSTRONG POWER','Other'], 'Nickel/Busbar':['Nickel','Busbar'], 'Box':['Prismatic','Cylindrical','Other'], 'Wire':['—'], 'Consumables':['—'], 'Tools':['—'], 'Packaging':['—'] },
  units:       ['Pcs','Kg','g','L','ml','Roll','Set','m','Bucket','Meter'],
  departments: ['Volt Wing','Ampere Wing','Volt x Ampere Wing','Mega Grid','Cathodic Wing','Future Cell','Phoenix Wing','Other'],
  catUnits:    { 'Cells':'Pcs','BMS':'Pcs','Charger':'Pcs','Nickel/Busbar':'Kg','Box':'Pcs','Wire':'m','Consumables':'Pcs','Tools':'Pcs','Packaging':'Pcs' },
  catOrder:    ['Cells','BMS','Charger','Nickel/Busbar','Box','Wire','Consumables','Tools','Packaging'],
  noBrandCats: ['Wire','Consumables','Tools','Packaging'],
};

const CAT_BRANDS = new Proxy({}, { get: (_, k) => _config.brands[k] });
const CAT_UNITS  = new Proxy({}, { get: (_, k) => _config.catUnits[k] });

async function loadConfig() {
  try {
    const cfg = await api('getConfig');
    if (cfg && Array.isArray(cfg.catOrder) && cfg.catOrder.length) {
      _config = { ..._config, ...cfg };
    }
    applyConfigToUI();
  } catch(e) {
    applyConfigToUI();
  }
}

function applyConfigToUI() {
  const catGrid = document.getElementById('cat-grid');
  if (catGrid) {
    const icons = { 'BMS':'⚡','Cells':'🔋','Charger':'🔌','Wire':'🔩','Nickel/Busbar':'🪙','Box':'📦','Consumables':'🧰','Tools':'🔧','Packaging':'📦' };
    catGrid.innerHTML = _config.catOrder.map(cat =>
      `<button type="button" class="cat-btn" onclick="selectCat('${cat}')">${icons[cat]||'📦'} ${cat}</button>`
    ).join('');
  }

  document.querySelectorAll('.unit-select').forEach(sel => {
    const cur = sel.value;
    sel.innerHTML = _config.units.map(u => `<option value="${u}">${u}</option>`).join('');
    if (cur) sel.value = cur;
  });

  const catOpts = `<option value="">All Categories</option>` +
    _config.catOrder.map(c => `<option>${c}</option>`).join('');
  document.querySelectorAll('.cat-filter-select').forEach(sel => {
    const cur = sel.value;
    sel.innerHTML = catOpts;
    if (cur) sel.value = cur;
  });

  const catOptsNoAll = _config.catOrder.map(c => `<option>${c}</option>`).join('');
  document.querySelectorAll('.cat-select').forEach(sel => {
    const cur = sel.value;
    sel.innerHTML = `<option value="">-- Select Category --</option>` + catOptsNoAll;
    if (cur) sel.value = cur;
  });

  const deptOpts = `<option value="">-- Select --</option>` +
    _config.departments.map(d => `<option>${d}</option>`).join('');
  document.querySelectorAll('.dept-select').forEach(sel => {
    const cur = sel.value;
    sel.innerHTML = deptOpts;
    if (cur) sel.value = cur;
  });
}

let _selCat = '', _selBrand = '';

function selectCat(cat) {
  _selCat = cat; _selBrand = '';
  document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
  event.target.classList.add('active');
  const brands = (_config.brands[cat] || ['Other']);
  const brandGrid = document.getElementById('brand-grid');
  const brandCustom = document.getElementById('f-brand-custom');
  const noBrandCats = _config.noBrandCats || ['Wire','Consumables','Tools','Packaging'];

  if (brands.length === 1 && brands[0] === '—' || noBrandCats.includes(cat)) {
    document.getElementById('brand-section').style.display = 'none';
    document.getElementById('model-section').style.display = 'block';
    document.getElementById('item-details').style.display = 'block';
    const unitSel = document.getElementById('f-unit');
    if (unitSel) unitSel.value = CAT_UNITS[cat] || 'Pcs';
    _selBrand = cat;
    updItemName();
  } else {
    brandGrid.innerHTML = brands.map(b =>
      `<button type="button" class="brand-btn" onclick="selectBrand('${b}')">${b}</button>`
    ).join('');
    brandCustom.style.display = 'none';
    document.getElementById('brand-section').style.display = 'block';
    document.getElementById('model-section').style.display = 'none';
    document.getElementById('item-details').style.display = 'none';
    document.getElementById('name-preview').style.display = 'none';
  }
}

function selectBrand(brand) {
  _selBrand = brand;
  document.querySelectorAll('.brand-btn').forEach(b => b.classList.remove('active'));
  event.target.classList.add('active');
  const brandCustom = document.getElementById('f-brand-custom');
  if (brand === 'Other') { brandCustom.style.display = 'block'; brandCustom.focus(); }
  else brandCustom.style.display = 'none';
  document.getElementById('model-section').style.display = 'block';
  document.getElementById('item-details').style.display = 'block';
  const unitSel = document.getElementById('f-unit');
  if (unitSel) unitSel.value = CAT_UNITS[_selCat] || 'Pcs';
  updROP();
  updItemName();
}

function updItemName() {
  const brand = _selBrand === 'Other'
    ? (document.getElementById('f-brand-custom').value.trim() || 'Other')
    : _selBrand;
  const model = (document.getElementById('f-model').value || '').trim();
  let name = '';
  if ((_config.noBrandCats || ['Wire','Consumables','Tools','Packaging']).includes(_selCat)) {
    name = model || _selCat;
  } else {
    name = [_selCat, brand, model].filter(Boolean).join(' ');
  }
  const preview = document.getElementById('f-name-preview');
  const nameInput = document.getElementById('f-name');
  const namePreviewDiv = document.getElementById('name-preview');
  if (name && model) {
    preview.textContent = name;
    if (nameInput) nameInput.value = name;
    namePreviewDiv.style.display = 'block';
  } else {
    namePreviewDiv.style.display = 'none';
  }
}

function openItemModal(name) {
  _editItemName = name || null;
  _selCat = ''; _selBrand = '';
  if (name) {
    const item = _items.find(i => i.name === name);
    if (!item) return;
    document.getElementById('im-title').textContent = 'Edit Item';
    document.getElementById('cat-grid').style.display = 'none';
    document.getElementById('brand-section').style.display = 'none';
    document.getElementById('model-section').style.display = 'none';
    document.getElementById('name-preview').style.display = 'block';
    document.getElementById('item-details').style.display = 'block';
    document.getElementById('f-name-preview').textContent = item.name;
    document.getElementById('f-name').value = item.name;
    document.getElementById('f-unit').value  = item.unit || 'Pcs';
    document.getElementById('f-adc').value   = item.adc || 0;
    document.getElementById('f-lt').value    = item.lt || 0;
    document.getElementById('f-sf').value    = item.sf || 1.2;
    document.getElementById('f-mit').value   = item.mit || 0;
    document.getElementById('f-remarks').value = item.remarks || '';
    setItemImgFields(item);
  } else {
    document.getElementById('im-title').textContent = 'Add Item';
    document.getElementById('cat-grid').style.display = 'grid';
    document.getElementById('brand-section').style.display = 'none';
    document.getElementById('model-section').style.display = 'none';
    document.getElementById('name-preview').style.display = 'none';
    document.getElementById('item-details').style.display = 'none';
    document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
    document.getElementById('f-model').value   = '';
    document.getElementById('f-adc').value     = '0';
    document.getElementById('f-lt').value      = '0';
    document.getElementById('f-sf').value      = '1.2';
    document.getElementById('f-mit').value     = '0';
    document.getElementById('f-remarks').value = '';
    setItemImgFields(null);
  }
  updROP();
  document.getElementById('item-modal').classList.add('open');
}
function editItem(name) { openItemModal(name); }

function updROP() {
  const a   = Number(document.getElementById('f-adc').value) || 0;
  const l   = Number(document.getElementById('f-lt').value)  || 0;
  const s   = Number(document.getElementById('f-sf').value)  || 1;
  const u   = document.getElementById('f-unit').value || 'units';
  const max = Math.ceil(a * l * s);
  const rop = Math.ceil(max / 2);
  document.getElementById('f-max-val').value = max;
  document.getElementById('f-rop-val').value = rop;
  document.getElementById('rop-prev').innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-top:4px;">
      <div>
        <div style="font-size:10px;color:var(--muted);margin-bottom:2px;">MAX LEVEL</div>
        <div style="font-family:var(--mono);font-size:18px;font-weight:700;color:var(--green);">${max} <span style="font-size:11px;">${u}</span></div>
        <div style="font-size:10px;color:var(--muted);">${a} × ${l} × ${s}</div>
      </div>
      <div>
        <div style="font-size:10px;color:var(--muted);margin-bottom:2px;">REORDER POINT (AUTO)</div>
        <div style="font-family:var(--mono);font-size:18px;font-weight:700;color:var(--accent);">${rop} <span style="font-size:11px;">${u}</span></div>
        <div style="font-size:10px;color:var(--muted);">= Max ÷ 2</div>
      </div>
      <div>
        <div style="font-size:10px;color:var(--muted);margin-bottom:2px;">MOQ</div>
        <input class="inp" id="f-moq" type="number" min="0" placeholder="Enter MOQ" style="font-family:var(--mono);font-size:14px;font-weight:700;margin-top:2px;">
      </div>
    </div>`;
}

async function saveItem() {
  const name = (document.getElementById('f-name').value || '').trim();
  if (!name) { toast('Please select Category → Brand → Model first', 'err'); return; }
  const btn = document.getElementById('im-btn');
  btn.disabled = true; btn.textContent = 'Saving...';
  const adc  = Number(document.getElementById('f-adc').value) || 0;
  const lt   = Number(document.getElementById('f-lt').value)  || 0;
  const sf   = Number(document.getElementById('f-sf').value)  || 1.2;
  const maxL = Number(document.getElementById('f-max-val').value) || Math.ceil(adc * lt * sf);
  const rop  = Number(document.getElementById('f-rop-val').value) || Math.ceil(maxL / 2);
  const moqEl = document.getElementById('f-moq');
  const moq  = moqEl && moqEl.value ? Number(moqEl.value) : rop;
  const payload = {
    name, cat: _selCat || (_editItemName && (_items.find(i=>i.name===_editItemName)||{}).cat) || 'Other',
    unit: document.getElementById('f-unit').value,
    adc, lt, sf, moq, maxL,
    mit:  Number(document.getElementById('f-mit').value) || 0,
    remarks: document.getElementById('f-remarks').value,
    desc:    (document.getElementById('f-desc') || {}).value || '',
  };
  if (_editItemName) payload.originalName = _editItemName;
  try {
    await api(_editItemName ? 'updateItem' : 'addItem', payload);
    let imgErr = '';
    const imgFile = document.getElementById('f-img')?.files?.[0];
    if (imgFile) {
      btn.textContent = 'Photo upload...';
      try {
        const data = await compressImage(imgFile);
        await api('uploadItemImage', { name, data, mime: 'image/jpeg' });
      } catch (ie) { imgErr = ie.message; }
    }
    if (imgErr) toast('Item save hua, par photo fail: ' + imgErr, 'warn');
    else toast(_editItemName ? 'Item updated ✓' : 'Item added ✓', 'ok');
    closeM('item-modal');
    _items = []; _stocks = [];
    loadItems();
    loadDash();
  } catch(e) { toast(e.message, 'err'); }
  finally { btn.disabled = false; btn.textContent = 'Save Item'; }
}

async function delItem(name) {
  if (!confirm(`Delete "${name}"?`)) return;
  try {
    await api('deleteItem', { name });
    toast('Deleted', 'err');
    _items = []; _stocks = [];
    loadItems();
  } catch(e) { toast(e.message, 'err'); }
}

function openRename(name) {
  document.getElementById('rn-old').value = name;
  document.getElementById('rn-new').value = name;
  document.getElementById('rename-modal').classList.add('open');
}

async function saveRename() {
  const oldName = document.getElementById('rn-old').value.trim();
  const newName = document.getElementById('rn-new').value.trim();
  if (!newName)            { toast('Naya naam daalo', 'err'); return; }
  if (oldName === newName) { toast('Naam same hai — kuch change nahi', 'warn'); return; }
  const btn = document.getElementById('rn-btn');
  btn.disabled = true; btn.textContent = 'Renaming...';
  try {
    const r = await api('renameItemEverywhere', { oldName, newName });
    toast(`✓ Renamed — ${r.cellsUpdated} jagah update hui`, 'ok');
    closeM('rename-modal');
    _items = []; _stocks = [];
    loadItems();
  } catch(e) { toast(e.message, 'err'); }
  finally { btn.disabled = false; btn.textContent = 'Rename Everywhere'; }
}

// ── BOM MANAGER ──
async function loadBom() {
  document.getElementById('bom-tb').innerHTML = `<tr class="lrow"><td colspan="6"><span class="loader"></span></td></tr>`;
  try {
    _boms = await api('getBomModels');
    filterBom();
  } catch(e) { toast(e.message, 'err'); }
}

async function refreshMaster() {
  try {
    const r = await api('refreshMaster');
    toast(`✓ Master se ${r.models} models reload hue`, 'ok');
    _boms = []; _stocks = [];
    loadBom();
  } catch(e) { toast(e.message, 'err'); }
}

function filterBom() {
  const s  = document.getElementById('bom-search').value.toLowerCase();
  const fl = _boms.filter(b => !s || b.bomName.toLowerCase().includes(s) || (b.alias || '').toLowerCase().includes(s));
  const tb = document.getElementById('bom-tb');
  const em = document.getElementById('bom-empty');
  if (!fl.length) { tb.innerHTML = ''; em.style.display = 'block'; return; }
  em.style.display = 'none';
  tb.innerHTML = fl.map(b => {
    const isM = b.source === 'Master';
    let comp = '—';
    if (isM) {
      const lines = (b.items || []).map(x => x.role === 'Backup'
        ? `<span style="color:var(--muted);">Backup: ${htmlEnc(x.item)} ×${x.qty}</span>`
        : `${htmlEnc(x.item)} ×${x.qty}`);
      comp = lines.length ? lines.join('<br>') : '<span style="color:var(--red);">BOM nahi bhara</span>';
    }
    return `<tr>
    <td style="font-weight:600;color:var(--navy);">${b.bomName}
      <span class="badge ${isM ? 'b-ok' : 'b-ro'}" style="font-size:9px;margin-left:4px;">${isM ? 'Master' : 'Legacy'}</span></td>
    <td><span style="font-family:var(--mono);font-size:11px;color:var(--muted);">${b.alias || '—'}</span></td>
    <td style="font-size:12px;">${b.produces || '—'}</td>
    <td style="font-size:11px;line-height:1.5;">${comp}</td>
    <td><span class="badge ${b.active === 'YES' ? 'b-ok' : 'b-ro'}">${b.active === 'YES' ? 'Active' : 'Inactive'}</span></td>
    <td style="white-space:nowrap;">
      ${isM
        ? `<span style="font-size:11px;color:var(--muted);">Master Sheet me edit karo</span>`
        : `<button class="btn bg bsm" onclick="openBomEdit('${b.bomName.replace(/'/g,"\\'")}')">Edit BOM</button>
           <button class="btn brd bsm" onclick="delBom('${b.bomName.replace(/'/g,"\\'")}')">Del</button>`}
    </td>
  </tr>`;
  }).join('');
}

function openBomAddModal() {
  ['bm-name','bm-alias','bm-produces','bm-remarks'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('bom-add-modal').classList.add('open');
}

async function saveBomModel() {
  const bomName = document.getElementById('bm-name').value.trim();
  if (!bomName) { toast('BOM name is required', 'err'); return; }
  const btn = document.getElementById('bm-btn');
  btn.disabled = true; btn.textContent = 'Saving...';
  try {
    await api('addBomModel', {
      bomName,
      alias:    document.getElementById('bm-alias').value,
      produces: document.getElementById('bm-produces').value || bomName,
      remarks:  document.getElementById('bm-remarks').value,
    });
    toast('BOM added ✓', 'ok');
    closeM('bom-add-modal');
    loadBom();
  } catch(e) { toast(e.message, 'err'); }
  finally { btn.disabled = false; btn.textContent = 'Save'; }
}

async function openBomEdit(bomName) {
  _editBomName = bomName;
  document.getElementById('bom-edit-title').textContent = `Edit BOM: ${bomName}`;
  document.getElementById('bom-edit-modal').classList.add('open');
  if (!_items.length) {
    try {
      const d = await api('getDashboard');
      _stocks = d.stocks || [];
      _items  = _stocks;
    } catch(e) {}
  }
  try {
    const items = await api('getBomItems', { bomName });
    _bomRows = items.map(i => ({ component: i.component, qty: i.qty, unit: i.unit }));
    if (!_bomRows.length) _bomRows = [{ component: '', qty: '', unit: 'Pcs' }];
    renderBomRows();
  } catch(e) {
    _bomRows = [{ component: '', qty: '', unit: 'Pcs' }];
    renderBomRows();
  }
}

function buildGroupedItemOptions() {
  const catOrder = _config.catOrder || ['Cells','BMS','Charger','Nickel/Busbar','Box','Wire','Consumables','Tools','Packaging'];
  const catIcons = {'Cells':'🔋','BMS':'⚡','Charger':'🔌','Nickel/Busbar':'🪙','Box':'📦','Wire':'🔩','Consumables':'🧰','Tools':'🔧','Packaging':'📦'};

  // category-wise group banao
  const grouped = {};
  _items.forEach(i => {
    const cat = i.cat || 'Other';
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push(i);
  });

  // catOrder ke hisaab se sort — jo catOrder me nahi wo aakhir me
  const cats = Object.keys(grouped).sort((a, b) => {
    const ia = catOrder.indexOf(a), ib = catOrder.indexOf(b);
    if (ia === -1 && ib === -1) return a.localeCompare(b);
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });

  return cats.map(cat => {
    const items = grouped[cat].sort((a, b) => a.name.localeCompare(b.name));
    const opts = items.map(i => `<option value="${i.name}">${i.name}</option>`).join('');
    return `<optgroup label="${catIcons[cat] || '📦'} ${cat}">${opts}</optgroup>`;
  }).join('');
}

function renderBomRows() {
  const wrap = document.getElementById('bom-rows-wrap');
  const itemOpts = buildGroupedItemOptions();
  wrap.innerHTML = _bomRows.map((row, i) => `
    <div class="bom-row" id="brow-${i}">
      <select class="inp" onchange="_bomRows[${i}].component=this.value">
        <option value="">Select Component</option>
        ${itemOpts}
        ${row.component && !_items.find(x => x.name === row.component) ? `<option value="${row.component}" selected>${row.component}</option>` : ''}
      </select>
      <input class="inp" type="number" min="0" step="0.01" value="${row.qty}" placeholder="Qty" onchange="_bomRows[${i}].qty=Number(this.value)">
      <select class="inp" onchange="_bomRows[${i}].unit=this.value">
        <option ${row.unit==='Pcs'?'selected':''}>Pcs</option>
        <option ${row.unit==='Kg'?'selected':''}>Kg</option>
        <option ${row.unit==='Metres'?'selected':''}>Metres</option>
        <option ${row.unit==='Roll'?'selected':''}>Roll</option>
      </select>
      <button class="btn brd bsm" onclick="removeBomRow(${i})">✕</button>
    </div>
  `).join('');
  _bomRows.forEach((row, i) => {
    const sel = wrap.querySelector(`#brow-${i} select`);
    if (sel && row.component) sel.value = row.component;
  });
}

function addBomRow() { _bomRows.push({ component: '', qty: '', unit: 'Pcs' }); renderBomRows(); }
function removeBomRow(i) { _bomRows.splice(i, 1); renderBomRows(); }

async function saveBomItems() {
  const valid = _bomRows.filter(r => r.component && r.qty > 0);
  if (!valid.length) { toast('Add at least one component', 'err'); return; }
  const btn = document.getElementById('bom-edit-btn');
  btn.disabled = true; btn.textContent = 'Saving...';
  try {
    await api('saveBomItems', { bomName: _editBomName, items: valid });
    toast('BOM saved ✓', 'ok');
    closeM('bom-edit-modal');
    loadBom();
  } catch(e) { toast(e.message, 'err'); }
  finally { btn.disabled = false; btn.textContent = 'Save BOM'; }
}

async function delBom(bomName) {
  if (!confirm(`Delete BOM "${bomName}"? Components bhi delete ho jaayenge.`)) return;
  try {
    await api('deleteBomModel', { bomName });
    toast('BOM deleted', 'err');
    loadBom();
  } catch(e) { toast(e.message, 'err'); }
}

// ── STOCK TREE VIEW ──
let _stockViewMode = 'table';

function toggleStockView() {
  _stockViewMode = _stockViewMode === 'table' ? 'tree' : 'table';
  const btn = document.getElementById('stock-view-btn');
  if (_stockViewMode === 'tree') {
    btn.textContent = '📋 Table View';
    document.getElementById('stock-table-wrap').style.display = 'none';
    document.getElementById('stock-tree').style.display = 'block';
    renderStockTree(_stocks);
  } else {
    btn.textContent = '🌳 Tree View';
    document.getElementById('stock-table-wrap').style.display = 'block';
    document.getElementById('stock-tree').style.display = 'none';
    filterStock();
  }
}

function parseBrand(item) {
  const noBrandCats = _config.noBrandCats || ['Wire','Consumables','Tools','Packaging'];
  if (noBrandCats.includes(item.cat)) return item.name;
  const parts = item.name.split(' ');
  if (parts.length >= 2) return parts[1];
  return item.cat || 'Other';
}

function renderStockTree(stocks) {
  const wrap = document.getElementById('stock-tree');
  if (!stocks || !stocks.length) {
    wrap.innerHTML = `<div class="empty"><div class="ei">📈</div><div class="et">No data</div></div>`;
    return;
  }
  const tree = {};
  stocks.forEach(s => {
    const cat   = s.cat || 'Other';
    const noBrandCats = _config.noBrandCats || ['Wire','Consumables','Tools','Packaging'];
    const brand = noBrandCats.includes(cat) ? '__direct__' : parseBrand(s);
    if (!tree[cat]) tree[cat] = {};
    if (!tree[cat][brand]) tree[cat][brand] = [];
    tree[cat][brand].push(s);
  });
  let html = '';
  const CAT_ORDER = _config.catOrder || ['Cells','BMS','Charger','Nickel/Busbar','Box','Wire','Consumables','Tools','Packaging'];
  const sortedCats = [...Object.keys(tree)].sort((a,b) => {
    const ai = CAT_ORDER.indexOf(a); const bi = CAT_ORDER.indexOf(b);
    if (ai === -1 && bi === -1) return a.localeCompare(b);
    if (ai === -1) return 1; if (bi === -1) return -1;
    return ai - bi;
  });
  sortedCats.forEach(cat => {
    const brands = tree[cat];
    const catTotal  = Object.values(brands).flat().reduce((s,i) => s + i.currentStock, 0);
    const catAlerts = Object.values(brands).flat().filter(i => i.status !== 'OK').length;
    const catItems  = Object.values(brands).flat().length;
    html += `<div class="tree-cat">
      <div class="tree-cat-header" onclick="toggleTree('cat-${cat}')">
        <div class="tree-cat-title">
          <span style="font-size:16px;">${getCatIcon(cat)}</span>
          <h3>${cat}</h3>
          <span class="tree-cat-count">${catItems} models</span>
          ${catAlerts > 0 ? `<span class="badge b-ro">⚠ ${catAlerts}</span>` : '<span class="badge b-ok">✓ OK</span>'}
        </div>
        <div class="tree-cat-meta">
          <span class="tree-cat-stock">${catTotal} total</span>
          <span class="tree-arrow" id="arr-cat-${cat}">▼</span>
        </div>
      </div>
      <div id="cat-${cat}" style="display:none;">`;
    Object.keys(brands).sort().forEach(brand => {
      const models = brands[brand];
      const brandTotal  = models.reduce((s,i) => s + i.currentStock, 0);
      const brandAlerts = models.filter(i => i.status !== 'OK').length;

      if (brand === '__direct__') {
        html += `<div class="tree-brand">
          <div class="tree-model-headers">
            <span>Item</span><span>Unit</span><span>ROP</span><span>Max</span><span>MIT</span><span>Store Stock</span><span>WIP</span><span>Status</span>
          </div>
          <div class="tree-models">
            ${models.map(m => {
              const pct = m.maxL > 0 ? Math.min(100, Math.round(m.currentStock/m.maxL*100)) : 0;
              const bc = m.status==='OK' ? 'var(--green)' : m.status==='Reorder' ? 'var(--orange)' : 'var(--red)';
              return `<div class="tree-model-row">
                <span class="tree-model-name" style="cursor:pointer;" data-n="${htmlEnc(m.name)}" onclick="viewItem(this.dataset.n)">${m.imgId ? '📷 ' : ''}${m.name}</span>
                <span style="color:var(--muted);">${m.unit||'—'}</span>
                <span style="font-family:var(--mono);color:var(--orange);">${m.reorderPoint}</span>
                <span style="font-family:var(--mono);color:var(--navy);">${m.maxL||0}</span>
                <span style="font-family:var(--mono);color:var(--purple);">${m.mit||0}</span>
                <span>
                  <span style="font-family:var(--mono);font-weight:700;font-size:14px;">${m.currentStock}</span>
                  <div style="height:3px;background:var(--border);border-radius:2px;margin-top:3px;width:60px;">
                    <div style="height:100%;width:${pct}%;background:${bc};border-radius:2px;"></div>
                  </div>
                </span>
                <span style="font-family:var(--mono);font-weight:700;font-size:14px;color:${m.wip>0?'var(--purple)':'var(--light)'};">
                  ${m.wip > 0 ? m.wip : '—'}
                </span>
                <span>${stBadge(m.status)}</span>
              </div>`;
            }).join('')}
          </div>
        </div>`;
        return;
      }
      html += `<div class="tree-brand">
        <div class="tree-brand-header" onclick="toggleTree('brand-${cat}-${brand}')">
          <div class="tree-brand-title">
            <span style="font-size:13px;">🏷</span>
            <h4>${brand}</h4>
            <span style="font-size:11px;color:var(--muted);">${models.length} models</span>
            ${brandAlerts > 0 ? `<span class="badge b-ro" style="font-size:9px;">⚠ ${brandAlerts}</span>` : ''}
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="tree-brand-stock">${brandTotal}</span>
            <span class="tree-arrow" id="arr-brand-${cat}-${brand}">▼</span>
          </div>
        </div>
        <div id="brand-${cat}-${brand}" style="display:none;">
          <div class="tree-model-headers">
            <span>Model</span><span>Unit</span><span>ROP</span><span>Max</span><span>MIT</span><span>Store Stock</span><span>WIP</span><span>Status</span>
          </div>
          <div class="tree-models">
            ${models.map(m => {
              const pct = m.maxL > 0 ? Math.min(100, Math.round(m.currentStock/m.maxL*100)) : 0;
              const bc = m.status==='OK' ? 'var(--green)' : m.status==='Reorder' ? 'var(--orange)' : 'var(--red)';
              return `<div class="tree-model-row">
                <span class="tree-model-name" style="cursor:pointer;" data-n="${htmlEnc(m.name)}" onclick="viewItem(this.dataset.n)">${m.imgId ? '📷 ' : ''}${m.name}</span>
                <span style="color:var(--muted);">${m.unit||'—'}</span>
                <span style="font-family:var(--mono);color:var(--orange);">${m.reorderPoint}</span>
                <span style="font-family:var(--mono);color:var(--navy);">${m.maxL||0}</span>
                <span style="font-family:var(--mono);color:var(--purple);">${m.mit||0}</span>
                <span>
                  <span style="font-family:var(--mono);font-weight:700;font-size:14px;">${m.currentStock}</span>
                  <div style="height:3px;background:var(--border);border-radius:2px;margin-top:3px;width:60px;">
                    <div style="height:100%;width:${pct}%;background:${bc};border-radius:2px;"></div>
                  </div>
                </span>
                <span style="font-family:var(--mono);font-weight:700;font-size:14px;color:${m.wip>0?'var(--purple)':'var(--light)'};">
                  ${m.wip > 0 ? m.wip : '—'}
                </span>
                <span>${stBadge(m.status)}</span>
              </div>`;
            }).join('')}
          </div>
        </div>
      </div>`;
    });
    html += `</div></div>`;
  });
  wrap.innerHTML = html;
}

function toggleTree(id) {
  const el = document.getElementById(id);
  const arr = document.getElementById('arr-' + id);
  if (!el) return;
  if (el.style.display === 'none') { el.style.display = 'block'; if (arr) arr.classList.add('open'); }
  else { el.style.display = 'none'; if (arr) arr.classList.remove('open'); }
}

function getCatIcon(cat) {
  const icons = {'Cells':'🔋','BMS':'⚡','Charger':'🔌','Nickel/Busbar':'🪙','Box':'📦','Wire':'🔩','Consumables':'🧰','Tools':'🔧','Packaging':'📦'};
  return icons[cat] || '📦';
}

// ── STOCK SUMMARY ──
async function loadStock() {
  document.getElementById('stock-tb').innerHTML = `<tr class="lrow"><td colspan="9"><span class="loader"></span></td></tr>`;
  try {
    _stocks = await api('getStockSummary');
    filterStock();
  } catch(e) { toast(e.message, 'err'); }
}
function filterStock() {
  const s   = document.getElementById('stock-search').value.toLowerCase();
  const sf  = document.getElementById('stock-status-f').value;
  const scf = document.getElementById('stock-cat-f').value;
  const fl  = _stocks.filter(i =>
    (!s   || i.name.toLowerCase().includes(s)) &&
    (!sf  || i.status === sf) &&
    (!scf || i.cat === scf)
  );
  const tb = document.getElementById('stock-tb');
  const em = document.getElementById('stock-empty');
  if (!fl.length) { tb.innerHTML = ''; em.style.display = 'block'; return; }
  em.style.display = 'none';
  if (_stockViewMode === 'tree') { renderStockTree(fl); return; }
  tb.innerHTML = fl.map(item => {
    const brand = parseBrand(item);
    const pct = item.maxL > 0 ? Math.min(100, Math.round(item.currentStock / item.maxL * 100)) : 0;
    const bc  = item.status === 'OK' ? 'var(--green)' : item.status === 'Reorder' ? 'var(--orange)' : 'var(--red)';
    return `<tr>
      <td style="font-weight:600;color:var(--navy);">${item.name}</td>
      <td>${catBadge(item.cat)}</td>
      <td><span style="font-size:11px;font-weight:600;color:var(--teal);">${brand}</span></td>
      <td style="color:var(--muted);font-size:12px;">${item.unit || '—'}</td>
      <td style="font-family:var(--mono);color:var(--orange);font-weight:600;">${item.reorderPoint}</td>
      <td>${(item.mit||0) > 0 ? `<span style="font-family:var(--mono);color:var(--purple);">🚚${item.mit}</span>` : '—'}</td>
      <td>
        <span style="font-family:var(--mono);font-weight:700;font-size:16px;">${item.currentStock}</span>
        <div class="sbw"><div class="sbf" style="width:${pct}%;background:${bc};"></div></div>
      </td>
      <td style="font-family:var(--mono);color:${item.stockToOrder > 0 ? 'var(--red)' : 'var(--green)'};font-weight:600;">
        ${item.stockToOrder > 0 ? item.stockToOrder : '—'}
      </td>
      <td>${stBadge(item.status)}</td>
    </tr>`;
  }).join('');
}

// ── NON-MOVING HELPER — 30 din se koi IN/OUT nahi ──
let _nonMovingSet = null;   // Set of item names jo non-moving hain

async function computeNonMoving() {
  const [inRows, outRows] = await Promise.all([
    api('getInward', {}),
    api('getOutward', {}),
  ]);
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 30);

  // har item ki last movement date
  const lastMove = {};
  const bump = (name, dateStr) => {
    const d = new Date(dateStr);
    if (isNaN(d)) return;
    if (!lastMove[name] || d > lastMove[name]) lastMove[name] = d;
  };
  inRows.forEach(r => bump(r.itemName, r.date));
  outRows.forEach(r => bump(r.itemName, r.date));

  const set = new Set();
  const lastMap = {};
  _stocks.forEach(s => {
    const lm = lastMove[s.name];
    lastMap[s.name] = lm || null;
    // non-moving = koi movement 30 din ke andar nahi (kabhi na hui ho to bhi)
    if (!lm || lm < cutoff) set.add(s.name);
  });
  _nonMovingSet = set;
  _nonMovingLast = lastMap;
  return set;
}

let _nonMovingLast = {};

// ── REORDER ──
// AFTER
async function loadReorder() {
  document.getElementById('ro-content').innerHTML = `<div class="empty"><div class="ei">⏳</div><div class="et">Loading...</div></div>`;
  try {
    if (!_stocks.length) _stocks = await api('getStockSummary');
    await computeNonMoving();
    const nm = _nonMovingSet || new Set();

    // Critical/Reorder me se non-moving HATA do
    const cr  = _stocks.filter(s => s.status === 'Critical' && !nm.has(s.name));
    const ro  = _stocks.filter(s => s.status === 'Reorder'  && !nm.has(s.name));
    const ok  = _stocks.filter(s => s.status === 'OK'       && !nm.has(s.name));
    // Non-moving = saare items jo 30 din se static
    const nmItems = _stocks.filter(s => nm.has(s.name))
                           .sort((a,b) => a.name.localeCompare(b.name));

    let html  = '';
    if (!cr.length && !ro.length) {
      html = `<div class="empty"><div class="ei">✅</div><div class="et">All stocks healthy!</div><div class="es">${ok.length} items — koi reorder nahi chahiye</div></div>`;
    } else {
      if (cr.length) html += `<div class="sdiv" style="color:var(--red);">🔴 Critical — Out of Stock (${cr.length})</div><div class="ro-grid">${cr.map(roCard).join('')}</div>`;
      if (ro.length) html += `<div class="sdiv" style="color:var(--orange);margin-top:18px;">🟠 Reorder Required (${ro.length})</div><div class="ro-grid">${ro.map(roCard).join('')}</div>`;
      if (ok.length) html += `<div class="sdiv" style="color:var(--green);margin-top:18px;">✅ Healthy (${ok.length} items)</div>`;
    }

    // ── NON-MOVING SECTION ──
    if (nmItems.length) {
      html += `<div class="sdiv" style="color:var(--muted);margin-top:24px;">💤 Non-Moving Items — 1 month se koi IN/OUT nahi (${nmItems.length})</div>`;
      html += `<div class="card"><div class="tw"><table>
        <thead><tr><th>Item Name</th><th>Category</th><th>Current Stock</th><th>Last Movement</th></tr></thead>
        <tbody>${nmItems.map(s => {
          const lm = _nonMovingLast[s.name];
          const lmStr = lm ? lm.toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}) : '<span style="color:var(--red);">Never</span>';
          return `<tr>
            <td style="font-weight:600;color:var(--navy);">${s.name}</td>
            <td>${catBadge(s.cat)}</td>
            <td style="font-family:var(--mono);font-weight:700;">${s.currentStock} <span style="font-size:10px;color:var(--muted);">${s.unit||''}</span></td>
            <td style="font-size:12px;color:var(--muted);">${lmStr}</td>
          </tr>`;
        }).join('')}</tbody>
      </table></div></div>`;
    }

    document.getElementById('ro-content').innerHTML = html;
  } catch(e) { toast(e.message, 'err'); }
}
function roCard(s) {
  const isCr = s.status === 'Critical';
  const pct  = s.maxL > 0 ? Math.min(100, Math.round(s.currentStock / s.maxL * 100)) : 0;
  const bc   = isCr ? 'var(--red)' : 'var(--orange)';
  return `<div class="ro-card ${isCr ? 'cr' : 'ro'}">
    <div class="ro-left">
      <div class="iname">${s.name} ${catBadge(s.cat)}</div>
      <div class="imeta">
        <span>ADC: <b>${s.adc || 0}/day</b></span>
        <span>Lead: <b>${s.lt || 0}d</b></span>
        <span>ROP: <b>${s.reorderPoint}</b></span>
        <span>MOQ: <b>${s.moq || 0}</b></span>
        <span>MIT: <b>${s.mit || 0}</b></span>
      </div>
      <div class="sbw" style="width:180px;margin-top:7px;"><div class="sbf" style="width:${pct}%;background:${bc};"></div></div>
    </div>
    <div class="ro-right">
      <div class="snum ${isCr ? 'cr' : 'ro'}">${s.currentStock} <span style="font-size:12px;color:var(--muted);">${s.unit || ''}</span></div>
      <div class="sug">Order: <b style="color:var(--navy);">${s.stockToOrder > 0 ? s.stockToOrder : s.moq || '—'}</b></div>
      ${stBadge(s.status)}
    </div>
  </div>`;
}

// ── DAILY CLOSING ──
async function genClosing() {
  const date = document.getElementById('cl-date').value || today();
  document.getElementById('cl-content').innerHTML = `<div class="empty"><div class="ei">⏳</div><div class="et">Generating...</div></div>`;
  try {
    const rows = await api('getClosing', { date });
    _clRows = rows; _clDate = date;
    const tIn  = rows.reduce((s,r) => s + r.todayIn,  0);
    const tOut = rows.reduce((s,r) => s + r.todayOut, 0);
    const al   = rows.filter(r => r.status !== 'OK').length;
    let html = `<div style="font-family:var(--mono);font-size:12px;color:var(--accent);font-weight:600;margin-bottom:14px;">📅 Daily Closing — ${fmtD(date)}</div>`;
    html += `<div class="cl-sum">
      <div class="sc gn"><div class="sc-bar"></div><div class="sc-icon">📥</div><div class="sc-label">Total Inward</div><div class="sc-val">${tIn}</div></div>
      <div class="sc rd"><div class="sc-bar"></div><div class="sc-icon">📤</div><div class="sc-label">Total Outward</div><div class="sc-val">${tOut}</div></div>
      <div class="sc or"><div class="sc-bar"></div><div class="sc-icon">⚠️</div><div class="sc-label">Below ROP</div><div class="sc-val">${al}</div></div>
    </div>`;
    html += `<div class="card"><div class="tw"><table>
      <thead><tr><th>Item Name</th><th>Category</th><th>Opening</th><th>Today IN</th><th>Today OUT</th><th>Closing Stock</th><th>MIT</th><th>ROP</th><th>Status</th></tr></thead>
      <tbody>${rows.map(r => `<tr>
        <td style="font-weight:600;">${r.name}</td>
        <td>${catBadge(r.cat)}</td>
        <td style="font-family:var(--mono);">${r.opening}</td>
        <td style="font-family:var(--mono);color:var(--green);font-weight:600;">${r.todayIn > 0 ? '+' + r.todayIn : '—'}</td>
        <td style="font-family:var(--mono);color:var(--red);font-weight:600;">${r.todayOut > 0 ? '-' + r.todayOut : '—'}</td>
        <td style="font-family:var(--mono);font-weight:700;font-size:15px;">${r.closing} <span style="font-size:10px;color:var(--muted);">${r.unit||''}</span></td>
        <td>${(r.mit||0) > 0 ? `<span style="font-family:var(--mono);color:var(--purple);">🚚${r.mit}</span>` : '—'}</td>
        <td style="font-family:var(--mono);color:var(--orange);">${r.reorderPoint}</td>
        <td>${stBadge(r.status)}</td>
      </tr>`).join('')}</tbody>
    </table></div></div>`;
    document.getElementById('cl-content').innerHTML = html;
  } catch(e) { toast(e.message, 'err'); }
}

function switchClTab(tab) {
  const single  = document.getElementById('cl-single-wrap');
  const range   = document.getElementById('cl-range-wrap');
  const heatmap = document.getElementById('cl-heatmap-wrap');
  const btnS    = document.getElementById('cl-tab-single');
  const btnR    = document.getElementById('cl-tab-range');
  const btnH    = document.getElementById('cl-tab-heatmap');

  single.style.display  = 'none';
  range.style.display   = 'none';
  heatmap.style.display = 'none';
  [btnS, btnR, btnH].forEach(b => { if(b){ b.style.borderColor=''; b.style.color=''; } });

  if (tab === 'single') {
    single.style.display = 'block';
    if (btnS) { btnS.style.borderColor='var(--accent)'; btnS.style.color='var(--accent)'; }
  } else if (tab === 'range') {
    range.style.display = 'block';
    if (btnR) { btnR.style.borderColor='var(--accent)'; btnR.style.color='var(--accent)'; }
    const t = new Date(); const f = new Date(t); f.setDate(f.getDate()-6);
    document.getElementById('cl-to').value   = t.toISOString().slice(0,10);
    document.getElementById('cl-from').value = f.toISOString().slice(0,10);
  } else if (tab === 'heatmap') {
    heatmap.style.display = 'block';
    if (btnH) { btnH.style.borderColor='var(--accent)'; btnH.style.color='var(--accent)'; }
    const now = new Date();
    const hmMonth = document.getElementById('hm-month');
    if (hmMonth && !hmMonth.value) {
      hmMonth.value = now.toISOString().slice(0,7);
    }
    loadHeatmapItems();
  }
}

let _historyData = [];

async function genHistory() {
  const from = document.getElementById('cl-from').value;
  const to   = document.getElementById('cl-to').value;
  if (!from || !to) { toast('Please select a date range', 'err'); return; }
  if (from > to)    { toast('From date must be before To date', 'err'); return; }
  const wrap = document.getElementById('cl-history-content');
  wrap.innerHTML = `<div class="empty"><div class="ei">⏳</div><div class="et">Loading history...</div></div>`;
  try {
    const data = await api('getClosingHistory', { from, to });
    _historyData = data;
    if (!data.length) {
      wrap.innerHTML = `<div class="empty"><div class="ei">📭</div><div class="et">No snapshots found</div><div class="es">Pehle Daily Closing save karo</div></div>`;
      return;
    }
    const totalDays = data.length;
    const totalIn   = data.reduce((s,d) => s + d.totalIn,  0);
    const totalOut  = data.reduce((s,d) => s + d.totalOut, 0);
    let html = `<div class="cl-sum" style="margin-bottom:16px;">
        <div class="sc bl"><div class="sc-bar"></div><div class="sc-icon">📅</div><div class="sc-label">Days</div><div class="sc-val">${totalDays}</div></div>
        <div class="sc gn"><div class="sc-bar"></div><div class="sc-icon">📥</div><div class="sc-label">Total Inward</div><div class="sc-val">${totalIn}</div></div>
        <div class="sc rd"><div class="sc-bar"></div><div class="sc-icon">📤</div><div class="sc-label">Total Outward</div><div class="sc-val">${totalOut}</div></div>
      </div>`;
    data.forEach(day => {
      html += `<div class="card" style="margin-bottom:10px;">
          <div class="ch" style="cursor:pointer;" onclick="toggleDay('day-${day.date}')">
            <div style="display:flex;align-items:center;gap:12px;">
              <h2>📅 ${fmtD(day.date)}</h2>
              <span style="font-size:11px;color:var(--muted);">IN: <b style="color:var(--green);">+${day.totalIn}</b> &nbsp; OUT: <b style="color:var(--red);">-${day.totalOut}</b></span>
              ${day.alerts > 0 ? `<span class="badge b-ro">⚠ ${day.alerts} alerts</span>` : '<span class="badge b-ok">✓ All OK</span>'}
            </div>
            <span style="color:var(--muted);font-size:13px;" id="arrow-${day.date}">▼</span>
          </div>
          <div id="day-${day.date}" style="display:none;">
            <div class="tw"><table>
                <thead><tr><th>Item</th><th>Unit</th><th>Opening</th><th>IN</th><th>OUT</th><th>Closing</th><th>ROP</th><th>Status</th></tr></thead>
                <tbody>${day.rows.map(r => `<tr>
                    <td style="font-weight:600;">${r.name}</td>
                    <td style="color:var(--muted);font-size:12px;">${r.unit||'—'}</td>
                    <td style="font-family:var(--mono);">${r.opening}</td>
                    <td style="font-family:var(--mono);color:var(--green);font-weight:600;">${r.todayIn > 0 ? '+'+r.todayIn : '—'}</td>
                    <td style="font-family:var(--mono);color:var(--red);font-weight:600;">${r.todayOut > 0 ? '-'+r.todayOut : '—'}</td>
                    <td style="font-family:var(--mono);font-weight:700;font-size:15px;">${r.closing}</td>
                    <td style="font-family:var(--mono);color:var(--orange);">${r.reorderPoint}</td>
                    <td>${stBadge(r.status)}</td>
                  </tr>`).join('')}
                </tbody>
              </table></div>
          </div>
        </div>`;
    });
    wrap.innerHTML = html;
  } catch(e) { toast(e.message, 'err'); }
}

function toggleDay(id) {
  const el  = document.getElementById(id);
  const date = id.replace('day-', '');
  const arr = document.getElementById('arrow-' + date);
  if (el.style.display === 'none') { el.style.display = 'block'; if (arr) arr.textContent = '▲'; }
  else { el.style.display = 'none'; if (arr) arr.textContent = '▼'; }
}

function exportHistoryCSV() {
  if (!_historyData.length) { toast('Please load history first', 'warn'); return; }
  let csv = 'Date,Item Name,Category,Unit,Opening,Today IN,Today OUT,Closing,ROP,Status\n';
  _historyData.forEach(day => {
    day.rows.forEach(r => {
      csv += `${r.date},"${r.name}",${r.cat},${r.unit},${r.opening},${r.todayIn},${r.todayOut},${r.closing},${r.reorderPoint},${r.status}\n`;
    });
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = `Litpax_History_${document.getElementById('cl-from').value}_to_${document.getElementById('cl-to').value}.csv`;
  a.click();
  toast('CSV downloaded ✓', 'ok');
}

async function saveSnapshot() {
  try {
    const r = await api('saveSnapshot', { date: _clDate || today() });
    toast(`Snapshot saved ✓ — ${r.rows} rows`, 'ok');
  } catch(e) { toast(e.message, 'err'); }
}

// ── MONTHLY STOCK HEATMAP ──
async function loadHeatmapItems() { /* not needed */ }

async function genHeatmap() {
  const month = document.getElementById('hm-month').value;
  const cat   = (document.getElementById('hm-cat') || {}).value || '';
  const wrap  = document.getElementById('hm-content');

  if (!month) { toast('Month select karo', 'err'); return; }

  wrap.innerHTML = `<div class="empty"><div class="ei">⏳</div><div class="et">Calculating${cat ? ' — '+cat : ' all items'}...</div></div>`;

  try {
    if (!_stocks.length) _stocks = await api('getStockSummary');

    const data = await api('getMonthlyStockAll', { month });

    const days  = data.days;
    const items = cat
      ? data.items.filter(i => { const s = _stocks.find(x => x.name === i.name); return s ? s.cat === cat : false; })
      : data.items;

    if (!days.length || !items.length) {
      wrap.innerHTML = `<div class="empty"><div class="ei">📭</div><div class="et">No data</div></div>`;
      return;
    }

    const monthName = new Date(month + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

    function getColor(stock, maxL) {
      if (stock === null || stock === undefined) return { bg: '#f3f4f6', text: '#d1d5db' };
      if (stock === 0) return { bg: '#f3f4f6', text: '#9ca3af' };
      if (maxL <= 0) return { bg: '#e5e7eb', text: '#6b7280' };
      const pct = stock / maxL * 100;
      if (stock > maxL) return { bg: '#7c3aed', text: '#fff' };
      if (pct >= 66)    return { bg: '#f97316', text: '#fff' };
      if (pct >= 33)    return { bg: '#eab308', text: '#1a1a1a' };
      return              { bg: '#ef4444', text: '#fff' };
    }

    const dateLabels = days.map(d => {
      const dt = new Date(d + 'T00:00:00');
      return { date: d, day: dt.getDate(), dow: dt.toLocaleDateString('en-IN', { weekday: 'short' }) };
    });

    let html = `
      <div class="card">
        <div class="ch" style="background:linear-gradient(90deg,#f8faff,#f0f4ff);">
          <h2>📅 ${monthName} — All Items Stock Heatmap</h2>
          <span style="font-size:11px;color:var(--muted);">${items.length} items · ${days.length} days</span>
        </div>
        <div style="padding:16px 18px;overflow-x:auto;">
          <table style="border-collapse:collapse;font-size:11px;width:100%;">
            <thead>
              <tr>
                <th style="text-align:left;padding:6px 10px;background:var(--s2);border:1px solid var(--border);min-width:160px;font-size:10px;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;position:sticky;left:0;z-index:2;">Item</th>
                <th style="padding:6px 8px;background:var(--s2);border:1px solid var(--border);min-width:60px;font-size:10px;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;text-align:center;">Max</th>
                ${dateLabels.map(dl => `
                  <th style="padding:4px 2px;background:var(--s2);border:1px solid var(--border);min-width:38px;text-align:center;">
                    <div style="font-size:9px;color:var(--muted);">${dl.dow}</div>
                    <div style="font-size:11px;font-weight:700;color:var(--navy);">${dl.day}</div>
                  </th>`).join('')}
              </tr>
            </thead>
            <tbody>
              ${items.map(item => `
                <tr>
                  <td style="padding:5px 10px;border:1px solid var(--border);font-weight:600;color:var(--navy);font-size:12px;white-space:nowrap;background:#fff;position:sticky;left:0;z-index:1;">${item.name}</td>
                  <td style="padding:5px 8px;border:1px solid var(--border);text-align:center;font-family:var(--mono);font-size:11px;font-weight:700;color:var(--orange);background:#fffbf5;">${item.maxL || '—'}</td>
                  ${item.closings.map(stock => {
                    const c = getColor(stock, item.maxL);
                    const label = stock === null || stock === undefined ? '—' : stock;
                    return `<td style="padding:0;border:1px solid rgba(0,0,0,.06);">
                      <div style="background:${c.bg};color:${c.text};font-family:var(--mono);font-size:11px;font-weight:700;text-align:center;padding:6px 2px;min-height:32px;display:flex;align-items:center;justify-content:center;" title="${item.name}: ${label} ${item.unit}">
                        ${label}
                      </div>
                    </td>`;
                  }).join('')}
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>`;

    wrap.innerHTML = html;
  } catch(e) {
    toast(e.message, 'err');
    wrap.innerHTML = `<div class="empty"><div class="ei">❌</div><div class="et">${e.message}</div></div>`;
  }
}

function populateItemSelect(id) {
  const sel = document.getElementById(id);
  if (_items.length) {
    sel.innerHTML = _items.map(i => `<option value="${i.name}">${i.name}</option>`).join('');
  } else {
    api('getStockSummary').then(d => {
      _stocks = d; _items = d;
      sel.innerHTML = d.map(i => `<option value="${i.name}">${i.name}</option>`).join('');
    }).catch(() => {});
  }
}

async function populateBomSelect(id) {
  const sel = document.getElementById(id);
  try {
    if (!_boms.length) _boms = await api('getBomModels');
    const list = _boms.filter(b => b.source === 'Master' && b.active === 'YES');
    sel.innerHTML = list.map(b => `<option value="${htmlEnc(b.bomName)}">${b.bomName}${b.alias ? ' — ' + b.alias : ''}</option>`).join('');
    if (list.length) updDispatchPreview();
  } catch(e) {
    sel.innerHTML = '<option>No BOM models found</option>';
  }
}

function closeM(id) { document.getElementById(id).classList.remove('open'); }

let _tt;
function toast(msg, type) {
  const t = document.getElementById('toast');
  t.innerHTML = `<span>${type === 'ok' ? '✓' : type === 'err' ? '✕' : '!'}</span> ${msg}`;
  t.className = `show ${type || 'ok'}`;
  clearTimeout(_tt);
  _tt = setTimeout(() => t.className = '', 3500);
}

// ============================================================
// OPENING STOCK
// ============================================================
let _openingData = [];

async function loadOpeningStock() {
  document.getElementById('opening-tb').innerHTML = `<tr class="lrow"><td colspan="5"><span class="loader"></span></td></tr>`;
  try {
    if (!_items.length) {
      const d = await api('getDashboard');
      _stocks = d.stocks || []; _items = _stocks;
    }
    _openingData = await api('getOpeningStock');
    filterOpeningStock();
  } catch(e) { toast(e.message, 'err'); }
}

function filterOpeningStock() {
  const cat = (document.getElementById('opening-cat-f') || {}).value || '';
  const openMap = {};
  _openingData.forEach(o => { openMap[o.name] = o; });

  const filtered = cat ? _items.filter(i => i.cat === cat) : _items;
  const countEl = document.getElementById('opening-count');
  if (countEl) countEl.textContent = filtered.length ? `${filtered.length} items` : '';

  const safeId = (name) => name.replace(/[^a-zA-Z0-9]/g, '_');
  const tb = document.getElementById('opening-tb');

  if (!filtered.length) {
    tb.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:20px;color:var(--muted);">No items in this category</td></tr>';
    return;
  }

  tb.innerHTML = filtered.map(item => {
    const existing = openMap[item.name] || {};
    const sid = safeId(item.name);
    const isLocked = existing.qty !== undefined && existing.qty !== '';

    const lockedStyle = 'background:var(--s2);color:var(--muted);cursor:not-allowed;';
    const lockedAttr  = 'readonly onclick="toast(\'Opening stock lock ho chuka hai — change nahi ho sakta\',\'warn\')"';

    return `<tr>
      <td style="font-weight:600;color:var(--navy);">
        ${item.name} <span style="font-size:10px;color:var(--muted);">${item.unit||''}</span>
        ${isLocked ? '<span class="badge b-ok" style="font-size:9px;margin-left:4px;">🔒 Locked</span>' : ''}
      </td>
      <td><input class="inp" id="sku-${sid}" value="${existing.sku||''}" placeholder="SKU001"
        style="width:100px;${isLocked ? lockedStyle : ''}" ${isLocked ? lockedAttr : ''}></td>
      <td style="color:var(--muted);font-size:12px;">${item.unit||'—'}</td>
      <td><input class="inp" id="op-${sid}" type="number" min="0" value="${existing.qty||0}"
        style="width:110px;font-family:var(--mono);font-weight:600;${isLocked ? lockedStyle : ''}" ${isLocked ? lockedAttr : ''}></td>
      <td><input class="inp" id="rem-${sid}" value="${existing.remarks||''}" placeholder="Optional"
        style="width:150px;${isLocked ? lockedStyle : ''}" ${isLocked ? lockedAttr : ''}></td>
    </tr>`;
  }).join('');
}

async function saveOpeningStock() {
  if (!_items.length) { toast('Items not loaded', 'err'); return; }
  const safeId = (name) => name.replace(/[^a-zA-Z0-9]/g, '_');
  const items = _items.map(item => {
    const key = safeId(item.name);
    return {
      name: item.name,
      sku:  (document.getElementById('sku-'+key)||{}).value || '',
      qty:  Number((document.getElementById('op-'+key)||{}).value) || 0,
      unit: item.unit || '',
      remarks: (document.getElementById('rem-'+key)||{}).value || '',
    };
  }).filter(i => i.qty > 0 || i.sku);
  if (!items.length) { toast('No data entered', 'warn'); return; }
  try {
    await api('setOpeningStock', { items });
    toast(`Opening stock saved ✓ — ${items.length} items`, 'ok');
    _stocks = []; _items = [];
    loadDash();
  } catch(e) { toast(e.message, 'err'); }
}

// ============================================================
// PO SYSTEM
// ============================================================

// ── PO STATE ──
let _pos = [];
let _expandedPO = null;

// ── LOAD POs ──
async function loadIndents() {
  document.getElementById('indent-tb').innerHTML = `<tr class="lrow"><td colspan="7"><span class="loader"></span></td></tr>`;
  const statusF = document.getElementById('indent-status-f').value;
  try {
    const body = statusF ? { status: statusF } : {};
    _pos = await api('getPOs', body);
    renderPOs();
  } catch(e) { toast(e.message, 'err'); }
}

// ── RENDER PO LIST ──
function renderPOs() {
  const tb = document.getElementById('indent-tb');
  const em = document.getElementById('indent-empty');
  if (!_pos.length) { tb.innerHTML = ''; em.style.display = 'block'; return; }
  em.style.display = 'none';

  tb.innerHTML = _pos.map(po => {
    const stColor = po.status === 'Completed' ? 'b-ok'
                  : po.status === 'Cancelled'  ? 'b-ro'
                  : po.status === 'Partial'     ? 'b-dep'
                  : 'b-in';
    const isExpanded = _expandedPO === po.poId;
    return `
      <tr style="cursor:pointer;" onclick="togglePOExpand('${po.poId}')">
        <td style="font-family:var(--mono);font-size:11px;color:var(--accent);font-weight:700;">${po.poId}</td>
        <td style="font-size:12px;color:var(--muted);">${fmtD(po.date)}</td>
        <td style="font-weight:600;">${po.supplier || '—'}</td>
        <td style="font-size:12px;color:${po.expectedDate && po.expectedDate < today() && po.status==='Pending' ? 'var(--red)' : 'var(--muted)'};">${fmtD(po.expectedDate) || '—'}</td>
        <td><span class="badge ${stColor}">${po.status}</span></td>
        <td style="font-family:var(--mono);font-size:12px;">${po.totalItems} items</td>
        <td style="white-space:nowrap;">
          <button class="btn bg bsm" style="font-size:11px;padding:4px 8px;" title="Print PO" onclick="event.stopPropagation();printPOById('${po.poId}','${po.supplier||''}','${po.expectedDate||''}')">🖨</button>
          ${po.status !== 'Completed' && po.status !== 'Cancelled' ? `
            <button class="btn brd bsm" style="font-size:11px;padding:4px 8px;margin-left:4px;" onclick="event.stopPropagation();cancelPOConfirm('${po.poId}')">✕</button>
          ` : ''}
          <span style="font-size:11px;color:var(--muted);margin-left:6px;">${isExpanded ? '▲' : '▼'}</span>
        </td>
      </tr>
      ${isExpanded ? `
      <tr id="po-expand-${po.poId}">
        <td colspan="7" style="padding:0;background:#f8faff;border-bottom:2px solid var(--accent);">
          <div id="po-items-wrap-${po.poId}" style="padding:12px 20px;">
            <div style="color:var(--muted);font-size:12px;padding:8px 0;"><span class="loader"></span> Loading items...</div>
          </div>
        </td>
      </tr>` : ''}
    `;
  }).join('');

  if (_expandedPO) loadPOItems(_expandedPO);
}

async function togglePOExpand(poId) {
  _expandedPO = (_expandedPO === poId) ? null : poId;
  renderPOs();
}

async function loadPOItems(poId) {
  const wrap = document.getElementById('po-items-wrap-' + poId);
  if (!wrap) return;
  try {
    const po = _pos.find(p => p.poId === poId);
    const [items, pend] = await Promise.all([
      api('getPOItems', { poId }),
      api('getPendingInwards', { poId, status: 'Pending' }).catch(() => ({ data: [] })),
    ]);
    const pendSet = new Set((pend.data || []).map(p => String(p.itemName).toLowerCase()));
    if (!items.length) {
      wrap.innerHTML = `
        <div style="color:var(--muted);font-size:12px;padding:8px 0;">No items found</div>
        ${po && po.status !== 'Completed' && po.status !== 'Cancelled' ? `
          <div style="margin-top:12px;">
            <button class="btn bg bsm" onclick="openAddPOItemModal('${poId}')">+ Add Item</button>
          </div>
        ` : ''}
      `;
      return;
    }

    const pendingCount   = items.filter(i => i.status === 'Pending').length;
    const partialCount   = items.filter(i => i.status === 'Partial').length;
    const shortCount     = items.filter(i => i.status === 'Short Closed').length;
    const receivedCount  = items.filter(i => i.status === 'Received').length;
    const cancelledCount = items.filter(i => i.status === 'Cancelled').length;

    wrap.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
        <div style="display:flex;gap:12px;font-size:12px;">
          <span style="color:var(--orange);">⏳ Pending: <b>${pendingCount}</b></span>
          ${partialCount > 0 ? `<span style="color:var(--accent);">◐ Partial: <b>${partialCount}</b></span>` : ''}
          <span style="color:var(--green);">✓ Received: <b>${receivedCount}</b></span>
          ${shortCount > 0 ? `<span style="color:var(--red);">⛔ Short Closed: <b>${shortCount}</b></span>` : ''}
          ${cancelledCount > 0 ? `<span style="color:var(--muted);">✕ Cancelled: <b>${cancelledCount}</b></span>` : ''}
        </div>
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:13px;">
        <thead>
          <tr style="background:var(--s2);">
            <th style="text-align:left;padding:8px 12px;font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;border-bottom:1px solid var(--border);">Item</th>
            <th style="padding:8px 12px;font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;border-bottom:1px solid var(--border);text-align:center;">Ordered</th>
            <th style="padding:8px 12px;font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;border-bottom:1px solid var(--border);text-align:center;">Received</th>
                        <th style="padding:8px 12px;font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;border-bottom:1px solid var(--border);text-align:center;">Baaki</th>
            <th style="padding:8px 12px;font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;border-bottom:1px solid var(--border);text-align:center;">Status</th>
            <th style="padding:8px 12px;font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;border-bottom:1px solid var(--border);">Invoice / Date</th>
            <th style="padding:8px 12px;border-bottom:1px solid var(--border);"></th>
          </tr>
        </thead>
        <tbody>
          ${items.map(item => {
            const isOpen = item.status === 'Pending' || item.status === 'Partial';
            const bal = item.balance != null ? item.balance : Math.max(0, item.orderedQty - item.receivedQty);
            const nm  = item.itemName.replace(/'/g,"\\'");
            const sup = ((po && po.supplier) || '').replace(/'/g,"\\'");
            const stBadgeStr = item.status === 'Received'     ? '<span class="badge b-ok">✓ Received</span>'
                          : item.status === 'Partial'      ? '<span class="badge b-in">◐ Partial</span>'
                          : item.status === 'Short Closed' ? '<span class="badge b-ro">⛔ Short Closed</span>'
                          : item.status === 'Cancelled'    ? '<span class="badge b-ro">✕ Cancelled</span>'
                          : '<span class="badge b-dep">⏳ Pending</span>';
            const hist = (item.receipts || []).map(rc =>
              `<div>📥 ${fmtD(rc.date)} · <b style="font-family:var(--mono);">${rc.qty}</b>${rc.invoice ? ' · ' + rc.invoice : ''}${rc.by ? ' · ' + rc.by : ''}</div>`).join('');
            let action = '—';
            if (isOpen && pendSet.has(item.itemName.toLowerCase())) {
              action = '<span class="badge b-dep">⏳ Approval Pending</span>';
            } else if (isOpen) {
              action = `<button class="btn bgn bsm" style="font-size:11px;padding:4px 10px;" onclick="openReceivePOItemModal('${poId}','${nm}',${item.orderedQty},'${sup}',${bal},${item.receivedQty})">📥 Receive</button>`;
              if (item.status === 'Pending')
                action += `<button class="btn brd bsm" style="font-size:11px;padding:4px 8px;margin-left:4px;" title="Item cancel" onclick="cancelPOItemConfirm('${poId}','${nm}')">✕</button>`;
              if (item.status === 'Partial' && _currentRole === 'admin')
                action += `<button class="btn brd bsm" style="font-size:11px;padding:4px 8px;margin-left:4px;" title="Baaki maal band karo" onclick="shortClosePOItemConfirm('${poId}','${nm}',${bal})">⛔ Short Close</button>`;
            }
            const balCell = isOpen ? `<span style="color:var(--orange);">${bal}</span>`
                          : item.status === 'Short Closed' ? `<span style="color:var(--red);font-size:11px;">${item.shortQty || (item.orderedQty - item.receivedQty)} short</span>`
                          : '—';
            return `<tr style="border-bottom:1px solid var(--border);">
              <td style="padding:10px 12px;font-weight:600;color:var(--navy);">${item.itemName}
                <div style="font-size:11px;font-weight:400;color:var(--muted);">${item.unit}</div>
                ${hist ? `<div style="font-size:11px;font-weight:400;color:var(--muted);margin-top:4px;line-height:1.6;">${hist}</div>` : ''}
              </td>
              <td style="padding:10px 12px;text-align:center;font-family:var(--mono);font-weight:700;">${item.orderedQty}</td>
              <td style="padding:10px 12px;text-align:center;font-family:var(--mono);font-weight:700;color:var(--green);">${item.receivedQty > 0 ? item.receivedQty : '—'}</td>
              <td style="padding:10px 12px;text-align:center;font-family:var(--mono);font-weight:700;">${balCell}</td>
              <td style="padding:10px 12px;text-align:center;">${stBadgeStr}</td>
              <td style="padding:10px 12px;font-size:11px;color:var(--muted);">
                ${item.invoice ? `<div>${item.invoice}</div>` : ''}
                ${item.receivedDate ? `<div>${fmtD(item.receivedDate)}</div>` : '—'}
              </td>
              <td style="padding:10px 12px;white-space:nowrap;">${action}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
      ${po && po.status !== 'Completed' && po.status !== 'Cancelled' ? `
        <div style="margin-top:12px;padding-bottom:4px;">
          <button class="btn bg bsm" onclick="openAddPOItemModal('${poId}')">+ Add Item</button>
        </div>
      ` : ''}
    `;
  } catch(e) {
    if (wrap) wrap.innerHTML = `<div style="color:var(--red);font-size:12px;padding:8px 0;">Error: ${e.message}</div>`;
  }
}

// ── RECEIVE PO ITEM MODAL ──
let _currentPOReceive = null;

function openReceivePOItemModal(poId, itemName, orderedQty, supplier, balance, receivedQty) {
  _reqIds.recv = newReqId();
  const bal = (balance != null) ? Number(balance) : Number(orderedQty);
  _currentPOReceive = { poId, itemName, orderedQty, supplier, balance: bal };
  document.getElementById('recv-info').innerHTML = `
    <div style="font-weight:600;font-size:14px;margin-bottom:4px;">${itemName}</div>
    <div style="color:var(--muted);font-size:12px;">PO: <b style="color:var(--accent);">${poId}</b> &nbsp;|&nbsp; Ordered: <b style="font-family:var(--mono);color:var(--navy);">${orderedQty}</b>
      &nbsp;|&nbsp; Received: <b style="font-family:var(--mono);color:var(--green);">${Number(receivedQty) || 0}</b>
      &nbsp;|&nbsp; Baaki: <b style="font-family:var(--mono);color:var(--orange);">${bal}</b></div>`;
  const rq = document.getElementById('recv-qty');
  rq.value = bal;
  rq.removeAttribute('max');                       // order se zyada bhi receive ho sakta hai
  rq.oninput = updRecvExcess;
  let ex = document.getElementById('recv-excess');
  if (!ex) {                                       // index.html chhede bina warning box
    ex = document.createElement('div');
    ex.id = 'recv-excess';
    ex.style.cssText = 'display:none;margin-top:8px;padding:7px 10px;border-radius:6px;background:#fff7ed;border:1px solid #fed7aa;color:#b45309;font-size:12px;font-weight:600;';
    document.getElementById('recv-info').after(ex);
  }
  updRecvExcess();
  document.getElementById('recv-m-date').value   = today();
  document.getElementById('recv-invoice').value  = '';
  document.getElementById('recv-supplier').value = supplier || '';
  document.getElementById('recv-by').value       = 'Ajay';
  resetRecvPhotos();
  updRecvBillHint(itemName);
  document.getElementById('receive-modal').classList.add('open');
}

function updRecvExcess() {
  const ex = document.getElementById('recv-excess');
  if (!ex || !_currentPOReceive) return;
  const q = Number(document.getElementById('recv-qty').value) || 0;
  const extra = q - _currentPOReceive.balance;
  if (extra > 0) {
    ex.textContent = `⚠ Order se ${extra} zyada aa raha hai — Accountant ko "Excess +${extra}" dikhega`;
    ex.style.display = 'block';
  } else ex.style.display = 'none';
}

async function confirmReceive() {
  if (!_currentPOReceive) return;
  const qty      = Number(document.getElementById('recv-qty').value);
  const date     = document.getElementById('recv-m-date').value;
  const invoice  = document.getElementById('recv-invoice').value;
  const supplier = document.getElementById('recv-supplier').value;
  const by       = document.getElementById('recv-by').value || 'Ajay';
  if (!qty || qty <= 0) { toast('Valid qty daalo', 'err'); return; }
  // zyada qty allowed — sirf warning (updRecvExcess), block nahi
  if (needsApprovalUI(_currentPOReceive.cat, 'Raw Material') && !_recvPhotos.length &&
      !confirm('📄 Bill ki photo upload nahi ki — Accountant ko verify karne me dikkat hogi.\n\nFir bhi bina photo ke bhejein?')) return;
  const btn = document.getElementById('recv-btn');
  btn.disabled = true; btn.textContent = 'Processing...';
  try {
    const photoIds = [];
    for (let i = 0; i < _recvPhotos.length; i++) {
      btn.textContent = `Photo ${i + 1}/${_recvPhotos.length} upload...`;
      const data = await compressImage(_recvPhotos[i].file, 1200, 0.75);
      const up = await api('uploadInwardPhoto', { data, mime: 'image/jpeg' });
      photoIds.push(up.id);
    }
    btn.textContent = 'Processing...';
    const res = await api('receivePOItem', {
      reqId: _reqIds.recv,
      poId:     _currentPOReceive.poId,
      itemName: _currentPOReceive.itemName,
      qty, date, invoice, supplier, by,
      photos:   photoIds.join(','),
    });
    if (res && res.pending) toast(`⏳ ${_currentPOReceive.itemName} — Accountant approval ke liye bhej diya`, 'warn');
    else toast(`✓ ${_currentPOReceive.itemName} received — stock updated`, 'ok');
    closeM('receive-modal');
    _currentPOReceive = null;
    _stocks = [];
    loadIndents();
    loadDash();
  } catch(e) { toast(e.message, 'err'); }
  finally { btn.disabled = false; btn.textContent = 'Receive & Add to Stock'; }
}

async function cancelPOConfirm(poId) {
  if (!confirm(`PO "${poId}" cancel karna chahte ho? Saari pending items cancel ho jaayengi.`)) return;
  try {
    await api('cancelPO', { poId });
    toast('PO cancelled ✓', 'warn');
    _stocks = [];
    loadIndents();
    loadDash();
  } catch(e) { toast(e.message, 'err'); }
}

async function cancelPOItemConfirm(poId, itemName) {
  if (!confirm(`"${itemName}" is PO se cancel karna chahte ho?`)) return;
  try {
    await api('cancelPOItem', { poId, itemName });
    toast(`${itemName} cancelled ✓`, 'warn');
    _stocks = [];
    loadPOItems(poId);
    loadIndents();
  } catch(e) { toast(e.message, 'err'); }
}

async function printPOById(poId, supplier, expDate) {
  try {
    const items = await api('getPOItems', { poId });
    const poItems = items.map(i => ({ itemName: i.itemName, qty: i.orderedQty, unit: i.unit }));
    printPO(poItems, supplier, expDate, poId);
  } catch(e) { toast(e.message, 'err'); }
}

// ── CREATE PO FROM REORDER ──
async function saveCreatePO() {
  if (!_stocks.length) return;
  const reorderItems = _stocks.filter(s => s.status === 'Critical' || s.status === 'Reorder');
  const supplier = document.getElementById('po-supplier').value;
  const expDate  = document.getElementById('po-exp-date').value;

  const toCreate = [];
  reorderItems.forEach(s => {
    const key = s.name.replace(/\s/g,'_');
    const chk = document.getElementById('po-chk-'+key);
    const qty = Number((document.getElementById('po-qty-'+key)||{}).value) || 0;
    if (chk && chk.checked && qty > 0) {
      toCreate.push({ itemName: s.name, qty });
    }
  });

  const manualRows = document.getElementById('po-manual-rows');
  if (manualRows) {
    const n = manualRows.children.length;
    for (let i = 0; i < n; i++) {
      const itemEl = document.getElementById('po-manual-item-'+i);
      const qtyEl  = document.getElementById('po-manual-qty-'+i);
      if (!itemEl || !qtyEl) continue;
      const itemName = itemEl.value;
      const qty = Number(qtyEl.value) || 0;
      if (itemName && qty > 0) toCreate.push({ itemName, qty });
    }
  }

  if (!toCreate.length) { toast('Koi item select nahi hai', 'err'); return; }

  // Save nahi — pehle preview dikhao
  _pendingPOData = { supplier, expDate, items: toCreate };
  previewPOBeforeSave(toCreate, supplier, expDate);
}

function openIndentModal() {
  toast('Ab seedha Reorder page se PO create karo', 'warn');
}

// ── CREATE PO MODAL — openCreatePO (SELECT ALL TOGGLE ADDED) ──
async function openCreatePO() {
  const btn = document.getElementById('po-btn');
  const list = document.getElementById('po-items-list');
  list.innerHTML = `<div class="empty" style="padding:20px;"><div class="ei">⏳</div><div class="et">Loading reorder items...</div></div>`;
  document.getElementById('po-supplier').value = '';
  document.getElementById('po-exp-date').value = '';
  document.getElementById('create-po-modal').classList.add('open');

  try {
// AFTER
    if (!_stocks.length) _stocks = await api('getStockSummary');
    if (!_nonMovingSet) { try { await computeNonMoving(); } catch(e) {} }
    const nm = _nonMovingSet || new Set();
    const movingReorder = _stocks.filter(s => (s.status === 'Critical' || s.status === 'Reorder') && !nm.has(s.name));
    const nonMovingReorder = _stocks.filter(s => (s.status === 'Critical' || s.status === 'Reorder') && nm.has(s.name));
    const reorderItems = [...movingReorder, ...nonMovingReorder];

    if (!reorderItems.length) {
      list.innerHTML = `<div class="empty" style="padding:20px;"><div class="ei">✅</div><div class="et">Koi reorder item nahi hai!</div></div>`;
      if (btn) btn.disabled = true;
      return;
    }
    if (btn) btn.disabled = false;

    list.innerHTML = `
      <div style="overflow-x:auto;">
        <table style="width:100%;border-collapse:collapse;">
          <thead><tr>
            <th style="text-align:left;padding:8px 12px;font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;border-bottom:1.5px solid var(--border);background:var(--s2);">Item</th>
            <th style="padding:8px 12px;font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;border-bottom:1.5px solid var(--border);background:var(--s2);text-align:center;">Status</th>
            <th style="padding:8px 12px;font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;border-bottom:1.5px solid var(--border);background:var(--s2);text-align:center;">Current</th>
            <th style="padding:8px 12px;font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;border-bottom:1.5px solid var(--border);background:var(--s2);text-align:center;">MOQ</th>
            <th style="padding:8px 12px;font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;border-bottom:1.5px solid var(--border);background:var(--s2);text-align:center;">Order Qty</th>
            <th style="padding:8px 12px;font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;border-bottom:1.5px solid var(--border);background:var(--s2);text-align:center;">
              <div style="display:flex;flex-direction:column;align-items:center;gap:5px;">
                <span>Include</span>
                <button onclick="toggleAllPOCheckboxes()" id="po-toggle-all-btn"
                  style="font-size:10px;font-weight:700;padding:3px 10px;border-radius:12px;border:1.5px solid var(--accent);color:var(--accent);background:transparent;cursor:pointer;white-space:nowrap;line-height:1.5;transition:all .15s;">
                  ☐ Uncheck All
                </button>
              </div>
            </th>
          </tr></thead>
          <tbody>
            ${reorderItems.map(s => {
              const suggestedQty = s.stockToOrder > 0 ? s.stockToOrder : (s.moq || 0);
              const isCr = s.status === 'Critical';
              return `<tr>
                <td style="padding:10px 12px;border-bottom:1px solid var(--border);">
<div style="font-weight:600;color:var(--navy);font-size:13px;">${s.name} ${nm.has(s.name) ? '<span class="badge b-ro" style="font-size:9px;">💤 Non-Moving</span>' : ''}</div>
                  <div style="font-size:11px;color:var(--muted);margin-top:2px;">ROP: ${s.reorderPoint} | Max: ${s.maxL || 0} ${s.unit}</div>
                </td>
                <td style="padding:10px 12px;border-bottom:1px solid var(--border);text-align:center;">${stBadge(s.status)}</td>
                <td style="padding:10px 12px;border-bottom:1px solid var(--border);text-align:center;font-family:var(--mono);font-weight:700;color:${isCr?'var(--red)':'var(--orange)'};">${s.currentStock} ${s.unit}</td>
                <td style="padding:10px 12px;border-bottom:1px solid var(--border);text-align:center;font-family:var(--mono);color:var(--muted);">${s.moq || '—'}</td>
                <td style="padding:10px 12px;border-bottom:1px solid var(--border);text-align:center;">
                  <input type="number" min="1" value="${suggestedQty}" id="po-qty-${s.name.replace(/\s/g,'_')}"
                    style="width:80px;text-align:center;font-family:var(--mono);font-weight:600;font-size:13px;background:var(--s2);border:1.5px solid var(--border);border-radius:6px;padding:5px 8px;outline:none;">
                </td>
                <td style="padding:10px 12px;border-bottom:1px solid var(--border);text-align:center;">
                  <input type="checkbox" id="po-chk-${s.name.replace(/\s/g,'_')}" checked
                    style="width:16px;height:16px;cursor:pointer;accent-color:var(--accent);">
                </td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;
  } catch(e) { toast(e.message, 'err'); closeM('create-po-modal'); }
}

// ── SELECT ALL / UNCHECK ALL TOGGLE ──
function toggleAllPOCheckboxes() {
  const checkboxes = [...document.querySelectorAll('[id^="po-chk-"]')];
  if (!checkboxes.length) return;
  const allChecked = checkboxes.every(cb => cb.checked);
  checkboxes.forEach(cb => { cb.checked = !allChecked; });
  const btn = document.getElementById('po-toggle-all-btn');
  if (btn) btn.textContent = allChecked ? '☑ Select All' : '☐ Uncheck All';
}

// ── MANUAL PO ITEM ──
let _sbInOpen  = false;
let _sbOutOpen = false;
let _sbInData  = [];
let _manualPOItems = [];

function addManualPOItem() {
  const list = document.getElementById('po-items-list');
  const manualDiv = document.getElementById('po-manual-section');
  
  if (!manualDiv) {
    const div = document.createElement('div');
    div.id = 'po-manual-section';
    div.style.cssText = 'margin-top:14px;border-top:1px solid var(--border);padding-top:12px;';
    div.innerHTML = `
      <div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;margin-bottom:10px;">Manual Items</div>
      <div id="po-manual-rows"></div>
      <button class="btn bg bsm" style="margin-top:8px;" onclick="addManualPORow()">+ Add Another</button>
    `;
    list.appendChild(div);
    addManualPORow();
  } else {
    addManualPORow();
  }
}

function addManualPORow() {
  const container = document.getElementById('po-manual-rows');
  if (!container) return;
  const idx = container.children.length;
  const catOpts = _config.catOrder.map(c => `<option value="${c}">${c}</option>`).join('');
  const row = document.createElement('div');
  row.style.cssText = 'display:grid;grid-template-columns:1fr 1fr 80px 36px;gap:8px;margin-bottom:8px;align-items:center;';
  row.innerHTML = `
    <select class="inp" id="po-manual-cat-${idx}" style="font-size:12px;" onchange="filterManualPOItems(${idx})">
      <option value="">-- Category --</option>
      ${catOpts}
    </select>
    <select class="inp" id="po-manual-item-${idx}" style="font-size:12px;">
      <option value="">-- Select Category first --</option>
    </select>
    <input type="number" class="inp" id="po-manual-qty-${idx}" placeholder="Qty" min="1" style="font-size:12px;text-align:center;">
    <button class="btn brd bsm" onclick="this.parentElement.remove()" style="padding:5px 8px;">✕</button>
  `;
  container.appendChild(row);
}

function filterManualPOItems(idx) {
  const cat = document.getElementById('po-manual-cat-'+idx).value;
  const sel = document.getElementById('po-manual-item-'+idx);
  sel.innerHTML = '<option value="">-- Select Item --</option>';
  if (!cat) return;
  const src = _stocks.length ? _stocks : _items;
  src.filter(s => s.cat === cat).forEach(s => {
    const o = document.createElement('option');
    o.value = s.name; o.textContent = s.name;
    sel.appendChild(o);
  });
}

// ── ADC CALCULATE ──
function initADC() {
  const today = new Date();
  const weekAgo = new Date(today);
  weekAgo.setDate(today.getDate() - 6);
  const fmt = d => d.toISOString().split('T')[0];
  const fromEl = document.getElementById('adc-from');
  const toEl   = document.getElementById('adc-to');
  if (fromEl && !fromEl.value) fromEl.value = fmt(weekAgo);
  if (toEl   && !toEl.value)   toEl.value   = fmt(today);

  const catEl = document.getElementById('adc-cat');
  if (catEl && catEl.options.length <= 1 && _config.categories) {
    _config.categories.forEach(c => {
      const o = document.createElement('option');
      o.value = c; o.textContent = c;
      catEl.appendChild(o);
    });
  }
}

function downloadADCPdf() {
  const from = document.getElementById('adc-from').value;
  const to   = document.getElementById('adc-to').value;
  const cat  = document.getElementById('adc-cat').value;
  const rows = document.getElementById('adc-tb').innerHTML;

  const win = window.open('', '_blank');
  win.document.write(`<!DOCTYPE html><html><head>
    <title>ADC Report — ${from} to ${to}</title>
    <style>
      body { font-family: 'Segoe UI', sans-serif; padding: 24px; color: #1a1a2e; }
      h2 { font-size: 18px; margin-bottom: 4px; }
      p  { font-size: 12px; color: #666; margin-bottom: 16px; }
      table { width: 100%; border-collapse: collapse; font-size: 12px; }
      thead th { background: #0d1f3c; color: #fff; padding: 8px 12px; text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: .5px; }
      thead th:last-child { background: #b45309; }
      tbody td { padding: 8px 12px; border-bottom: 1px solid #e5e7eb; }
      tbody tr:nth-child(even) { background: #f9fafb; }
      .footer { margin-top: 20px; font-size: 10px; color: #999; text-align: right; }
    </style>
  </head><body>
    <h2>ADC Report — Average Daily Consumption</h2>
    <p>Period: <b>${from}</b> to <b>${to}</b>${cat ? ' &nbsp;|&nbsp; Category: <b>'+cat+'</b>' : ''} &nbsp;|&nbsp; Generated: <b>${new Date().toLocaleDateString('en-IN')}</b></p>
    <table>
      <thead><tr>
        <th>Item</th><th>Category</th><th>Unit</th>
        <th>Total Inward</th><th>Total Outward</th><th>Days</th><th>ADC (/day)</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="footer">Litpax Technology Pvt. Ltd. — IMS Report</div>
  </body></html>`);
  win.document.close();
  setTimeout(() => { win.print(); }, 400);
}

async function loadADC() {
  const fromVal = document.getElementById('adc-from').value;
  const toVal   = document.getElementById('adc-to').value;
  const catVal  = document.getElementById('adc-cat').value;
  if (!fromVal || !toVal) { toast('Date range select karo', 'err'); return; }

  const tb = document.getElementById('adc-tb');
  const em = document.getElementById('adc-empty');
  tb.innerHTML = `<tr class="lrow"><td colspan="7"><span class="loader"></span></td></tr>`;
  em.style.display = 'none';

  try {
    const [inRows, outRows] = await Promise.all([
      api('getInward', {}),
      api('getOutward', {}),
    ]);

    const from = new Date(fromVal); from.setHours(0,0,0,0);
    const to   = new Date(toVal);   to.setHours(23,59,59,999);
    const days = Math.max(1, Math.round((to - from) / (1000*60*60*24)) + 1);

    const inFiltered  = inRows.filter(r => { const d = new Date(r.date); return d >= from && d <= to; });
    const outFiltered = outRows.filter(r => { const d = new Date(r.date); return d >= from && d <= to; });

    const map = {};
    const addItem = (name, unit, cat) => {
      if (!map[name]) map[name] = { name, unit, cat: cat||'', inQty: 0, outQty: 0 };
    };
    inFiltered.forEach(r => { addItem(r.itemName, r.unit, r.cat); map[r.itemName].inQty += r.qty||0; });
    outFiltered.forEach(r => { addItem(r.itemName, r.unit, r.cat); map[r.itemName].outQty += r.qty||0; });

    if (_stocks.length) {
      _stocks.forEach(s => { if (map[s.name]) map[s.name].cat = s.cat||map[s.name].cat; });
    } else {
      const st = await api('getStockSummary');
      st.forEach(s => { if (map[s.name]) map[s.name].cat = s.cat||map[s.name].cat; });
    }

    let rows = Object.values(map).sort((a,b) => b.outQty - a.outQty);
    if (catVal) rows = rows.filter(r => r.cat === catVal);

    if (!rows.length) { tb.innerHTML = ''; em.style.display = 'block'; return; }

    const pdfBtn = document.getElementById('adc-pdf-btn');
    if (pdfBtn) pdfBtn.style.display = '';

    tb.innerHTML = rows.map(r => {
      const adc = r.outQty > 0 ? (r.outQty / days).toFixed(2) : '0.00';
      const adcColor = Number(adc) > 0 ? 'var(--orange)' : 'var(--muted)';
      return `<tr>
        <td style="font-weight:600;color:var(--navy);">${r.name}</td>
        <td>${catBadge(r.cat)}</td>
        <td style="color:var(--muted);font-size:12px;">${r.unit||'—'}</td>
        <td style="font-family:var(--mono);color:var(--green);font-weight:600;">${r.inQty}</td>
        <td style="font-family:var(--mono);color:var(--red);font-weight:600;">${r.outQty}</td>
        <td style="font-family:var(--mono);color:var(--muted);">${days}</td>
        <td style="background:#fffbeb;">
          <span style="font-family:var(--mono);font-weight:800;font-size:15px;color:${adcColor};">${adc}</span>
          <span style="font-size:10px;color:var(--muted);margin-left:3px;">/day</span>
        </td>
      </tr>`;
    }).join('');
  } catch(e) { toast(e.message, 'err'); }
}

let _sbOutData = [];

async function loadSbActivity() {
  if (_currentRole !== 'admin') return;
  try {
    const [inRows, outRows] = await Promise.all([
      api('getInward', { date: today() }),
      api('getOutward', { date: today() }),
    ]);
    const inMap = {};
    inRows.forEach(r => {
      if (!inMap[r.itemName]) inMap[r.itemName] = { qty: 0, unit: r.unit };
      inMap[r.itemName].qty += r.qty;
    });
    _sbInData = Object.entries(inMap).sort((a,b) => a[0].localeCompare(b[0]));

    const outMap = {};
    outRows.filter(r => !(r.remarks||'').startsWith('Dispatch:')).forEach(r => {
      if (!outMap[r.itemName]) outMap[r.itemName] = { qty: 0, unit: r.unit };
      outMap[r.itemName].qty += r.qty;
    });
    _sbOutData = Object.entries(outMap).sort((a,b) => a[0].localeCompare(b[0]));

    const inC = document.getElementById('sb-in-count');
    if (inC) inC.textContent = _sbInData.length ? _sbInData.length + ' items' : '';
    const outC = document.getElementById('sb-out-count');
    if (outC) outC.textContent = _sbOutData.length ? _sbOutData.length + ' items' : '';

    if (_sbInOpen)  renderSbIn();
    if (_sbOutOpen) renderSbOut();
  } catch(e) {}
}

function toggleSbPanel(listId, arrowId) {
  const list  = document.getElementById(listId);
  const arrow = document.getElementById(arrowId);
  if (!list) return;
  const isOpen = list.style.display !== 'none';
  list.style.display  = isOpen ? 'none' : 'block';
  if (arrow) arrow.textContent = isOpen ? '▼' : '▲';
  if (listId === 'sb-in-list')  { _sbInOpen  = !isOpen; if (!isOpen) renderSbIn(); }
  if (listId === 'sb-out-list') { _sbOutOpen = !isOpen; if (!isOpen) renderSbOut(); }
}

function renderSbIn() {
  const list = document.getElementById('sb-in-list');
  if (!list) return;
  if (!_sbInData.length) {
    list.innerHTML = `<div style="padding:8px 4px;text-align:center;font-size:11px;color:rgba(255,255,255,.3);">No inward today</div>`;
    return;
  }
  list.innerHTML = _sbInData.map(([name, v]) => `
    <div style="padding:6px 4px;border-bottom:1px solid rgba(255,255,255,.06);display:flex;justify-content:space-between;align-items:center;gap:4px;">
      <div style="font-size:11px;color:rgba(255,255,255,.7);flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${name}</div>
      <span style="font-size:10px;font-weight:700;color:rgba(34,197,94,.9);flex-shrink:0;">+${v.qty} <span style="font-weight:400;opacity:.6;">${v.unit||''}</span></span>
    </div>`).join('');
}

function renderSbOut() {
  const list = document.getElementById('sb-out-list');
  if (!list) return;
  if (!_sbOutData.length) {
    list.innerHTML = `<div style="padding:8px 4px;text-align:center;font-size:11px;color:rgba(255,255,255,.3);">No outward today</div>`;
    return;
  }
  list.innerHTML = _sbOutData.map(([name, v]) => `
    <div style="padding:6px 4px;border-bottom:1px solid rgba(255,255,255,.06);display:flex;justify-content:space-between;align-items:center;gap:4px;">
      <div style="font-size:11px;color:rgba(255,255,255,.7);flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${name}</div>
      <span style="font-size:10px;font-weight:700;color:rgba(234,88,12,.9);flex-shrink:0;">-${v.qty} <span style="font-weight:400;opacity:.6;">${v.unit||''}</span></span>
    </div>`).join('');
}

let _pendingPOData = null;

function previewPOBeforeSave(items, supplier, expDate) {
  const catOrder = _config.catOrder || [];
  const sorted = [...items].sort((a, b) => {
    const sa = _stocks.find(s => s.name === a.itemName);
    const sb = _stocks.find(s => s.name === b.itemName);
    const ca = sa ? sa.cat : 'Other';
    const cb = sb ? sb.cat : 'Other';
    const ia = catOrder.indexOf(ca);
    const ib = catOrder.indexOf(cb);
    if (ia !== ib) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    return a.itemName.localeCompare(b.itemName);
  });

  const grouped = {};
  sorted.forEach(item => {
    const s = _stocks.find(x => x.name === item.itemName);
    const cat = s ? s.cat : 'Other';
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push({ ...item, unit: s ? s.unit : 'Pcs' });
  });

  const catIcons = {
    'Cells':'🔋','BMS':'⚡','Charger':'🔌','Nickel/Busbar':'🪙',
    'Box':'📦','Wire':'🔩','Consumables':'🧰','Tools':'🔧','Packaging':'📦'
  };

  const dateStr = new Date().toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' });

  let itemsHTML = '';
  catOrder.forEach(cat => {
    if (!grouped[cat]) return;
    itemsHTML += `
      <tr class="cat-row"><td colspan="4">${catIcons[cat]||'📦'} ${cat}</td></tr>
      ${grouped[cat].map((item, i) => `
        <tr>
          <td class="sl">${i+1}</td>
          <td class="iname">${item.itemName}</td>
          <td class="center">${item.unit}</td>
          <td class="center qty">${item.qty}</td>
        </tr>
      `).join('')}
    `;
  });

  const apiUrl  = API;
  const itemsJson    = JSON.stringify(items);
  const supplierJson = JSON.stringify(supplier);
  const expDateJson  = JSON.stringify(expDate);
  const poReqIdJson  = JSON.stringify(newReqId());

  const win = window.open('', '_blank');
  win.document.write(`<!DOCTYPE html>
<html>
<head>
  <title>PO Preview — Approval Pending</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #1a1a2e; padding: 32px; font-size: 13px; }
    .topbar { background: #0d1f3c; color: #fff; padding: 12px 24px; margin: -32px -32px 24px; display: flex; justify-content: space-between; align-items: center; }
    .topbar-title { font-weight: 700; font-size: 14px; }
    .topbar-note  { font-size: 11px; opacity: .7; }
    .btn-row { display: flex; gap: 10px; }
    .btn-confirm { background: #1D9E75; color: #fff; border: none; padding: 10px 24px; border-radius: 6px; font-weight: 700; cursor: pointer; font-size: 13px; }
    .btn-cancel  { background: #dc2626; color: #fff; border: none; padding: 10px 24px; border-radius: 6px; font-weight: 700; cursor: pointer; font-size: 13px; }
    .btn-print   { background: transparent; color: #fff; border: 1.5px solid rgba(255,255,255,.4); padding: 10px 20px; border-radius: 6px; font-weight: 600; cursor: pointer; font-size: 12px; }
    .warning-banner { background: #fff7ed; border: 1.5px solid #fed7aa; border-radius: 8px; padding: 12px 18px; margin-bottom: 20px; font-size: 13px; color: #92400e; font-weight: 600; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px; padding-bottom: 16px; border-bottom: 2px solid #0d1f3c; }
    .company-name { font-size: 22px; font-weight: 800; color: #0d1f3c; }
    .company-sub  { font-size: 11px; color: #6b7280; margin-top: 3px; }
    .po-title h2  { font-size: 20px; font-weight: 800; color: #0d1f3c; text-align: right; }
    .draft-badge  { font-size: 12px; color: #dc2626; font-weight: 700; text-align: right; margin-top: 4px; border: 1.5px solid #dc2626; padding: 2px 10px; border-radius: 20px; display: inline-block; }
    .meta-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 14px; margin-bottom: 22px; }
    .meta-box { background: #f8faff; border: 1px solid #e5e7eb; border-radius: 8px; padding: 10px 14px; }
    .meta-label { font-size: 9px; font-weight: 700; color: #6b7280; text-transform: uppercase; letter-spacing: .7px; margin-bottom: 4px; }
    .meta-value { font-size: 13px; font-weight: 600; color: #0d1f3c; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
    thead th { background: #0d1f3c; color: #fff; padding: 10px 14px; text-align: left; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .6px; }
    thead th.center { text-align: center; }
    .cat-row td { background: #f0f4ff; color: #2558e8; font-weight: 700; font-size: 12px; padding: 8px 14px; border-bottom: 1px solid #e5e7eb; }
    tbody tr td { padding: 9px 14px; border-bottom: 1px solid #f0f2f5; }
    .sl { color: #9ca3af; font-size: 11px; width: 36px; }
    .iname { font-weight: 500; }
    .center { text-align: center; }
    .qty { font-weight: 700; color: #0d1f3c; font-size: 14px; }
    .total-row { font-size: 13px; color: #6b7280; text-align: right; margin-top: -16px; margin-bottom: 20px; }
    @media print { .topbar { display: none; } .warning-banner { display: none; } body { padding: 16px; } }
  </style>
</head>
<body>
  <div class="topbar">
    <div>
      <div class="topbar-title">⚠ DRAFT — Owner Approval Pending</div>
      <div class="topbar-note">Approve karo tab PO save hoga</div>
    </div>
    <div class="btn-row">
      <button class="btn-print" onclick="window.print()">🖨 Print Draft</button>
      <button class="btn-cancel" onclick="window.close()">✕ Cancel</button>
      <button class="btn-confirm" onclick="confirmAndSavePO()">✓ Approve & Save PO</button>
    </div>
  </div>

  <div class="warning-banner">
    ⚠ Yeh sirf PREVIEW hai — PO abhi save nahi hua. "Approve & Save PO" click karne par PO confirm hoga.
  </div>

  <div class="header">
    <div>
      <div class="company-name">Litpax Technology Pvt. Ltd.</div>
      <div class="company-sub">Lithium Battery Manufacturer</div>
    </div>
    <div class="po-title">
      <h2>PURCHASE ORDER</h2>
      <div class="draft-badge">🕐 DRAFT — Approval Pending</div>
    </div>
  </div>

  <div class="meta-grid">
    <div class="meta-box"><div class="meta-label">PO Date</div><div class="meta-value">${dateStr}</div></div>
    <div class="meta-box"><div class="meta-label">Supplier</div><div class="meta-value">${supplier || '—'}</div></div>
    <div class="meta-box"><div class="meta-label">Expected Delivery</div><div class="meta-value">${expDate ? new Date(expDate+'T00:00:00').toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}) : '—'}</div></div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width:36px;">#</th>
        <th>Item Name</th>
        <th class="center" style="width:80px;">Unit</th>
        <th class="center" style="width:80px;">Qty</th>
      </tr>
    </thead>
    <tbody>${itemsHTML}</tbody>
  </table>
  <div class="total-row">Total Items: <b style="color:#0d1f3c;">${items.length}</b></div>

  <script>
    async function confirmAndSavePO() {
      const btn = document.querySelector('.btn-confirm');
      btn.disabled = true;
      btn.textContent = '⏳ Saving...';
      try {
        const resp = await fetch('${apiUrl}', {
          method: 'POST',
          redirect: 'follow',
          headers: { 'Content-Type': 'text/plain' },
          body: JSON.stringify({
            action: 'createPO',
            reqId: ${poReqIdJson},
            supplier: ${supplierJson},
            expectedDate: ${expDateJson},
            items: ${itemsJson},
            remarks: 'Auto PO from Reorder',
          }),
        });
        const text = await resp.text();
        const data = JSON.parse(text);
        if (data.error) throw new Error(data.error);
        document.querySelector('.warning-banner').style.background = '#f0fdf4';
        document.querySelector('.warning-banner').style.borderColor = '#86efac';
        document.querySelector('.warning-banner').style.color = '#166534';
        document.querySelector('.warning-banner').innerHTML = '✅ PO Saved! PO ID: <b>' + data.poId + '</b> (' + data.itemCount + ' items)';
        document.querySelector('.draft-badge').textContent = '✓ CONFIRMED — ' + data.poId;
        document.querySelector('.draft-badge').style.color = '#166534';
        document.querySelector('.draft-badge').style.borderColor = '#166534';
        btn.textContent = '✓ Saved!';
        setTimeout(() => window.print(), 600);
      } catch(e) {
        btn.disabled = false;
        btn.textContent = '✓ Approve & Save PO';
        alert('Error: ' + e.message);
      }
    }
  <\/script>
</body>
</html>`);
  win.document.close();
}

// ── PO PRINT ──
function printPO(items, supplier, expDate, poId) {
  const catOrder = _config.catOrder || [];
  const sorted = [...items].sort((a, b) => {
    const sa = _stocks.find(s => s.name === a.itemName);
    const sb = _stocks.find(s => s.name === b.itemName);
    const ca = sa ? sa.cat : 'Other';
    const cb = sb ? sb.cat : 'Other';
    const ia = catOrder.indexOf(ca);
    const ib = catOrder.indexOf(cb);
    if (ia !== ib) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    return a.itemName.localeCompare(b.itemName);
  });

  const grouped = {};
  sorted.forEach(item => {
    const s = _stocks.find(x => x.name === item.itemName);
    const cat = s ? s.cat : 'Other';
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push({ ...item, unit: s ? s.unit : 'Pcs' });
  });

  const catIcons = {
    'Cells':'🔋','BMS':'⚡','Charger':'🔌','Nickel/Busbar':'🪙',
    'Box':'📦','Wire':'🔩','Consumables':'🧰','Tools':'🔧','Packaging':'📦'
  };

  const poNumber = poId || ('PO-' + new Date().toISOString().slice(0,10).replace(/-/g,'') + '-' + Math.floor(Math.random()*900+100));
  const dateStr  = new Date().toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' });

  let itemsHTML = '';
  catOrder.forEach(cat => {
    if (!grouped[cat]) return;
    const rows = grouped[cat];
    itemsHTML += `
      <tr class="cat-row">
        <td colspan="4">${catIcons[cat]||'📦'} ${cat}</td>
      </tr>
      ${rows.map((item, i) => `
        <tr>
          <td class="sl">${i+1}</td>
          <td class="iname">${item.itemName}</td>
          <td class="center">${item.unit}</td>
          <td class="center qty">${item.qty}</td>
        </tr>
      `).join('')}
    `;
  });

  const win = window.open('', '_blank');
  win.document.write(`<!DOCTYPE html>
<html>
<head>
  <title>Purchase Order — ${poNumber}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #1a1a2e; padding: 32px; font-size: 13px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px; padding-bottom: 16px; border-bottom: 2px solid #0d1f3c; }
    .company-name { font-size: 22px; font-weight: 800; color: #0d1f3c; }
    .company-sub { font-size: 11px; color: #6b7280; margin-top: 3px; }
    .po-title { text-align: right; }
    .po-title h2 { font-size: 20px; font-weight: 800; color: #0d1f3c; }
    .po-number { font-size: 13px; color: #2558e8; font-weight: 600; margin-top: 4px; }
    .meta-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 14px; margin-bottom: 22px; }
    .meta-box { background: #f8faff; border: 1px solid #e5e7eb; border-radius: 8px; padding: 10px 14px; }
    .meta-label { font-size: 9px; font-weight: 700; color: #6b7280; text-transform: uppercase; letter-spacing: .7px; margin-bottom: 4px; }
    .meta-value { font-size: 13px; font-weight: 600; color: #0d1f3c; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
    thead th { background: #0d1f3c; color: #fff; padding: 10px 14px; text-align: left; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .6px; }
    thead th.center { text-align: center; }
    .cat-row td { background: #f0f4ff; color: #2558e8; font-weight: 700; font-size: 12px; padding: 8px 14px; border-bottom: 1px solid #e5e7eb; }
    tbody tr td { padding: 9px 14px; border-bottom: 1px solid #f0f2f5; }
    tbody tr:hover td { background: #fafbff; }
    .sl { color: #9ca3af; font-size: 11px; width: 36px; }
    .iname { font-weight: 500; }
    .center { text-align: center; }
    .qty { font-weight: 700; color: #0d1f3c; font-size: 14px; }
    .footer { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 32px; padding-top: 16px; border-top: 1px solid #e5e7eb; }
    .sign-box { text-align: center; }
    .sign-line { width: 160px; border-top: 1.5px solid #374151; margin: 40px auto 6px; }
    .sign-label { font-size: 11px; color: #6b7280; font-weight: 600; }
    .footer-note { font-size: 10px; color: #9ca3af; text-align: center; margin-top: 8px; }
    @media print { body { padding: 16px; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="no-print" style="background:#0d1f3c;color:#fff;padding:10px 20px;margin:-32px -32px 24px;display:flex;justify-content:space-between;align-items:center;">
    <span style="font-weight:700;">Purchase Order Preview</span>
    <button onclick="window.print()" style="background:#1D9E75;color:#fff;border:none;padding:8px 20px;border-radius:6px;font-weight:700;cursor:pointer;font-size:13px;">🖨 Print / Save PDF</button>
  </div>
  <div class="header">
    <div>
      <div class="company-name">Litpax Technology Pvt. Ltd.</div>
      <div class="company-sub">Lithium Battery Manufacturer</div>
    </div>
    <div class="po-title">
      <h2>PURCHASE ORDER</h2>
      <div class="po-number">${poNumber}</div>
    </div>
  </div>
  <div class="meta-grid">
    <div class="meta-box"><div class="meta-label">PO Date</div><div class="meta-value">${dateStr}</div></div>
    <div class="meta-box"><div class="meta-label">Supplier</div><div class="meta-value">${supplier || '—'}</div></div>
    <div class="meta-box"><div class="meta-label">Expected Delivery</div><div class="meta-value">${expDate ? new Date(expDate+'T00:00:00').toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}) : '—'}</div></div>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:36px;">#</th>
        <th>Item Name</th>
        <th class="center" style="width:80px;">Unit</th>
        <th class="center" style="width:80px;">Qty</th>
      </tr>
    </thead>
    <tbody>${itemsHTML}</tbody>
  </table>
  <div class="footer">
    <div class="sign-box"><div class="sign-line"></div><div class="sign-label">Prepared By</div></div>
    <div class="sign-box"><div class="sign-line"></div><div class="sign-label">Authorized By</div></div>
    <div class="sign-box"><div class="sign-line"></div><div class="sign-label">Supplier Acknowledgement</div></div>
  </div>
  <div class="footer-note">This is a computer generated Purchase Order — Litpax Technology Pvt. Ltd.</div>
</body>
</html>`);
  win.document.close();
  setTimeout(() => win.print(), 500);
}

function openAddPOItemModal(poId) {
  _reqIds.poi = newReqId();
  document.getElementById('add-poi-id').value = poId;
  document.getElementById('add-poi-cat').value = '';
  document.getElementById('add-poi-item').innerHTML = '<option value="">-- Select Category first --</option>';
  document.getElementById('add-poi-qty').value = '';
  document.getElementById('add-po-item-modal').classList.add('open');
}

function filterAddPOItems() {
  const cat = document.getElementById('add-poi-cat').value;
  const sel = document.getElementById('add-poi-item');
  sel.innerHTML = '<option value="">-- Select Item --</option>';
  if (!cat) return;
  const src = _stocks.length ? _stocks : _items;
  src.filter(s => s.cat === cat).forEach(s => {
    const o = document.createElement('option');
    o.value = s.name; o.textContent = s.name;
    sel.appendChild(o);
  });
}

async function saveAddPOItem() {
  const poId     = document.getElementById('add-poi-id').value;
  const itemName = document.getElementById('add-poi-item').value;
  const qty      = Number(document.getElementById('add-poi-qty').value);
  if (!itemName) { toast('Item select karo', 'err'); return; }
  if (!qty || qty <= 0) { toast('Valid qty daalo', 'err'); return; }
  const btn = document.getElementById('add-poi-btn');
  btn.disabled = true; btn.textContent = 'Adding...';
  try {
    await api('addPOItem', { reqId: _reqIds.poi, poId, itemName, qty });
    toast('Item added ✓', 'ok');
    closeM('add-po-item-modal');
    loadPOItems(poId);
    loadIndents();
  } catch(e) { toast(e.message, 'err'); }
  finally { btn.disabled = false; btn.textContent = 'Add Item'; }
}

function printSinglePO(id, itemName, qty, supplier, expDate) {
  const s = _stocks.find(x => x.name === itemName);
  const items = [{ itemName, qty, unit: s ? s.unit : 'Pcs' }];
  printPO(items, supplier, expDate);
}

// ── MATERIAL REQUESTS ──
let _requests = [];

async function loadRequests() {
  document.getElementById('req-tb').innerHTML = `<tr class="lrow"><td colspan="10"><span class="loader"></span></td></tr>`;
  const statusF = document.getElementById('req-status-f').value;
  try {
    const body = statusF ? { status: statusF } : {};
    _requests = await api('getRequests', body);
    renderRequests();
  } catch(e) { toast(e.message, 'err'); }
}

function renderRequests() {
  const tb = document.getElementById('req-tb');
  const em = document.getElementById('req-empty');
  if (!_requests.length) { tb.innerHTML = ''; em.style.display = 'block'; return; }
  em.style.display = 'none';
  tb.innerHTML = _requests.map(r => {
    const stColor = r.status === 'Closed' ? 'b-ok' : r.status === 'Cancelled' ? 'b-ro' : 'b-dep';
    const isPending = r.status === 'Pending';
    return `<tr ${isPending ? 'style="background:#f0f7ff;"' : ''}>
      <td style="font-size:12px;color:var(--muted);">${fmtD(r.date)}</td>
      <td style="font-family:var(--mono);font-size:12px;color:var(--muted);">${r.time}</td>
      <td style="font-weight:600;color:var(--navy);">${r.itemName}</td>
      <td style="font-family:var(--mono);font-weight:700;font-size:16px;color:var(--accent);">${r.qty}</td>
      <td style="color:var(--muted);font-size:12px;">${r.unit||'—'}</td>
      <td>${depBadge(r.department)}</td>
      <td style="font-size:12px;">${r.requestedBy||'—'}</td>
      <td style="font-size:12px;color:var(--muted);">${r.remarks||'—'}</td>
      <td><span class="badge ${stColor}">${r.status}</span></td>
      <td style="white-space:nowrap;">
        ${isPending ? `
          <button class="btn bgn bsm" onclick="fulfillRequest('${r.id}','${r.itemName.replace(/'/g,"\\'")}',${r.qty},'${r.department||''}','${(r.requestedBy||'').replace(/'/g,"\\'")}')">✓ Issue</button>
          <button class="btn brd bsm" onclick="cancelRequest('${r.id}')">✕</button>
        ` : `<span style="font-size:11px;color:var(--muted);">${r.closedBy||'—'}</span>`}
      </td>
    </tr>`;
  }).join('');
}

function fulfillRequest(reqId, itemName, qty, department, requestedBy) {
  window._pendingReqId = reqId;
  showPage('outward');
  openOutwardModal({ itemName, qty, department, issuedTo: requestedBy, remarks: 'Req: ' + reqId });
}

async function cancelRequest(id) {
  if (!confirm('Cancel this request?')) return;
  try {
    await api('cancelRequest', { id });
    toast('Request cancelled', 'warn');
    loadRequests();
    loadDash();
  } catch(e) { toast(e.message, 'err'); }
}

// ── RECEIVED FROM STORE (Sandeep) ──
async function loadReceived() {
  const dateEl = document.getElementById('recv-date');
  const catEl  = document.getElementById('recv-cat');
  if (!dateEl.value) dateEl.value = today();
  const date    = dateEl.value;
  const catFilter = catEl ? catEl.value : '';
  const wrap = document.getElementById('recv-content');
  wrap.innerHTML = `<div class="empty"><div class="ei">⏳</div><div class="et">Loading...</div></div>`;

  try {
    if (!_stocks.length) _stocks = await api('getStockSummary');
    const rows = await api('getOutward', { date });
    let received = rows.filter(r => !String(r.remarks||'').startsWith('Dispatch:') && !String(r.remarks||'').startsWith('Direct Dispatch:'));

    if (catFilter) {
      received = received.filter(r => {
        const stock = _stocks.find(s => s.name === r.itemName);
        return stock ? stock.cat === catFilter : false;
      });
    }

    if (!received.length) {
      wrap.innerHTML = `<div class="empty"><div class="ei">📭</div><div class="et">Is date koi material nahi aaya</div></div>`;
      return;
    }

    const catMap = {};
    received.forEach(r => {
      const stock = _stocks.find(s => s.name === r.itemName);
      const cat = stock ? stock.cat : 'Other';
      if (!catMap[cat]) catMap[cat] = [];
      catMap[cat].push(r);
    });

    const cats = Object.keys(catMap).sort();

    let html = `
      <div style="display:flex;gap:10px;margin-bottom:16px;flex-wrap:wrap;">
        <div class="card" style="flex:1;min-width:140px;padding:14px 18px;">
          <div style="font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;">Total Items</div>
          <div style="font-size:28px;font-weight:700;color:var(--navy);font-family:var(--mono);margin-top:4px;">${received.length}</div>
        </div>
        <div class="card" style="flex:1;min-width:140px;padding:14px 18px;">
          <div style="font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;">Categories</div>
          <div style="font-size:28px;font-weight:700;color:var(--accent);font-family:var(--mono);margin-top:4px;">${cats.length}</div>
        </div>
      </div>`;

    cats.forEach(cat => {
      const items = catMap[cat];
      const catTotal = items.reduce((s, r) => s + r.qty, 0);
      const icon = getCatIcon(cat);

      html += `<div class="card" style="margin-bottom:12px;">
        <div style="padding:12px 16px;background:#f8faff;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span style="font-size:16px;">${icon}</span>
            <span style="font-weight:700;color:var(--navy);font-size:14px;">${cat}</span>
            <span style="font-size:11px;color:var(--muted);">${items.length} items</span>
          </div>
          <span style="font-family:var(--mono);font-weight:700;color:var(--accent);">${catTotal} total</span>
        </div>
        <div class="tw"><table>
          <thead><tr>
            <th>Item</th><th>Qty</th><th>Unit</th><th>Issued By</th><th>Time</th><th>Remarks</th>
          </tr></thead>
          <tbody>
            ${items.map(r => `<tr>
              <td style="font-weight:600;color:var(--navy);">${r.itemName}</td>
              <td style="font-family:var(--mono);font-weight:700;color:var(--orange);">${r.qty}</td>
              <td style="color:var(--muted);">${r.unit||'—'}</td>
              <td>${r.by||'—'}</td>
              <td style="color:var(--muted);font-size:11px;">${r.ts ? new Date(r.ts).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'}) : '—'}</td>
              <td style="font-size:11px;color:var(--muted);">${r.remarks||'—'}</td>
            </tr>`).join('')}
          </tbody>
        </table></div>
      </div>`;
    });

    wrap.innerHTML = html;
  } catch(e) {
    toast(e.message, 'err');
    wrap.innerHTML = `<div class="empty"><div class="ei">❌</div><div class="et">${e.message}</div></div>`;
  }
}

let _wipData = [];

async function loadWip() {
  const tb = document.getElementById('wip-tb');
  const em = document.getElementById('wip-empty');
  if (tb) tb.innerHTML = `<tr class="lrow"><td colspan="6"><span class="loader"></span></td></tr>`;
  try {
    const d = await api('getDashboard');
    const stocks = d.stocks || [];
    _wipData = stocks
      .filter(s => (s.totalOut || 0) > 0)
      .map(s => ({
        name: s.name, cat: s.cat, unit: s.unit,
        totalOut: s.totalOut || 0,
        dispUsed: s.dispUsed || 0,
        wip: s.wip || 0,
      }))
      .sort((a,b) => b.wip - a.wip);

    const catF = document.getElementById('wip-cat-f');
    if (catF) {
      const cats = [...new Set(_wipData.map(s => s.cat).filter(Boolean))].sort();
      const curVal = catF.value;
      catF.innerHTML = '<option value="">All Categories</option>' + cats.map(c => `<option value="${c}">${c}</option>`).join('');
      if (curVal) catF.value = curVal;
    }

    filterWip();
  } catch(e) { toast(e.message, 'err'); }
}

function filterWip() {
  const tb = document.getElementById('wip-tb');
  const em = document.getElementById('wip-empty');
  const catF = document.getElementById('wip-cat-f');
  const cf = catF ? catF.value : '';
  const fl = _wipData.filter(s => !cf || s.cat === cf);
  if (!fl.length) { if (tb) tb.innerHTML = ''; if (em) em.style.display = 'block'; return; }
  if (em) em.style.display = 'none';
  if (tb) tb.innerHTML = fl.map(s => `<tr>
      <td style="font-weight:600;color:var(--navy);">${s.name}</td>
      <td>${catBadge(s.cat)}</td>
      <td style="color:var(--muted);font-size:12px;">${s.unit||'—'}</td>
      <td style="font-family:var(--mono);color:var(--orange);font-weight:600;">${s.totalOut}</td>
      <td style="font-family:var(--mono);color:var(--green);font-weight:600;">${s.dispUsed}</td>
      <td>
        <span style="font-family:var(--mono);font-weight:800;font-size:16px;color:${s.wip>0?'var(--purple)':'var(--muted)'};">${s.wip}</span>
        ${s.wip > 0 ? `<span style="font-size:10px;color:var(--purple);margin-left:4px;">In Production</span>` : ''}
      </td>
    </tr>`).join('');
}

// ── ADMIN DASHBOARD CHARTS ──
let _reorderChartInst  = null;
let _wipChartInst      = null;
let _categoryChartInst = null;

function renderReorderChart(stocks) {
  const canvas = document.getElementById('reorderChart');
  if (!canvas) return;
  const items = stocks.filter(s => s.status !== 'OK').slice(0, 12);
  if (!items.length) {
    canvas.parentElement.innerHTML = `<div class="empty" style="padding:40px;"><div class="ei">✅</div><div class="et">All stocks healthy!</div><div class="es">Koi reorder required nahi</div></div>`;
    return;
  }
  const labels  = items.map(s => s.name.length > 14 ? s.name.slice(0,14)+'…' : s.name);
  const current = items.map(s => s.currentStock);
  const rop     = items.map(s => s.reorderPoint);
  if (_reorderChartInst) _reorderChartInst.destroy();
  _reorderChartInst = new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Current Stock', data: current, backgroundColor: items.map(s => s.status === 'Critical' ? 'rgba(220,38,38,.85)' : 'rgba(234,88,12,.85)'), borderRadius: 5, borderSkipped: false },
        { label: 'Reorder Point', data: rop, backgroundColor: 'rgba(37,88,232,.18)', borderColor: 'rgba(37,88,232,.6)', borderWidth: 1.5, borderRadius: 5, borderSkipped: false },
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: true,
      plugins: {
        legend: { position: 'top', labels: { font: { size: 11, family: 'DM Sans' }, boxWidth: 12, padding: 12 } },
        tooltip: { callbacks: { afterBody: (i) => { const s = items[i[0].dataIndex]; return s ? [`Status: ${s.status}`, `Max: ${s.maxL||0}`] : []; } } }
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 10, family: 'DM Sans' }, maxRotation: 35 } },
        y: { beginAtZero: true, ticks: { font: { size: 10, family: 'DM Sans' } }, grid: { color: 'rgba(0,0,0,.04)' } }
      }
    }
  });
}

function renderWipChart(wipItems) {
  const canvas = document.getElementById('wipChart');
  if (!canvas) return;
  if (!wipItems || !wipItems.length) {
    canvas.parentElement.innerHTML = `<div class="empty" style="padding:40px;"><div class="ei">🏭</div><div class="et">No WIP items</div><div class="es">Production mein kuch nahi</div></div>`;
    return;
  }
  const labels = wipItems.map(s => s.name.length > 14 ? s.name.slice(0,14)+'…' : s.name);
  const data   = wipItems.map(s => s.wip);
  if (_wipChartInst) _wipChartInst.destroy();
  _wipChartInst = new Chart(canvas, {
    type: 'bar',
    data: { labels, datasets: [{ label: 'WIP Qty', data, backgroundColor: 'rgba(124,58,237,.8)', borderRadius: 5, borderSkipped: false }] },
    options: {
      responsive: true, maintainAspectRatio: true,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { afterBody: (i) => { const s = wipItems[i[0].dataIndex]; return s ? [`Store Stock: ${s.currentStock} ${s.unit||''}`] : []; } } }
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 10, family: 'DM Sans' }, maxRotation: 35 } },
        y: { beginAtZero: true, ticks: { font: { size: 10, family: 'DM Sans' } }, grid: { color: 'rgba(0,0,0,.04)' } }
      }
    }
  });
}

function renderCategoryChart(stocks) {
  const canvas = document.getElementById('categoryChart');
  if (!canvas || !stocks.length) return;
  const catMap = {};
  stocks.forEach(s => { catMap[s.cat||'Other'] = (catMap[s.cat||'Other']||0) + 1; });
  const labels = Object.keys(catMap);
  const data   = Object.values(catMap);
  const colors = ['rgba(37,88,232,.85)','rgba(16,163,74,.85)','rgba(234,88,12,.85)','rgba(124,58,237,.85)','rgba(220,38,38,.85)','rgba(8,145,178,.85)','rgba(217,119,6,.85)','rgba(107,114,128,.85)'];
  if (_categoryChartInst) _categoryChartInst.destroy();
  _categoryChartInst = new Chart(canvas, {
    type: 'doughnut',
    data: { labels, datasets: [{ data, backgroundColor: colors.slice(0, labels.length), borderWidth: 2, borderColor: '#fff', hoverOffset: 6 }] },
    options: {
      responsive: true, maintainAspectRatio: true,
      plugins: {
        legend: { position: 'bottom', labels: { font: { size: 11, family: 'DM Sans' }, boxWidth: 12, padding: 10 } },
        tooltip: { callbacks: { label: (i) => ` ${i.label}: ${i.raw} items` } }
      }
    }
  });
}

// ============================================================
// STOCK LEDGER — item-wise running balance
// ============================================================
let _ledgerCache = null;

async function initLedger() {
  _ledgerCache = null;                    // page khulte hi fresh data — baaki sab instant
  if (!_stocks.length) {
    try { _stocks = await api('getStockSummary'); } catch(e) {}
  }
  // category filter fill (agar config se auto-fill na hua ho)
  const catSel = document.getElementById('ldg-cat');
  if (catSel && catSel.options.length <= 1) {
    const cats = [...new Set(_stocks.map(s => s.cat).filter(Boolean))].sort();
    catSel.innerHTML = '<option value="">All Categories</option>' +
      cats.map(c => `<option value="${c}">${c}</option>`).join('');
  }
  filterLedgerItems();
}

function filterLedgerItems() {
  const cat = document.getElementById('ldg-cat').value;
  const sel = document.getElementById('ldg-item');
  const cur = sel.value;
  const items = _stocks
    .filter(s => !cat || s.cat === cat)
    .sort((a,b) => a.name.localeCompare(b.name, 'en', { sensitivity:'base' }));
  sel.innerHTML = '<option value="">-- Select Item --</option>' +
    items.map(s => `<option value="${htmlEnc(s.name)}">${s.name}</option>`).join('');
  // agar purana selected item नई list mein hai to rakho, warna table reset
  if (cur && items.some(s => s.name === cur)) { sel.value = cur; }
  else { renderLedger(); }
}

async function loadLedgerData() {
  if (_ledgerCache) return _ledgerCache;
  const [inRows, outRows, opening] = await Promise.all([
    api('getInward', {}),
    api('getOutward', {}),
    api('getOpeningStock'),
  ]);
  const openMap = {};
  (opening || []).forEach(o => { openMap[o.name] = Number(o.qty) || 0; });
  _ledgerCache = { inward: inRows || [], outward: outRows || [], opening: openMap };
  return _ledgerCache;
}

function clearLedgerDates() {
  document.getElementById('ldg-from').value = '';
  document.getElementById('ldg-to').value = '';
  renderLedger();
}

async function renderLedger() {
  const item    = document.getElementById('ldg-item').value;
  const tb      = document.getElementById('ldg-tb');
  const em      = document.getElementById('ldg-empty');
  const summary = document.getElementById('ldg-summary');
  if (!item) {
    tb.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:24px;">Item select karo</td></tr>`;
    summary.innerHTML = ''; em.style.display = 'none';
    return;
  }
  tb.innerHTML = `<tr class="lrow"><td colspan="6"><span class="loader"></span></td></tr>`;
  em.style.display = 'none';
  try {
    const { inward, outward, opening } = await loadLedgerData();
    const fromVal = document.getElementById('ldg-from').value;
    const toVal   = document.getElementById('ldg-to').value;
    const from = fromVal ? new Date(fromVal + 'T00:00:00') : new Date(0);
    const to   = toVal   ? new Date(toVal + 'T23:59:59')   : new Date(8640000000000000);

    // IN (inward) + OUT (outward) combine
    let entries = [];
    // calcStocks jaisa hi rule — WIP Reset store me nahi chadhta
    inward.filter(r => r.itemName === item && r.purpose !== 'WIP Reset').forEach(r => {
      const party = (r.supplier || '').toString().trim();
      const inv   = (r.invoice  || '').toString().trim();
      const label = [party, inv ? 'Inv: ' + inv : ''].filter(Boolean).join(' · ')
                    || (r.remarks || '').toString().trim() || 'Inward';
      entries.push({ date: new Date(r.date), type: 'IN', qty: Number(r.qty) || 0, ref: label, photos: r.photos || '', ds: r.date });
    });
    // calcStocks jaisa hi rule — Dispatch wale outward store se minus nahi hote (WIP/FG se consume)
    outward.filter(r => r.itemName === item &&
      !String(r.remarks || '').startsWith('Dispatch:') &&
      !String(r.remarks || '').startsWith('Direct Dispatch:')).forEach(r => {
      entries.push({ date: new Date(r.date), type: 'OUT', qty: Number(r.qty) || 0,
        ref: r.department || r.issuedTo || r.remarks || 'Issue to Production',
        photos: r.photos || '', ds: r.date });
    });
    entries = entries.filter(e => !isNaN(e.date)).sort((a,b) => a.date - b.date);

    // range se PEHLE ka net = opening balance
    let openingBal = opening[item] || 0;
    entries.forEach(e => { if (e.date < from) openingBal += (e.type === 'IN' ? e.qty : -e.qty); });

    let running = openingBal, totalIn = 0, totalOut = 0, rowsHtml = '', shown = 0;
    entries.forEach(e => {
      if (e.date < from || e.date > to) return;
      running += (e.type === 'IN' ? e.qty : -e.qty);
      if (e.type === 'IN') totalIn += e.qty; else totalOut += e.qty;
      shown++;
      rowsHtml += `<tr>
        <td style="color:var(--muted);font-size:12px;">${e.date.toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'})}</td>
        <td>${e.type === 'IN' ? '<span class="badge b-ok">📥 IN</span>' : '<span class="badge b-ro">📤 OUT</span>'}</td>
        <td style="font-size:12px;">${htmlEnc(e.ref || '—')} ${e.photos ? photoBtn({ photos: e.photos, itemName: item, date: e.ds }) : ''}</td>
        <td style="font-family:var(--mono);color:var(--green);font-weight:600;">${e.type === 'IN' ? '+' + e.qty : ''}</td>
        <td style="font-family:var(--mono);color:var(--red);font-weight:600;">${e.type === 'OUT' ? '-' + e.qty : ''}</td>
        <td style="font-family:var(--mono);font-weight:700;font-size:15px;">${running}</td>
      </tr>`;
    });

    const openingRow = `<tr style="background:var(--s2);">
      <td style="color:var(--muted);font-size:12px;">${fromVal ? 'Before ' + fmtD(fromVal) : 'Opening'}</td>
      <td><span class="badge b-dep">🏁 OPEN</span></td>
      <td style="font-size:12px;color:var(--muted);">Opening balance</td>
      <td></td><td></td>
      <td style="font-family:var(--mono);font-weight:700;font-size:15px;">${openingBal}</td>
    </tr>`;

    tb.innerHTML = openingRow + rowsHtml;
    em.style.display = 'none';

    const s = _stocks.find(x => x.name === item);
    const unit = s ? (s.unit || '') : '';
    summary.innerHTML = `<div class="cl-sum" style="margin-bottom:14px;">
      <div class="sc bl"><div class="sc-bar"></div><div class="sc-icon">🏁</div><div class="sc-label">Opening</div><div class="sc-val">${openingBal}</div></div>
      <div class="sc gn"><div class="sc-bar"></div><div class="sc-icon">📥</div><div class="sc-label">Total IN</div><div class="sc-val">${totalIn}</div></div>
      <div class="sc rd"><div class="sc-bar"></div><div class="sc-icon">📤</div><div class="sc-label">Total OUT</div><div class="sc-val">${totalOut}</div></div>
      <div class="sc or"><div class="sc-bar"></div><div class="sc-icon">📦</div><div class="sc-label">Closing</div><div class="sc-val">${running} <span style="font-size:11px;">${unit}</span></div></div>
    </div>`;
  } catch(e) { toast(e.message, 'err'); }
}

function printLedger() {
  const item = document.getElementById('ldg-item').value;
  if (!item) { toast('Pehle item select karo', 'err'); return; }
  const tbHtml = document.getElementById('ldg-tb').innerHTML;
  const fromV  = document.getElementById('ldg-from').value;
  const toV    = document.getElementById('ldg-to').value;
  const period = (fromV || toV) ? `${fromV ? fmtD(fromV) : 'Start'} to ${toV ? fmtD(toV) : 'Today'}` : 'All Time';
  const win = window.open('', '_blank');
  win.document.write(`<!DOCTYPE html><html><head><title>Stock Ledger — ${item}</title>
  <style>
    body{font-family:'Segoe UI',sans-serif;padding:24px;color:#1a1a2e;}
    h2{font-size:18px;margin-bottom:4px;} p{font-size:12px;color:#666;margin-bottom:16px;}
    table{width:100%;border-collapse:collapse;font-size:12px;}
    thead th{background:#0d1f3c;color:#fff;padding:8px 12px;text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.5px;}
    tbody td{padding:7px 12px;border-bottom:1px solid #e5e7eb;}
    tbody tr:nth-child(even){background:#f9fafb;}
    .badge{font-size:10px;padding:2px 6px;border-radius:4px;background:#eef;}
    .footer{margin-top:20px;font-size:10px;color:#999;text-align:right;}
  </style></head><body>
    <h2>Stock Ledger — ${item}</h2>
    <p>Period: <b>${period}</b> &nbsp;|&nbsp; Generated: <b>${new Date().toLocaleDateString('en-IN')}</b> &nbsp;|&nbsp; Litpax Technology Pvt. Ltd.</p>
    <table><thead><tr><th>Date</th><th>Type</th><th>Particulars</th><th>IN</th><th>OUT</th><th>Balance</th></tr></thead>
    <tbody>${tbHtml}</tbody></table>
    <div class="footer">Litpax IMS — Stock Ledger Report</div>
  </body></html>`);
  win.document.close();
  setTimeout(() => win.print(), 400);
}

// ============================================================
// SETTINGS — Category / Brand manager (Admin only)
// ============================================================
let _setCats  = [];     // working copy — Save tak sheet me kuch nahi jaata
let _setDirty = false;

async function loadSettings() {
  document.getElementById('set-list').innerHTML = `<div class="empty"><div class="ei">⏳</div><div class="et">Loading...</div></div>`;
  await loadConfig();
  if (!_stocks.length) { try { _stocks = await api('getStockSummary'); } catch (e) { toast(e.message, 'err'); } }
  _setCats = (_config.catOrder || []).map(c => ({
    name: c,
    brands: [...(_config.brands[c] || ['Other'])],
    unit: _config.catUnits[c] || 'Pcs',
    noBrand: (_config.noBrandCats || []).includes(c),
    isNew: false,
  }));
  _setDirty = false;
  document.getElementById('set-new-unit').innerHTML = _config.units.map(u => `<option>${htmlEnc(u)}</option>`).join('');
  renderSettings();
}

function setCatUse(cat) { return _stocks.filter(s => s.cat === cat).length; }
function setBrandUse(cat, brand) {
  const pre = (cat + ' ' + brand + ' ').toLowerCase();
  return _stocks.filter(s => s.cat === cat && s.name.toLowerCase().startsWith(pre)).length;
}

function renderSettings() {
  const wrap = document.getElementById('set-list');
  setEl('set-dirty', _setDirty ? '● Unsaved changes' : '');
  if (!_setCats.length) { wrap.innerHTML = `<div class="empty"><div class="et">Koi category nahi</div></div>`; return; }
  const unitOpts = sel => [...new Set([..._config.units, sel])]
    .map(u => `<option ${u === sel ? 'selected' : ''}>${htmlEnc(u)}</option>`).join('');

  wrap.innerHTML = _setCats.map((c, i) => {
    const used = setCatUse(c.name);
    const chips = c.noBrand
      ? `<span style="font-size:11px;color:var(--muted);">No-brand — item naam seedha model se banega</span>`
      : c.brands.map((b, j) => {
          const bu = setBrandUse(c.name, b);
          return `<span class="set-chip">${htmlEnc(b)}${bu ? ` <b>${bu}</b>` : ''}<button type="button" onclick="setDelBrand(${i},${j})" ${bu ? 'disabled title="Is brand ke items hain"' : ''}>✕</button></span>`;
        }).join('') +
        `<span class="set-add"><input class="inp" id="set-b-${i}" placeholder="+ Brand" onkeydown="if(event.key==='Enter')setAddBrand(${i})"><button type="button" class="btn bg bsm" onclick="setAddBrand(${i})">Add</button></span>`;
    return `<div class="set-row">
      <div class="set-move">
        <button type="button" onclick="setMove(${i},-1)" ${i === 0 ? 'disabled' : ''}>▲</button>
        <button type="button" onclick="setMove(${i},1)" ${i === _setCats.length - 1 ? 'disabled' : ''}>▼</button>
      </div>
      <div class="set-main">
        <div class="set-head">
          <span class="set-name">${getCatIcon(c.name)} ${htmlEnc(c.name)}</span>
          ${c.isNew ? '<span class="badge b-dep">New</span>' : ''}
          <span style="font-size:11px;color:var(--muted);">${used} items</span>
          <select class="inp" style="width:95px;font-size:12px;padding:4px 8px;" onchange="setUnit(${i},this.value)">${unitOpts(c.unit)}</select>
          <label style="font-size:12px;display:flex;align-items:center;gap:4px;"><input type="checkbox" ${c.noBrand ? 'checked' : ''} onchange="setNoBrand(${i},this.checked)"> No brand</label>
          <button type="button" class="btn brd bsm" style="margin-left:auto;" onclick="setDelCat(${i})" ${used ? 'disabled title="Is category ke items hain"' : ''}>Delete</button>
        </div>
        <div class="set-chips">${chips}</div>
      </div>
    </div>`;
  }).join('');
}

function setMark() { _setDirty = true; renderSettings(); }
function setMove(i, d) {
  const j = i + d;
  if (j < 0 || j >= _setCats.length) return;
  [_setCats[i], _setCats[j]] = [_setCats[j], _setCats[i]];
  setMark();
}
function setUnit(i, v)    { _setCats[i].unit = v; setMark(); }
function setNoBrand(i, v) { _setCats[i].noBrand = v; if (!_setCats[i].brands.length) _setCats[i].brands = ['Other']; setMark(); }

function setAddBrand(i) {
  const v = (document.getElementById('set-b-' + i).value || '').trim();
  if (!v) return;
  if (v.includes(',')) { toast('Brand naam me comma nahi chalega', 'err'); return; }
  const c = _setCats[i];
  if (c.brands.some(b => b.toLowerCase() === v.toLowerCase())) { toast(`${v} pehle se hai`, 'warn'); return; }
  const oi = c.brands.indexOf('Other');              // 'Other' hamesha aakhir me rahe
  if (oi === -1) c.brands.push(v); else c.brands.splice(oi, 0, v);
  setMark();
  setTimeout(() => { const n = document.getElementById('set-b-' + i); if (n) n.focus(); }, 0);
}
function setDelBrand(i, j) {
  const c = _setCats[i];
  if (setBrandUse(c.name, c.brands[j])) { toast('Is brand ke items hain — hat nahi sakta', 'err'); return; }
  c.brands.splice(j, 1);
  setMark();
}
function setDelCat(i) {
  const c = _setCats[i];
  if (setCatUse(c.name)) { toast('Is category ke items hain — delete nahi ho sakti', 'err'); return; }
  if (!confirm(`"${c.name}" category hatani hai?`)) return;
  _setCats.splice(i, 1);
  setMark();
}
function setAddCat() {
  const name = document.getElementById('set-new-name').value.trim();
  if (!name) { toast('Category naam daalo', 'err'); return; }
  if (name.includes(',')) { toast('Naam me comma nahi chalega', 'err'); return; }
  if (_setCats.some(c => c.name.toLowerCase() === name.toLowerCase())) { toast(`${name} pehle se hai`, 'warn'); return; }
  _setCats.push({
    name, brands: ['Other'],
    unit: document.getElementById('set-new-unit').value || 'Pcs',
    noBrand: document.getElementById('set-new-nobrand').checked,
    isNew: true,
  });
  document.getElementById('set-new-name').value = '';
  document.getElementById('set-new-nobrand').checked = false;
  setMark();
}

async function saveSettings() {
  const pinEl = document.getElementById('set-pin');
  const pin = pinEl.value.trim();
  if (!pin) { toast('Save ke liye Admin PIN daalo', 'err'); pinEl.focus(); return; }
  const btn = document.getElementById('set-save-btn');
  btn.disabled = true; btn.textContent = 'Saving...';
  try {
    const r = await api('saveConfig', {
      pin,
      categories: _setCats.map(c => ({ name: c.name, brands: c.brands, unit: c.unit, noBrand: c.noBrand })),
    });
    pinEl.value = '';
    toast(`Settings saved ✓ — ${r.count} categories`, 'ok');
    await loadSettings();               // loadConfig → saare dropdown bhi refresh
  } catch (e) { toast(e.message, 'err'); }
  finally { btn.disabled = false; btn.textContent = '💾 Save Changes'; }
}

// ============================================================
// DIARY — notes / tasks / outward drafts (Store role)
// ============================================================
let _diaryCommitIds = [];
let _diary = [], _diaryTab = 'all', _diaryType = 'Note';
let _dCat = '', _dItem = '';
const _dSel = {};                       // outward draft id -> false agar untick
const DY_ICON = { Note: '📝', Task: '✅', Outward: '📤' };

async function loadDiary() {
  renderDiaryForm();
  try {
    const [d, st] = await Promise.all([
      api('getDiary'),
      _stocks.length ? Promise.resolve(_stocks) : api('getStockSummary'),
    ]);
    _diary = d.data || [];
    _stocks = st; _items = st;
    renderDiaryForm();
    renderDiary();
  } catch (e) { toast(e.message, 'err'); }
}

function setDiaryType(t) { _diaryType = t; _dCat = ''; _dItem = ''; renderDiaryForm(); }
function setDiaryTab(t)  { _diaryTab = t; renderDiary(); }

function renderDiaryForm() {
  document.getElementById('dy-types').innerHTML = ['Note', 'Task', 'Outward'].map(t =>
    `<button type="button" class="btn ${t === _diaryType ? 'brd' : 'bg'} bsm" onclick="setDiaryType('${t}')">${DY_ICON[t]} ${t}</button>`).join('');
  const out = _diaryType === 'Outward';
  document.getElementById('dy-out-fields').style.display = out ? 'flex' : 'none';
  document.getElementById('dy-due').style.display = _diaryType === 'Task' ? '' : 'none';
  document.getElementById('dy-text').placeholder =
    out ? 'Note (optional) — kisko / kyun' : _diaryType === 'Task' ? 'Kaam likho...' : 'Note likho...';
  if (out) {
    document.getElementById('dy-cat').innerHTML  = outCatOpts(_dCat);
    document.getElementById('dy-item').innerHTML = outItemOpts(_dCat, _dItem);
  }
  updDiaryInfo();
}

function updDiaryInfo() {
  const el = document.getElementById('dy-info');
  if (!el) return;
  const s = (_diaryType === 'Outward' && _dItem) ? _stocks.find(x => x.name === _dItem) : null;
  if (!s) { el.innerHTML = ''; return; }
  const q = Number(document.getElementById('dy-qty').value) || 0;
  el.innerHTML = `Available: <b style="font-family:var(--mono);">${s.currentStock} ${htmlEnc(s.unit || '')}</b>` +
    (q > s.currentStock ? ' · <b style="color:var(--red);">⚠ Stock se zyada — draft ban jaayega, Outward me rukega</b>' : '');
}

async function saveDiaryEntry() {
  const text = document.getElementById('dy-text').value.trim();
  const body = { type: _diaryType, text, by: (ROLES[_currentRole] || {}).name || 'Store' };
  if (_diaryType === 'Outward') {
    const q = Number(document.getElementById('dy-qty').value) || 0;
    if (!_dItem) { toast('Item select karo', 'err'); return; }
    if (q <= 0)  { toast('Valid qty daalo', 'err'); return; }
    body.item = _dItem; body.qty = q;
  } else {
    if (!text) { toast('Kuch likho', 'err'); return; }
    if (_diaryType === 'Task') body.due = document.getElementById('dy-due').value || '';
  }
  const btn = document.getElementById('dy-add-btn');
  btn.disabled = true;
  try {
    await api('addDiary', body);
    document.getElementById('dy-text').value = '';
    document.getElementById('dy-qty').value = '';
    document.getElementById('dy-due').value = '';
    _dItem = '';                                   // category carry rehti hai
    await loadDiary();
    toast('Diary me add ✓', 'ok');
  } catch (e) { toast(e.message, 'err'); }
  finally { btn.disabled = false; }
}

function renderDiary() {
  document.getElementById('dy-tabs').innerHTML =
    [['all', 'Sab'], ['Task', '✅ Tasks'], ['Note', '📝 Notes'], ['Outward', '📤 Outward draft']].map(([k, l]) =>
      `<button type="button" class="btn ${k === _diaryTab ? 'brd' : 'bg'} bsm" onclick="setDiaryTab('${k}')">${l}</button>`).join('');
  const vis    = d => _diaryTab === 'all' || d.type === _diaryTab;
  const open   = _diary.filter(d => d.status === 'Open' && vis(d));
  const done   = _diary.filter(d => d.status === 'Done' && vis(d));
  const drafts = _diary.filter(d => d.type === 'Outward' && d.status === 'Open');
  const nSel   = drafts.filter(d => _dSel[d.id] !== false).length;
  const cb = document.getElementById('dy-commit-btn');
  cb.style.display = drafts.length ? '' : 'none';
  cb.disabled = !nSel;
  setEl('dy-commit-n', nSel);
  document.getElementById('dy-list').innerHTML = open.length ? open.map(dyRow).join('')
    : '<div style="padding:18px;font-size:12px;color:var(--muted);">Koi open entry nahi</div>';
  document.getElementById('dy-hist').innerHTML = done.length ? done.map(dyRow).join('')
    : '<div style="padding:18px;font-size:12px;color:var(--muted);">Abhi kuch done nahi</div>';
}

function dyRow(d) {
  const isDone = d.status === 'Done';
  let left, body;
  if (d.type === 'Outward') {
    const s = _stocks.find(x => x.name === d.item);
    left = isDone ? '✔' :
      `<input type="checkbox" ${_dSel[d.id] === false ? '' : 'checked'} onchange="_dSel['${d.id}']=this.checked;renderDiary()">`;
    body = `<b>${htmlEnc(d.item)}</b> — <span style="font-family:var(--mono);font-weight:600;">${d.qty} ${htmlEnc(d.unit)}</span>`;
    if (d.text) body += `<br>${htmlEnc(d.text)}`;
    if (!isDone && s) body += `<br><small>Available: ${s.currentStock} ${htmlEnc(s.unit || '')}` +
      (d.qty > s.currentStock ? ' · <b style="color:var(--red);">⛔ Stock se zyada</b>' : '') + '</small>';
    if (isDone) body += `<br><small>Outward ho gaya · ${htmlEnc(d.batchId)}</small>`;
  } else if (d.type === 'Task') {
    left = `<input type="checkbox" ${isDone ? 'checked' : ''} onchange="dyStatus('${d.id}', this.checked ? 'Done' : 'Open')">`;
    body = htmlEnc(d.text);
    if (d.due) body += `<br><small style="${!isDone && d.due < today() ? 'color:var(--red);font-weight:600;' : ''}">Due: ${htmlEnc(d.due)}</small>`;
  } else {
    left = '📝';
    body = htmlEnc(d.text);
  }
  body += `<br><small>${htmlEnc(d.date)}</small>`;
  const right = isDone && d.type === 'Outward' ? '' :
    (isDone ? '' : `<button type="button" class="btn bg bsm" onclick="editDiary('${d.id}')">✏</button>`) +
    `<button type="button" class="btn bg bsm" onclick="delDiary('${d.id}')">✕</button>`;
  return `<div class="dy-row ${isDone ? 'dy-done' : ''}"><div class="dy-l">${left}</div><div class="dy-b">${body}</div><div class="dy-r">${right}</div></div>`;
}

async function dyStatus(id, st) {
  try { await api('setDiaryStatus', { id, status: st }); await loadDiary(); }
  catch (e) { toast(e.message, 'err'); loadDiary(); }
}

async function delDiary(id) {
  if (!confirm('Ye entry delete karein?')) return;
  await dyStatus(id, 'Deleted');
}

async function editDiary(id) {
  const d = _diary.find(x => x.id === id);
  if (!d) return;
  const body = { id };
  if (d.type === 'Outward') {
    const q = prompt(`${d.item} — nayi qty:`, d.qty);
    if (q === null) return;
    body.qty = q;
  } else {
    const t = prompt('Edit karo:', d.text);
    if (t === null) return;
    body.text = t;
  }
  try { await api('updateDiary', body); await loadDiary(); }
  catch (e) { toast(e.message, 'err'); }
}

// Selected outward drafts → Outward modal me prefill (same item ki qty jud jaati hai)
function commitDiaryOutward() {
  const sel = _diary.filter(d => d.type === 'Outward' && d.status === 'Open' && _dSel[d.id] !== false);
  if (!sel.length) { toast('Koi outward line select nahi hai', 'warn'); return; }
  const m = {};
  sel.forEach(d => { (m[d.item] = m[d.item] || { item: d.item, qty: 0 }).qty += d.qty; });
  openOutwardModal({ rows: Object.values(m), diaryIds: sel.map(d => d.id) });
}

// ============================================================
// PO SHORT CLOSE — sirf Admin, reason zaroori
// ============================================================
async function shortClosePOItemConfirm(poId, itemName, bal) {
  const reason = prompt(`"${itemName}" ka baaki ${bal} band karna hai (Short Close).\n\nReason likho (jaise: supplier ke paas stock nahi):`);
  if (reason === null) return;
  if (!reason.trim()) { toast('Reason likhna zaroori hai', 'err'); return; }
  try {
    await api('shortClosePOItem', { poId, itemName, reason: reason.trim(), by: sessionStorage.getItem('lpx_name') || 'Admin' });
    toast(`⛔ ${itemName} — baaki ${bal} short close ho gaya`, 'warn');
    loadIndents();
    loadDash();
  } catch (e) { toast(e.message, 'err'); }
}

// ============================================================
// PHYSICAL COUNT — Store me gina hua stock (sirf record)
// System Stock / Farak sirf Admin ko dikhta hai
// ============================================================
function pcEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
}
function pcDaysAgo(n) {
  const d = new Date(); d.setDate(d.getDate() - n);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

async function loadPhysicalCountPage() {
  if (!_stocks.length) {
    try { _stocks = await api('getStockSummary'); _items = _stocks; }
    catch (e) { toast(e.message, 'err'); }
  }
  const opts = buildGroupedItemOptions();
  const sel = document.getElementById('pc-item');
  if (sel && !sel.dataset.ready) { sel.innerHTML = '<option value="">— Item chuno —</option>' + opts; sel.dataset.ready = '1'; }
  const f = document.getElementById('pc-item-f');
  if (f && !f.dataset.ready) { f.innerHTML = '<option value="">All Items</option>' + opts; f.dataset.ready = '1'; }
  const by = document.getElementById('pc-by');
  if (by && !by.value) { try { by.value = localStorage.getItem('lpx_pc_by') || ''; } catch (e) {} }
  const fr = document.getElementById('pc-from');
  if (fr && !fr.value) fr.value = pcDaysAgo(7);
  loadPhysicalCounts();
}

async function loadPhysicalCounts() {
  const tb = document.getElementById('pc-tb');
  const em = document.getElementById('pc-empty');
  const isAdmin = _currentRole === 'admin';
  const cols = isAdmin ? 9 : 7;
  document.getElementById('pc-head').innerHTML =
    `<tr><th>Date</th><th>Time</th><th>Item</th><th>Count</th><th>Unit</th>${isAdmin ? '<th>System</th><th>Farak</th>' : ''}<th>Kisne Gina</th><th>Remarks</th></tr>`;
  tb.innerHTML = `<tr class="lrow"><td colspan="${cols}"><span class="loader"></span></td></tr>`;
  em.style.display = 'none';
  try {
    const rows = await api('getPhysicalCounts', {
      from: document.getElementById('pc-from').value,
      to: document.getElementById('pc-to').value,
      itemName: document.getElementById('pc-item-f').value,
    });
    if (!rows.length) { tb.innerHTML = ''; em.style.display = 'block'; return; }
    tb.innerHTML = rows.map(r => {
      const dc = r.diff === 0 ? 'var(--green)' : 'var(--red)';
      return `<tr>
        <td style="color:var(--muted);font-size:12px;">${fmtD(r.date)}</td>
        <td style="color:var(--muted);font-size:12px;">${pcEsc(r.time)}</td>
        <td style="font-weight:500;">${pcEsc(r.itemName)}</td>
        <td style="font-family:var(--mono);font-weight:700;">${r.qty}</td>
        <td style="color:var(--muted);font-size:12px;">${pcEsc(r.unit) || '—'}</td>
        ${isAdmin ? `<td style="font-family:var(--mono);color:var(--muted);">${r.systemQty}</td>
        <td style="font-family:var(--mono);font-weight:700;color:${dc};">${r.diff > 0 ? '+' : ''}${r.diff}</td>` : ''}
        <td style="font-size:12px;">${pcEsc(r.by) || '—'}</td>
        <td style="font-size:12px;color:var(--muted);">${pcEsc(r.remarks) || '—'}</td>
      </tr>`;
    }).join('');
  } catch (e) {
    tb.innerHTML = `<tr><td colspan="${cols}" style="color:var(--red);font-size:12px;">Error: ${pcEsc(e.message)}</td></tr>`;
  }
}

async function savePhysicalCount() {
  const itemName = document.getElementById('pc-item').value;
  const qtyRaw   = document.getElementById('pc-qty').value.trim();
  const by       = document.getElementById('pc-by').value.trim();
  const remarks  = document.getElementById('pc-remarks').value.trim();
  if (!itemName) { toast('Item chuno', 'err'); return; }
  if (qtyRaw === '' || isNaN(Number(qtyRaw)) || Number(qtyRaw) < 0) { toast('Valid count daalo (0 ya zyada)', 'err'); return; }
  if (!by) { toast('Kisne gina — naam likho', 'err'); return; }
  if (!confirm(`${itemName}\nCount: ${qtyRaw}\nKisne gina: ${by}\n\nSave karein?`)) return;
  const btn = document.getElementById('pc-btn');
  btn.disabled = true; btn.textContent = 'Saving...';
  try {
    await api('addPhysicalCount', { itemName, qty: Number(qtyRaw), by, remarks });
    toast(`✓ ${itemName} — count save ho gaya`, 'ok');
    try { localStorage.setItem('lpx_pc_by', by); } catch (e) {}
    document.getElementById('pc-qty').value = '';
    document.getElementById('pc-remarks').value = '';
    document.getElementById('pc-item').value = '';
    loadPhysicalCounts();
  } catch (e) { toast(e.message, 'err'); }
  finally { btn.disabled = false; btn.textContent = '✓ Save'; }
}

function clearPCFilters() {
  document.getElementById('pc-from').value = '';
  document.getElementById('pc-to').value = '';
  document.getElementById('pc-item-f').value = '';
  loadPhysicalCounts();
}
