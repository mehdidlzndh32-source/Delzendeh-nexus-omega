import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const allowedOrigins = (Deno.env.get('ALLOWED_ORIGINS') ?? '').split(',').map(value => value.trim()).filter(Boolean);
const commonHeaders = { 'Vary': 'Origin', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'GET, OPTIONS' };
function response(body: unknown, status: number, origin: string | null) {
  const headers = new Headers({ ...commonHeaders, 'Content-Type': 'application/json; charset=utf-8' });
  if (origin && allowedOrigins.includes(origin)) headers.set('Access-Control-Allow-Origin', origin);
  return new Response(JSON.stringify(body), { status, headers });
}
function validUuid(value: string | null): value is string {
  return !!value && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

Deno.serve(async request => {
  const origin = request.headers.get('origin');
  if (request.method === 'OPTIONS') {
    if (origin && !allowedOrigins.includes(origin)) return new Response(null, { status: 403, headers: commonHeaders });
    return new Response(null, { status: 204, headers: { ...commonHeaders, ...(origin ? { 'Access-Control-Allow-Origin': origin } : {}) } });
  }
  if (request.method !== 'GET') return response({ error: 'method_not_allowed' }, 405, origin);
  if (origin && !allowedOrigins.includes(origin)) return response({ error: 'origin_not_allowed' }, 403, origin);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const wpBase = Deno.env.get('WP_BASE_URL');
  const wpUsername = Deno.env.get('WP_USERNAME');
  const wpPassword = Deno.env.get('WP_APP_PASSWORD');
  const authorization = request.headers.get('Authorization');
  if (!supabaseUrl || !anonKey || !wpBase || !wpUsername || !wpPassword || !authorization) {
    return response({ error: 'integration_not_configured_or_unauthorized' }, 503, origin);
  }

  try {
    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user) return response({ error: 'unauthorized' }, 401, origin);

    const url = new URL(request.url);
    const organizationId = url.searchParams.get('organization_id');
    if (!validUuid(organizationId)) return response({ error: 'invalid_organization_id' }, 400, origin);
    const { data: membership, error: membershipError } = await userClient.from('organization_members')
      .select('role').eq('organization_id', organizationId).eq('user_id', userData.user.id).maybeSingle();
    if (membershipError || !membership || !['owner', 'admin', 'operator', 'viewer', 'auditor'].includes(membership.role)) {
      return response({ error: 'organization_access_denied' }, 403, origin);
    }

    const resource = url.searchParams.get('resource') ?? 'posts';
    const resources = new Set(['posts', 'pages', 'categories']);
    if (!resources.has(resource)) return response({ error: 'resource_not_allowed' }, 400, origin);
    const pageRaw = Number(url.searchParams.get('page') ?? '1');
    const perPageRaw = Number(url.searchParams.get('per_page') ?? '10');
    if (!Number.isInteger(pageRaw) || pageRaw < 1 || pageRaw > 10000 || !Number.isInteger(perPageRaw) || perPageRaw < 1 || perPageRaw > 50) {
      return response({ error: 'invalid_pagination' }, 400, origin);
    }

    const base = new URL(wpBase);
    if (base.protocol !== 'https:' || base.username || base.password) return response({ error: 'wordpress_url_must_be_https' }, 500, origin);
    const endpoint = new URL(`/wp-json/wp/v2/${resource}`, base.origin);
    endpoint.searchParams.set('page', String(pageRaw));
    endpoint.searchParams.set('per_page', String(perPageRaw));
    endpoint.searchParams.set('_fields', 'id,date,slug,status,link,title,excerpt');
    const search = url.searchParams.get('search')?.trim();
    if (search) endpoint.searchParams.set('search', search.slice(0, 100));

    const credentials = btoa(`${wpUsername}:${wpPassword.replaceAll(' ', '')}`);
    const wpResponse = await fetch(endpoint, { method: 'GET', headers: { Authorization: `Basic ${credentials}`, Accept: 'application/json' }, signal: AbortSignal.timeout(12000), redirect: 'error' });
    const contentType = wpResponse.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) return response({ error: 'invalid_wordpress_response' }, 502, origin);
    const payload = await wpResponse.json();
    if (!wpResponse.ok) return response({ error: 'wordpress_request_failed', status: wpResponse.status }, 502, origin);
    return response({ data: payload, page: pageRaw, per_page: perPageRaw, total: wpResponse.headers.get('x-wp-total'), total_pages: wpResponse.headers.get('x-wp-totalpages') }, 200, origin);
  } catch (error) {
    console.error('wp-proxy failed', error instanceof Error ? error.message : 'unknown error');
    return response({ error: 'integration_unavailable' }, 502, origin);
  }
});
