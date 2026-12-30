/* Delzendeh Omni Assistant — floating organizational AI widget.
 * Config (optional): window.DELZENDEH_ASSISTANT_CONFIG = {
 *   endpoint: 'https://your-backend.example/v1/chat/completions', // OpenAI-compatible
 *   apiKey: '', model: 'gpt-4o-mini', systemPrompt: '...'
 * };
 * Without an endpoint the widget runs in offline demo mode.
 */
(function () {
  if (window.__dzaLoaded) return; window.__dzaLoaded = true;
  const cfg = Object.assign({ endpoint: '', apiKey: '', model: '', systemPrompt: 'تو دستیار هوش مصنوعی همه‌کاره سازمان دلزنده هستی. پاسخ‌ها را کوتاه، دقیق و قابل کپی بده.' }, window.DELZENDEH_ASSISTANT_CONFIG || {});
  const KEY = 'delzendeh.assistant.v1';
  const state = Object.assign({ x: null, y: null, size: 56, opacity: 1, w: 380, h: 520 }, JSON.parse(localStorage.getItem(KEY) || '{}'));
  const save = () => localStorage.setItem(KEY, JSON.stringify(state));
  const history = []; let pendingShot = null;

  const root = document.createElement('div'); root.className = 'dza-root';
  root.style.setProperty('--dza-size', state.size + 'px');
  root.style.setProperty('--dza-opacity', state.opacity);
  const orb = document.createElement('div'); orb.className = 'dza-orb'; orb.title = 'دستیار دلزنده — کلیک: چت، دوبار کلیک: خواندن صفحه';
  orb.innerHTML = '<span></span><span></span><span></span><i class="dza-pulse"></i>';
  const panel = document.createElement('div'); panel.className = 'dza-panel'; panel.hidden = true;
  panel.style.width = state.w + 'px'; panel.style.height = state.h + 'px';
  panel.innerHTML = `
    <div class="dza-head" data-drag>
      <div class="dza-grow"><b>دستیار هوش مصنوعی دلزنده</b><small>${cfg.endpoint ? 'متصل به سرویس' : 'حالت نمایشی (بدون سرویس)'}</small></div>
      <button class="dza-iconbtn" data-act="settings" title="تنظیمات">⚙</button>
      <button class="dza-iconbtn" data-act="clear" title="پاک‌سازی گفتگو">✕</button>
    </div>
    <div class="dza-settings" hidden>
      <span>اندازه</span><input type="range" min="44" max="96" value="${state.size}" data-set="size">
      <span>شفافیت</span><input type="range" min="30" max="100" value="${Math.round(state.opacity * 100)}" data-set="opacity">
    </div>
    <div class="dza-log"></div>
    <div class="dza-actions">
      <button class="dza-chip" data-act="shot">خواندن صفحه (اسکرین‌شات)</button>
      <button class="dza-chip" data-act="page">متن این صفحه</button>
      <button class="dza-chip" data-act="summarize">تحلیل سریع</button>
    </div>
    <form class="dza-form"><input placeholder="سوال یا ماموریت خود را بنویسید…"><button type="submit">ارسال</button></form>
    <div class="dza-resize" title="تغییر اندازه"></div>`;
  root.append(orb, panel); document.body.appendChild(root);

  // position
  const place = () => {
    if (state.x == null) state.x = window.innerWidth - state.size - 28;
    if (state.y == null) state.y = window.innerHeight - state.size - 28;
    state.x = Math.max(4, Math.min(state.x, window.innerWidth - state.size - 4));
    state.y = Math.max(4, Math.min(state.y, window.innerHeight - state.size - 4));
    root.style.left = state.x + 'px'; root.style.top = state.y + 'px';
  };
  place(); window.addEventListener('resize', place);

  const log = panel.querySelector('.dza-log');
  const addMsg = (role, text, img) => {
    const m = document.createElement('div'); m.className = 'dza-msg ' + role; m.textContent = text;
    if (img) { const i = document.createElement('img'); i.src = img; m.appendChild(i); }
    if (role === 'bot') {
      const c = document.createElement('button'); c.className = 'dza-iconbtn dza-copy'; c.textContent = '⧉'; c.title = 'کپی';
      c.onclick = () => navigator.clipboard.writeText(text).then(() => { c.textContent = '✓'; setTimeout(() => c.textContent = '⧉', 1200); });
      m.appendChild(c);
    }
    log.appendChild(m); log.scrollTop = log.scrollHeight; return m;
  };

  // orb drag / click / dblclick
  let sx = 0, sy = 0, ox = 0, oy = 0, moved = false, dragging = false;
  orb.addEventListener('pointerdown', e => { dragging = true; moved = false; sx = e.clientX; sy = e.clientY; ox = state.x; oy = state.y; orb.classList.add('dragging'); orb.setPointerCapture(e.pointerId); });
  orb.addEventListener('pointermove', e => { if (!dragging) return; const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.abs(dx) + Math.abs(dy) > 4) moved = true; if (moved) { state.x = ox + dx; state.y = oy + dy; place(); } });
  orb.addEventListener('pointerup', () => { if (!dragging) return; dragging = false; orb.classList.remove('dragging'); if (moved) save(); else togglePanel(); });
  orb.addEventListener('dblclick', e => { e.preventDefault(); readScreen(); });
  orb.addEventListener('wheel', e => { e.preventDefault(); state.opacity = Math.max(.3, Math.min(1, state.opacity + (e.deltaY < 0 ? .05 : -.05))); root.style.setProperty('--dza-opacity', state.opacity); save(); }, { passive: false });

  // panel header drag
  const head = panel.querySelector('[data-drag]');
  let pd = null;
  head.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; pd = { sx: e.clientX, sy: e.clientY, x: parseFloat(root.style.left), y: parseFloat(root.style.top) }; head.setPointerCapture(e.pointerId); });
  head.addEventListener('pointermove', e => { if (!pd) return; state.x = pd.x + (e.clientX - pd.sx); state.y = pd.y + (e.clientY - pd.sy); place(); });
  head.addEventListener('pointerup', () => { if (pd) { pd = null; save(); } });

  // panel resize
  const rh = panel.querySelector('.dza-resize'); let rd = null;
  rh.addEventListener('pointerdown', e => { rd = { sx: e.clientX, sy: e.clientY, w: panel.offsetWidth, h: panel.offsetHeight }; rh.setPointerCapture(e.pointerId); e.stopPropagation(); });
  rh.addEventListener('pointermove', e => { if (!rd) return; state.w = Math.max(300, rd.w + (rd.sx - e.clientX)); state.h = Math.max(360, rd.h + (e.clientY - rd.sy)); panel.style.width = state.w + 'px'; panel.style.height = state.h + 'px'; });
  rh.addEventListener('pointerup', () => { if (rd) { rd = null; save(); } });

  function togglePanel(force) {
    const open = force !== undefined ? force : panel.hidden;
    panel.hidden = !open;
    if (open) {
      const pr = panel.getBoundingClientRect();
      const wantLeft = state.x + state.size + 12 + state.w > window.innerWidth ? state.x - state.w - 12 : state.x + state.size + 12;
      panel.style.left = Math.max(8, Math.min(wantLeft, window.innerWidth - panel.offsetWidth - 8)) - parseFloat(root.style.left) + 'px';
      const top = Math.max(8, Math.min(state.y, window.innerHeight - state.h - 8)) - parseFloat(root.style.top) + 'px';
      panel.style.top = top + 'px';
      if (!log.children.length) addMsg('bot', 'سلام. من دستیار همه‌کاره دلزنده هستم. بنویسید چه کاری انجام دهم، یا با دوبار کلیک روی دایره، صفحه را برایم بخوانید.');
    }
  }

  panel.querySelector('.dza-settings').addEventListener('input', e => {
    const k = e.target.dataset.set; if (!k) return;
    if (k === 'size') { state.size = +e.target.value; root.style.setProperty('--dza-size', state.size + 'px'); }
    if (k === 'opacity') { state.opacity = +e.target.value / 100; root.style.setProperty('--dza-opacity', state.opacity); }
    save();
  });
  panel.addEventListener('click', e => {
    const act = e.target.dataset && e.target.dataset.act; if (!act) return;
    if (act === 'settings') panel.querySelector('.dza-settings').hidden ^= 1;
    if (act === 'clear') { log.innerHTML = ''; history.length = 0; addMsg('system', 'گفتگو پاک شد.'); }
    if (act === 'shot') readScreen();
    if (act === 'page') { const t = (document.body.innerText || '').trim().slice(0, 4000); pendingShot = null; ask('خلاصه و تحلیل این متن صفحه:\n' + t); }
    if (act === 'summarize') { if (history.length) ask('جمع‌بندی و پیشنهاد قدم بعدی بده.'); else addMsg('system', 'هنوز گفتگویی نیست.'); }
  });

  async function readScreen() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) { addMsg('system', 'مرورگر شما از خواندن صفحه پشتیبانی نمی‌کند.'); return; }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const v = document.createElement('video'); v.srcObject = stream; await v.play();
      await new Promise(r => setTimeout(r, 350));
      const c = document.createElement('canvas'); c.width = Math.min(1280, v.videoWidth); c.height = Math.round(c.width * v.videoHeight / v.videoWidth);
      c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
      stream.getTracks().forEach(t => t.stop());
      pendingShot = c.toDataURL('image/jpeg', .8);
      addMsg('system', 'تصویر صفحه گرفته شد.'); togglePanel(true);
      ask('این تصویر صفحه را تحلیل کن و بهترین راهنمایی را بده.');
    } catch (err) { addMsg('system', 'گرفتن تصویر لغو یا ناموفق بود.'); }
  }

  async function ask(text) {
    addMsg('user', text, pendingShot); history.push({ role: 'user', content: text }); const shot = pendingShot; pendingShot = null;
    const btn = panel.querySelector('.dza-form button'); btn.disabled = true;
    try {
      if (!cfg.endpoint) {
        await new Promise(r => setTimeout(r, 250));
        addMsg('bot', 'حالت نمایشی است و هنوز سرویس هوش مصنوعی متصل نشده. برای اتصال، در فایل assistant-config.js آدرس endpoint و کلید را تنظیم کنید.' + (shot ? '\n(تصویر صفحه آماده ضمیمه شدن به درخواست است.)' : ''));
        return;
      }
      const body = { model: cfg.model || undefined, messages: [{ role: 'system', content: cfg.systemPrompt }].concat(history.map(m => m.role === 'user' && m === history[history.length - 1] && shot ? { role: 'user', content: [{ type: 'text', text: m.content }, { type: 'image_url', image_url: { url: shot } }] } : m)) };
      const res = await fetch(cfg.endpoint, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, cfg.apiKey ? { Authorization: 'Bearer ' + cfg.apiKey } : {}), body: JSON.stringify(body) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const out = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || data.reply || 'پاسخی دریافت نشد.';
      history.push({ role: 'assistant', content: out }); addMsg('bot', out);
    } catch (err) { addMsg('system', 'خطا در ارتباط با سرویس: ' + err.message); }
    finally { btn.disabled = false; }
  }

  panel.querySelector('.dza-form').addEventListener('submit', e => { e.preventDefault(); const i = e.target.querySelector('input'); const t = i.value.trim(); if (!t) return; i.value = ''; togglePanel(true); ask(t); });
})();
