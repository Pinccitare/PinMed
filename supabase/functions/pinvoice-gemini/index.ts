// Supabase Edge Function: pinvoice-gemini
// Proxy seguro para a API do Gemini (sem expor a GEMINI_API_KEY no navegador).
// Configure o secret no projeto Supabase do PinMed:
//   supabase secrets set GEMINI_API_KEY="SUA_CHAVE_AQUI"
//   supabase secrets set PINVOICE_EMAILS="medico1@exemplo.com,medico2@exemplo.com"
// Deploy:
//   supabase functions deploy pinvoice-gemini

const MAX_BODY_BYTES = 12 * 1024 * 1024; // áudio curto em base64

const ALLOWED_ORIGINS = new Set([
  'https://pinccitare.github.io',
]);

function isAllowedOrigin(origin: string): boolean {
  if (ALLOWED_ORIGINS.has(origin)) return true;
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
}

function corsHeaders(req: Request): Record<string, string> {
  const origin = (req.headers.get('Origin') || '').trim();
  const allowOrigin = origin && isAllowedOrigin(origin) ? origin : 'https://pinccitare.github.io';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

const ALLOWED_MODELS = new Set([
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.6-flash',
  'gemini-3.5-flash',
]);

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
}

// Quem pode usar a IA: e-mail confirmado e listado no secret PINVOICE_EMAILS, ou conta marcada com
// app_metadata.beta_ia = true. Nunca use o nome ou o user_metadata: o próprio usuário escreve esses
// campos no cadastro, então qualquer pessoa poderia se passar pela conta autorizada.
function isAllowedBetaUser(user: Record<string, unknown> | null): boolean {
  if (!user || !user.email_confirmed_at) return false;
  const app = (user.app_metadata || {}) as Record<string, unknown>;
  if (app.beta_ia === true) return true;
  const permitidos = (Deno.env.get('PINVOICE_EMAILS') || '')
    .split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
  return permitidos.includes(String(user.email || '').trim().toLowerCase());
}

Deno.serve(async (req: Request) => {
  const cors = corsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: cors });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Método não permitido.' }, 405, cors);
  }

  const geminiKey = (Deno.env.get('GEMINI_API_KEY') || '').trim();
  if (!geminiKey) {
    return jsonResponse({ error: 'Secret GEMINI_API_KEY não configurado no Supabase.' }, 500, cors);
  }

  const supabaseUrl = (Deno.env.get('SUPABASE_URL') || '').replace(/\/+$/, '');
  const supabaseAnon = Deno.env.get('SUPABASE_ANON_KEY') || '';
  const authHeader = req.headers.get('Authorization') || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();

  if (!token || !supabaseUrl || !supabaseAnon) {
    return jsonResponse({ error: 'Autenticação necessária.' }, 401, cors);
  }

  // Valida o JWT do usuário diretamente no Auth do Supabase
  let authResp: Response;
  try {
    authResp = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: supabaseAnon, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10_000),
    });
  } catch (err) {
    const isTimeout = err instanceof DOMException && err.name === 'TimeoutError';
    return jsonResponse({ error: isTimeout ? 'Tempo esgotado ao validar sessão.' : 'Falha ao validar sessão.' }, isTimeout ? 504 : 502, cors);
  }
  if (!authResp.ok) {
    return jsonResponse({ error: 'Sessão inválida ou expirada.' }, 401, cors);
  }
  const user = (await authResp.json()) as Record<string, unknown>;

  // Beta restrito às contas autorizadas
  if (!isAllowedBetaUser(user)) {
    return jsonResponse({ error: 'Recurso em beta restrito à conta autorizada.' }, 403, cors);
  }

  if (Number(req.headers.get('Content-Length') || 0) > MAX_BODY_BYTES) {
    return jsonResponse({ error: 'Conteúdo muito grande.' }, 413, cors);
  }

  let rawBody: string;
  try {
    rawBody = await req.text();
  } catch {
    return jsonResponse({ error: 'Falha ao ler corpo da requisição.' }, 400, cors);
  }
  if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
    return jsonResponse({ error: 'Conteúdo muito grande.' }, 413, cors);
  }

  let body: {
    model?: string;
    stream?: boolean;
    payload?: Record<string, unknown>;
  };
  try {
    body = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: 'JSON inválido.' }, 400, cors);
  }

  const model = String(body.model || 'gemini-3.5-flash-lite').trim();
  if (!ALLOWED_MODELS.has(model)) {
    return jsonResponse({ error: `Modelo não permitido: ${model}` }, 400, cors);
  }
  if (!body.payload || typeof body.payload !== 'object') {
    return jsonResponse({ error: 'Campo payload obrigatório.' }, 400, cors);
  }

  const endpoint = body.stream
    ? `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(geminiKey)}`
    : `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`;

  let upstream: Response;
  try {
    upstream = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body.payload),
      signal: AbortSignal.timeout(45_000),
    });
  } catch (err) {
    const isTimeout = err instanceof DOMException && err.name === 'TimeoutError';
    return jsonResponse({ error: isTimeout ? 'Tempo esgotado ao consultar o Gemini.' : 'Falha de comunicação com o Gemini.' }, isTimeout ? 504 : 502, cors);
  }

  if (body.stream && upstream.ok && upstream.body) {
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        ...cors,
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
      },
    });
  }

  const text = await upstream.text();
  return new Response(text, {
    status: upstream.status,
    headers: {
      ...cors,
      'Content-Type': upstream.headers.get('Content-Type') || 'application/json',
    },
  });
});
