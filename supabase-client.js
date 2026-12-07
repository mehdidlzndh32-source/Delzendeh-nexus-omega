// Optional browser adapter. Load Supabase JS v2 first and set window.DELZENDEH_CONFIG
// with the project URL and publishable/anon key. Never put a service-role key here.
(function (global) {
  const config = global.DELZENDEH_CONFIG || {};
  let client;
  function getClient() {
    if (client) return client;
    if (!global.supabase?.createClient) throw new Error('Supabase JS SDK is not loaded.');
    if (!config.url || !config.anonKey) throw new Error('Configure DELZENDEH_CONFIG.url and anonKey first.');
    client = global.supabase.createClient(config.url, config.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    return client;
  }
  async function activeOrganizationId() {
    const value = global.localStorage.getItem('delzendeh-active-organization');
    if (!value) throw new Error('ابتدا شناسه سازمان فعال را تنظیم کنید.');
    return value;
  }
  async function listWorkflows() {
    const db = getClient();
    const organizationId = await activeOrganizationId();
    const { data, error } = await db.from('workflows').select('id,organization_id,sector,name,description,definition,status,created_at,updated_at').eq('organization_id', organizationId).order('updated_at', { ascending: false });
    if (error) throw error;
    return data;
  }
  async function createWorkflow({ organizationId, sector, name, description = '', definition = {} }) {
    const db = getClient();
    const { data: { user }, error: authError } = await db.auth.getUser();
    if (authError || !user) throw new Error('برای ثبت گردش‌کار باید وارد حساب شوید.');
    const { data, error } = await db.from('workflows').insert({ organization_id: organizationId || await activeOrganizationId(), sector, name, description, definition, created_by: user.id, updated_by: user.id }).select().single();
    if (error) throw error;
    await db.rpc('append_workflow_audit', { p_organization_id: data.organization_id, p_action: 'workflow.created', p_entity_id: data.id, p_details: { sector } });
    return data;
  }
  async function updateWorkflow(id, patch) {
    const db = getClient();
    const { data: { user }, error: authError } = await db.auth.getUser();
    if (authError || !user) throw new Error('برای ویرایش باید وارد حساب شوید.');
    const allowed = {};
    for (const key of ['name', 'description', 'definition', 'status']) if (Object.hasOwn(patch, key)) allowed[key] = patch[key];
    const { data, error } = await db.from('workflows').update({ ...allowed, updated_by: user.id }).eq('id', id).select().single();
    if (error) throw error;
    await db.rpc('append_workflow_audit', { p_organization_id: data.organization_id, p_action: 'workflow.updated', p_entity_id: data.id, p_details: { fields: Object.keys(allowed) } });
    return data;
  }
  async function createOrganization(name) {
    const { data, error } = await getClient().rpc('create_organization', { p_name: name });
    if (error) throw error;
    global.localStorage.setItem('delzendeh-active-organization', data);
    return data;
  }
  async function wordpress({ resource = 'posts', page = 1, perPage = 10, search = '' } = {}) {
    const db = getClient();
    const { data: { session }, error } = await db.auth.getSession();
    if (error || !session) throw new Error('برای اتصال WordPress باید وارد حساب شوید.');
    const organizationId = await activeOrganizationId();
    const params = new URLSearchParams({ organization_id: organizationId, resource, page: String(page), per_page: String(perPage) });
    if (search) params.set('search', search);
    const result = await fetch(`${config.url}/functions/v1/wp-proxy?${params}`, { headers: { Authorization: `Bearer ${session.access_token}`, apikey: config.anonKey } });
    const payload = await result.json();
    if (!result.ok) throw new Error(payload.error || 'WordPress integration failed');
    return payload;
  }
  global.DelzendehData = { getClient, listWorkflows, createWorkflow, updateWorkflow, createOrganization, wordpress };
})(window);
