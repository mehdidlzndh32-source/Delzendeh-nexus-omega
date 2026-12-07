(() => {
  const toast = message => {
    const element = document.getElementById('toast'); element.textContent = message; element.classList.add('show');
    clearTimeout(window.__delzendehToastTimer); window.__delzendehToastTimer = setTimeout(() => element.classList.remove('show'), 3200);
  };
  const banner = document.querySelector('.demo-banner');
  const status = document.createElement('section');
  status.className = 'connection-panel';
  status.innerHTML = `<div class="connection-head"><div><b>اتصال زنده به داده‌های سازمان</b><small>Supabase Auth + RLS · فقط داده‌های مجاز سازمان</small></div><span class="connection-state" id="ownerConnectionState">دموی محلی</span></div><form class="connection-form" id="ownerLoginForm"><label>ایمیل سازمانی<input id="ownerEmail" type="email" autocomplete="username" required placeholder="you@organization.com"></label><label>گذرواژه<input id="ownerPassword" type="password" autocomplete="current-password" required minlength="8" placeholder="••••••••"></label><button class="btn primary" id="ownerLoginButton" type="submit">ورود و اتصال</button></form><div class="connection-actions"><button class="text-button" id="ownerLogout" type="button" hidden>خروج از حساب</button><span>برای فعال‌سازی، owner-config.js و migration را طبق راهنمای اجرا پیکربندی کنید.</span></div>`;
  if (banner) banner.insertAdjacentElement('afterend', status);
  const state = document.getElementById('ownerConnectionState');
  const form = document.getElementById('ownerLoginForm');
  const loginButton = document.getElementById('ownerLoginButton');
  const logoutButton = document.getElementById('ownerLogout');
  const setState = (text, connected = false) => { state.textContent = text; state.classList.toggle('connected', connected); };
  const configuration = window.DELZENDEH_CONFIG || {};
  const orgId = window.DELZENDEH_OWNER_ORG_ID;
  if (!configuration.url || !configuration.anonKey || configuration.url.includes('YOUR_PROJECT_REF') || !orgId || orgId.startsWith('00000000-')) {
    setState('پیکربندی نشده');
    form.addEventListener('submit', event => { event.preventDefault(); toast('ابتدا owner-config.js را از روی نمونه پیکربندی کنید.'); });
    return;
  }
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(configuration.url)) { setState('URL نامعتبر'); return; }

  let client, channel;
  const metricTargets = { mrr_minor: 'kpiMrr', ai_cost_minor: 'kpiCost', active_workflows: null, pending_approvals: null };
  function fa(value) { return new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 }).format(value); }
  function renderMetric(metric) {
    if (!metric) return;
    const target = metricTargets[metric.metric_key];
    if (metric.metric_key === 'mrr_minor') {
      const currency = metric.currency;
      const amount = Number(metric.value) / 100;
      document.querySelectorAll('.kpi').forEach(card => {
        if (card.querySelector('.kpi-head')?.textContent.includes('درآمد ماهانه')) {
          card.querySelector('.kpi-value').textContent = `${fa(amount)} ${currency}`;
          card.querySelector('.kpi-note').innerHTML = `داده ثبت‌شده · ${escapeHtml(metric.source)} <small>زنده</small>`;
        }
      });
    } else if (metric.metric_key === 'ai_cost_minor') {
      document.querySelectorAll('.kpi').forEach(card => {
        if (card.querySelector('.kpi-head')?.textContent.includes('هزینه سامانه هوش مصنوعی')) {
          card.querySelector('.kpi-value').textContent = `${fa(Number(metric.value) / 100)} ${metric.currency}`;
          card.querySelector('.kpi-note').innerHTML = `داده ثبت‌شده · ${escapeHtml(metric.source)} <small>زنده</small>`;
        }
      });
    } else if (metric.metric_key === 'active_workflows' || metric.metric_key === 'pending_approvals') {
      const decisionCount = document.getElementById('queueCount');
      const targetPanel = metric.metric_key === 'pending_approvals' ? decisionCount : null;
      if (targetPanel) targetPanel.textContent = `${fa(Number(metric.value))} مورد · داده زنده`;
    }
    if (target) target.dataset.live = 'true';
  }
  function escapeHtml(value) { return String(value).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c])); }
  async function ensureOwner() {
    const { data: { user }, error } = await client.auth.getUser();
    if (error || !user) throw new Error('ورود معتبر لازم است.');
    const { data: membership, error: memberError } = await client.from('organization_members').select('role').eq('organization_id', orgId).eq('user_id', user.id).maybeSingle();
    if (memberError || !membership || !['owner', 'admin'].includes(membership.role)) throw new Error('این کاربر مالک/مدیر مجاز سازمان نیست.');
  }
  async function loadMetrics() {
    const { data, error } = await client.from('owner_metric_snapshots').select('metric_key,value,currency,source,observed_at').eq('organization_id', orgId).order('observed_at', { ascending: false }).limit(200);
    if (error) throw error;
    const latest = new Map();
    for (const row of data || []) if (!latest.has(row.metric_key)) latest.set(row.metric_key, row);
    for (const metric of latest.values()) renderMetric(metric);
    setState(`متصل · ${fa(latest.size)} شاخص`, true);
  }
  async function connect() {
    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.49.1');
    client = createClient(configuration.url, configuration.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    await ensureOwner();
    await loadMetrics();
    if (channel) await client.removeChannel(channel);
    channel = client.channel(`owner-metrics-${orgId}`).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'owner_metric_snapshots', filter: `organization_id=eq.${orgId}` }, payload => { renderMetric(payload.new); setState('متصل · به‌روزرسانی شد', true); }).subscribe((event) => {
      if (event === 'CHANNEL_ERROR' || event === 'TIMED_OUT') setState('اتصال لحظه‌ای ناپایدار');
    });
    logoutButton.hidden = false;
    setState('متصل · داده سازمانی', true);
  }
  form.addEventListener('submit', async event => {
    event.preventDefault(); loginButton.disabled = true; setState('در حال اتصال…');
    try {
      if (!client) {
        const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.49.1');
        client = createClient(configuration.url, configuration.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
      }
      const { error } = await client.auth.signInWithPassword({ email: document.getElementById('ownerEmail').value.trim(), password: document.getElementById('ownerPassword').value });
      if (error) throw error;
      await connect();
      document.getElementById('ownerPassword').value = '';
      toast('اتصال موفق شد؛ فقط شاخص‌های ثبت‌شده و مجاز نمایش داده می‌شوند.');
    } catch (error) { setState('اتصال ناموفق'); toast(error?.message || 'اتصال برقرار نشد؛ تنظیمات و دسترسی را بررسی کنید.'); }
    finally { loginButton.disabled = false; }
  });
  logoutButton.addEventListener('click', async () => {
    try { if (channel) await client.removeChannel(channel); if (client) await client.auth.signOut(); }
    finally { channel = null; logoutButton.hidden = true; setState('خارج‌شده'); toast('از نشست Supabase خارج شدید.'); }
  });
  (async () => {
    try {
      const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.49.1');
      client = createClient(configuration.url, configuration.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
      const { data: { session } } = await client.auth.getSession();
      if (session) { await connect(); logoutButton.hidden = false; }
      else setState('آماده ورود');
    } catch { setState('سرویس در دسترس نیست'); }
  })();
})();
