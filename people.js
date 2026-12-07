(() => {
  const $ = (selector) => document.querySelector(selector);
  const toast = $('#toast'); let toastTimer, supabase, currentUser, orgRoles = [];
  function notify(message) { toast.textContent = message; toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 3200); }
  function escapeHtml(value) { return String(value).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c])); }
  const fa = new Intl.NumberFormat('fa-IR');
  const statusText = { pending:'در انتظار بررسی', in_review:'در حال بررسی', approved:'تأیید اولیه', rejected:'رد شده', withdrawn:'لغوشده' };
  function setConnected(text, connected=false) { $('#connectionStatus').textContent = text; $('#connectionStatus').classList.toggle('connected', connected); }
  async function connectClient() {
    const config = window.DELZENDEH_CONFIG || {};
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(config.url || '') || !config.anonKey || config.url.includes('YOUR_PROJECT_REF')) throw new Error('پیکربندی عمومی Supabase را در owner-config.js تنظیم کنید.');
    if (!supabase) { const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.49.1'); supabase = createClient(config.url, config.anonKey, { auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true} }); }
    return supabase;
  }
  async function loadOrganizations() {
    const { data: { user }, error } = await supabase.auth.getUser(); if(error || !user) throw new Error('ابتدا وارد شوید.'); currentUser=user;
    const { data, error: membershipError } = await supabase.from('organization_members').select('organization_id,role,organizations(name)').eq('user_id',user.id);
    if(membershipError) throw membershipError;
    orgRoles=data||[];
    const select=$('#organization');
    select.innerHTML=orgRoles.length?orgRoles.map(item=>`<option value="${escapeHtml(item.organization_id)}">${escapeHtml(item.organizations?.name||item.organization_id)} · ${escapeHtml(item.role)}</option>`).join(''):'<option value="">عضویت سازمان�� پیدا نشد</option>';
    select.disabled=!orgRoles.length;
    $('#displayName').value=user.user_metadata?.full_name||user.user_metadata?.name||'';
    $('#submitApplication').disabled=!orgRoles.length;
    const admin=orgRoles.some(item=>['owner','admin'].includes(item.role));
    $('#reviewPanel').hidden=!admin;
    await loadApplications();
  }
  function selectedRole() { return orgRoles.find(item=>item.organization_id===$('#organization').value)?.role; }
  async function loadApplications() {
    const organizationId=$('#organization').value; if(!organizationId) return;
    const { data: own, error } = await supabase.from('contributor_applications').select('id,display_name,contributor_type,expertise,region,status,created_at,review_note').eq('organization_id',organizationId).eq('user_id',currentUser.id).order('created_at',{ascending:false});
    if(error) throw error;
    $('#myApplications').innerHTML=own?.length?own.map(row=>`<article class="application-row"><div><b>${escapeHtml(row.display_name)} · ${escapeHtml(row.contributor_type)}</b><small>${escapeHtml((row.expertise||[]).join('، '))}</small></div><span class="pill ${escapeHtml(row.status)}">${statusText[row.status]||escapeHtml(row.status)}</span><small class="meta">${escapeHtml(new Date(row.created_at).toLocaleDateString('fa-IR'))}${row.review_note?` · ${escapeHtml(row.review_note)}`:''}</small></article>`).join(''):'<div class="empty">درخواستی برای این سازمان ثبت نشده است.</div>';
    if(!['owner','admin'].includes(selectedRole())) return;
    const { data: queue, error: queueError } = await supabase.from('contributor_applications').select('id,user_id,display_name,contributor_type,expertise,credentials_summary,public_profile_url,region,status,created_at').eq('organization_id',organizationId).order('created_at',{ascending:false}).limit(100);
    if(queueError) throw queueError;
    const filtered=(queue||[]).filter(row=>row.user_id!==currentUser.id);
    $('#reviewApplications').innerHTML=filtered.length?filtered.map(row=>`<article class="application-row"><div><b>${escapeHtml(row.display_name)} · ${escapeHtml(row.contributor_type)}</b><small>${escapeHtml((row.expertise||[]).join('، '))} · ${escapeHtml(row.region||'منطقه ثبت نشده')}</small><small>${escapeHtml(row.credentials_summary)}</small>${row.public_profile_url?`<small><a target="_blank" rel="noopener noreferrer" href="${escapeHtml(row.public_profile_url)}">نمایش پیوند عمومی</a></small>`:''}</div><span class="pill ${escapeHtml(row.status)}">${statusText[row.status]||escapeHtml(row.status)}</span><small class="meta">${escapeHtml(new Date(row.created_at).toLocaleDateString('fa-IR'))}</small>${['pending','in_review'].includes(row.status)?`<div class="review-actions"><button data-decision="in_review" data-id="${escapeHtml(row.id)}">شروع بررسی</button><button data-decision="approved" data-id="${escapeHtml(row.id)}">تأیید اولیه</button><button data-decision="rejected" data-id="${escapeHtml(row.id)}">رد مستدل</button></div>`:''}</article>`).join(''):'<div class="empty">درخواست دیگری برای بررسی وجود ندارد.</div>';
    $('#reviewApplications').querySelectorAll('[data-decision]').forEach(button=>button.addEventListener('click',()=>review(button.dataset.id,button.dataset.decision)));
  }
  async function review(id,decision) {
    const rationale=window.prompt(decision==='approved'?'توضیح بررسی و محدودیت‌های تأیید اولیه:':'دلیل تصمیم برای ثبت داخلی:');
    if(rationale===null || rationale.trim().length<5){notify('برای ثبت تصمیم، توضیح حداقل ۵ نویسه‌ای لازم است.');return;}
    const { error }=await supabase.from('contributor_applications').update({status:decision,reviewed_by:currentUser.id,reviewed_at:new Date().toISOString(),review_note:rationale.trim()}).eq('id',id).eq('organization_id',$('#organization').value);
    if(error){notify(error.message);return;}
    const { error: auditError }=await supabase.from('contributor_decisions').insert({organization_id:$('#organization').value,application_id:id,reviewer_id:currentUser.id,decision,rationale:rationale.trim()});
    if(auditError){notify(`وضعیت به‌روز شد، اما ثبت تاریخچه تصمیم ناموفق بود: ${auditError.message}`);return;}
    notify('تصمیم انسانی و توضیح آن ثبت شد؛ نقش یا دسترسی اعطا نشده است.'); await loadApplications();
  }
  $('#loginForm').addEventListener('submit',async event=>{event.preventDefault();const button=$('#loginButton');button.disabled=true;setConnected('در حال ورود…');try{await connectClient();const {error}=await supabase.auth.signInWithPassword({email:$('#email').value.trim(),password:$('#password').value});if(error)throw error;$('#password').value='';$('#logout').hidden=false;$('#organization').disabled=false;$('#refreshApplications').disabled=false;await loadOrganizations();setConnected('متصل · احراز هویت‌شده',true);notify('ورود موفق؛ دسترسی‌ها بر اساس عضویت سازمان بررسی شد.');}catch(error){setConnected('اتصال ناموفق');notify(error.message||'ورود انجام نشد.');}finally{button.disabled=false;}});
  $('#applicationForm').addEventListener('submit',async event=>{event.preventDefault();if(!currentUser){notify('ابتدا وارد حساب سازمانی شوید.');return;}const button=$('#submitApplication');button.disabled=true;try{const expertise=$('#expertise').value.split(/[,،]/).map(value=>value.trim()).filter(Boolean).slice(0,20);const url=$('#profileUrl').value.trim()||null;if(url&&!url.startsWith('https://'))throw new Error('پیوند رزومه باید HTTPS باشد.');const {error}=await supabase.from('contributor_applications').insert({organization_id:$('#organization').value,user_id:currentUser.id,display_name:$('#displayName').value.trim(),contributor_type:$('#contributorType').value,expertise,credentials_summary:$('#credentials').value.trim(),public_profile_url:url,region:null,status:'pending'});if(error)throw error;notify('درخواست برای بررسی انسانی ثبت شد.');$('#credentials').value='';$('#expertise').value='';$('#profileUrl').value='';$('#consent').checked=false;await loadApplications();}catch(error){notify(error.message||'ثبت درخواست انجام نشد.');}finally{button.disabled=false;}});
  $('#organization').addEventListener('change',()=>loadApplications().catch(error=>notify(error.message)));
  $('#refreshApplications').addEventListener('click',()=>loadApplications().then(()=>notify('فهرست به‌روزرسانی شد.')).catch(error=>notify(error.message)));
  $('#logout').addEventListener('click',async()=>{if(supabase)await supabase.auth.signOut();currentUser=null;orgRoles=[];$('#logout').hidden=true;$('#organization').innerHTML='<option value="">ابتدا وارد شوید</option>';$('#organization').disabled=true;$('#submitApplication').disabled=true;$('#refreshApplications').disabled=true;$('#reviewPanel').hidden=true;$('#myApplications').innerHTML='<div class="empty">برای مشاهده درخواست‌ها وارد شوید.</div>';setConnected('خارج‌شده');notify('از حساب خارج شدید.');});
  (async()=>{try{await connectClient();const {data:{session}}=await supabase.auth.getSession();if(session){$('#logout').hidden=false;$('#refreshApplications').disabled=false;await loadOrganizations();setConnected('متصل · نشست بازیابی شد',true);}else setConnected('آماده ورود');}catch{setConnected('پیکربندی نشده');}})();
})();
