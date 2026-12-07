(() => {
  const toast = document.getElementById('toast');
  let toastTimer;
  function notify(message) {
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
  }
  const sidebar = document.getElementById('sidebar');
  document.getElementById('menuToggle').addEventListener('click', () => sidebar.classList.toggle('open'));
  document.querySelectorAll('.nav a').forEach(link => link.addEventListener('click', () => sidebar.classList.remove('open')));
  document.getElementById('notification').addEventListener('click', () => notify('اعلان زنده‌ای متصل نیست؛ این صفحه در حالت نمونه است.'));
  document.getElementById('refresh').addEventListener('click', () => notify('برای داده واقعی، اتصال Supabase را در پنل زنده پیکربندی کنید.'));
  document.getElementById('briefButton').addEventListener('click', () => notify('خلاصه فعلی متن نمونه است؛ سرویس LLM پیکربندی نشده.'));
  document.getElementById('explainButton').addEventListener('click', () => notify('منبع پیش‌فرض: داده‌های نمونه ثابت؛ برای نماهای زنده منبع و زمان دریافت نمایش داده می‌شود.'));

  // 2D fallback for devices without WebGL or when the optional 3D module cannot load.
  const canvas = document.getElementById('networkCanvas');
  const context = canvas.getContext('2d');
  const scene = document.getElementById('twinScene');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const nodes = [
    { x: .20, y: .27, color: '#00e5a0', phase: .2 }, { x: .79, y: .28, color: '#9a81ff', phase: 1.8 },
    { x: .23, y: .75, color: '#f0b857', phase: 3.2 }, { x: .78, y: .72, color: '#00e5a0', phase: 4.5 },
    { x: .50, y: .20, color: '#77a9ff', phase: 2.4 }, { x: .51, y: .81, color: '#9a81ff', phase: 5.3 }
  ];
  let width = 0, height = 0, frame = 0, stopped = reducedMotion.matches;
  function resize() {
    const rect = scene.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width; height = rect.height;
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(performance.now());
  }
  function draw(now) {
    if (!context || !width || !height) return;
    context.clearRect(0, 0, width, height);
    const t = now * .00035;
    const points = nodes.map(n => ({ x: n.x * width, y: n.y * height, color: n.color, phase: n.phase }));
    const cx = width / 2, cy = height / 2;
    points.forEach(p => {
      context.beginPath(); context.moveTo(cx, cy); context.lineTo(p.x, p.y);
      context.strokeStyle = '#7785a044'; context.lineWidth = 1; context.stroke();
      const pulse = stopped ? 0 : (t + p.phase) % 1;
      context.beginPath(); context.arc(cx + (p.x - cx) * pulse, cy + (p.y - cy) * pulse, 2.2, 0, Math.PI * 2);
      context.fillStyle = p.color; context.fill();
      const glow = stopped ? 0 : Math.sin(t * 3 + p.phase) * 1.1;
      context.beginPath(); context.arc(p.x, p.y, 3.7 + glow, 0, Math.PI * 2);
      context.fillStyle = p.color; context.shadowColor = p.color; context.shadowBlur = 12; context.fill(); context.shadowBlur = 0;
    });
    if (!stopped && !document.hidden && !scene.classList.contains('webgl-ready')) frame = requestAnimationFrame(draw);
  }
  const observer = new ResizeObserver(resize); observer.observe(scene); resize();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !stopped && !scene.classList.contains('webgl-ready')) { cancelAnimationFrame(frame); frame = requestAnimationFrame(draw); } });
  document.getElementById('toggleMotion').addEventListener('click', event => {
    stopped = !stopped;
    event.currentTarget.setAttribute('aria-pressed', String(stopped));
    event.currentTarget.textContent = stopped ? '▶ ادامه حرکت' : 'Ⅱ توقف حرکت';
    cancelAnimationFrame(frame); draw(performance.now());
    window.dispatchEvent(new CustomEvent('delzendeh-motion', { detail: { stopped } }));
    if (!stopped && !scene.classList.contains('webgl-ready')) frame = requestAnimationFrame(draw);
  });
  document.getElementById('toggle2d').addEventListener('click', event => {
    const flat = scene.classList.toggle('is-flat');
    event.currentTarget.setAttribute('aria-pressed', String(flat));
    event.currentTarget.textContent = flat ? '◉ نمای گراف' : '◉ نمای ساده';
    window.dispatchEvent(new CustomEvent('delzendeh-flat-view', { detail: { flat } }));
    notify(flat ? 'نمای ساده فعال شد.' : 'نمای سه‌بعدی مفهومی فعال شد.');
  });

  const persian = new Intl.NumberFormat('fa-IR');
  const bars = document.getElementById('forecastBars');
  function renderForecast(increment) {
    const values = Array.from({ length: 12 }, (_, i) => 22 + i * 2.1 + increment * (i + 1) * .55);
    const max = Math.max(...values);
    bars.innerHTML = values.map((value, i) => `<div class="bar" style="height:${Math.round(value / max * 88)}%" title="ماه ${i + 1}: شاخص فرضی ${Math.round(value)}" aria-label="ماه ${i + 1}: شاخص فرضی ${Math.round(value)}"><span>${i === 0 || i === 5 || i === 11 ? persian.format(Math.round(value)) : ''}</span></div>`).join('');
    document.getElementById('forecastLabel').textContent = increment ? `شاخص +${persian.format(increment)}٪` : '$۲۴٫۹ هزار';
  }
  renderForecast(0);
  document.getElementById('scenario').addEventListener('change', event => {
    renderForecast(Number(event.target.value));
    notify('سناریوی فرضی محاسبه شد؛ این برآورد مالی واقعی نیست.');
  });

  const decisionKey = 'delzendeh-owner-demo-decisions-v1';
  const seed = [
    { title: 'بررسی پیشنهاد محتوای آموزشی', detail: 'حوزه آموزش · منبع و مجوز انتشار باید بررسی شود.', risk: 'ریسک متوسط' },
    { title: 'بازبینی سناریوی قیمت‌گذاری', detail: 'حوزه تجاری · فرضیات هزینه و بازار تأیید نشده‌اند.', risk: 'ریسک متوسط' },
    { title: 'ارزیابی اتصال WordPress', detail: 'فقط طرح بررسی اتصال؛ هیچ دسترسی یا تغییری اعمال نمی‌شود.', risk: 'ریسک پایین' }
  ];
  let decisions;
  try { decisions = JSON.parse(localStorage.getItem(decisionKey) || 'null'); if (!Array.isArray(decisions)) decisions = seed; }
  catch { decisions = seed; }
  const decisionList = document.getElementById('decisionList');
  function escapeHtml(value) { return String(value).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c])); }
  function renderDecisions() {
    document.getElementById('queueCount').textContent = `${persian.format(decisions.length)} مورد`;
    if (!decisions.length) { decisionList.innerHTML = '<div class="empty">صف نمونه خالی است؛ هیچ اقدام بیرونی انجام نشده.</div>'; return; }
    decisionList.innerHTML = decisions.map((item, index) => `<article class="decision"><div><div class="decision-title">${escapeHtml(item.title)}</div><div class="decision-desc">${escapeHtml(item.detail)}</div></div><span class="decision-risk">${escapeHtml(item.risk)}</span><div class="decision-actions"><button class="approve" data-review="${index}">تأیید برای بررسی</button><button data-dismiss="${index}">رد نمونه</button></div></article>`).join('');
    decisionList.querySelectorAll('[data-review]').forEach(button => button.addEventListener('click', () => decide(Number(button.dataset.review), 'تأیید نمایشی ثبت شد؛ هیچ کار یا انتشار واقعی انجام نشد.')));
    decisionList.querySelectorAll('[data-dismiss]').forEach(button => button.addEventListener('click', () => decide(Number(button.dataset.dismiss), 'مورد نمونه از صف محلی کنار گذاشته شد.')));
  }
  function decide(index, message) {
    decisions.splice(index, 1);
    try { localStorage.setItem(decisionKey, JSON.stringify(decisions)); } catch { /* local demo */ }
    renderDecisions(); notify(message);
  }
  renderDecisions();

  const styles = document.createElement('link'); styles.rel = 'stylesheet'; styles.href = 'owner-enhancements.css'; document.head.appendChild(styles);
  function loadScript(src, callback) { const script = document.createElement('script'); script.src = src; script.onload = callback || (() => {}); script.onerror = () => notify(`بارگذاری ${src} ممکن نشد؛ حالت نمونه ادامه دارد.`); document.head.appendChild(script); }
  loadScript('owner-3d.js');
  loadScript('owner-config.js', () => loadScript('owner-live.js'));
})();
