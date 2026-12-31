// Supabase Edge Function: pinvoice-gemini
// Proxy seguro para a API do Gemini (sem expor a GEMINI_API_KEY no navegador).
// Configure o secret no projeto Supabase do PinMed:
//   supabase secrets set GEMINI_API_KEY="SUA_CHAVE_AQUI"
// Deploy:
//   supabase functions deploy pinvoice-gemini

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const ALLOWED_MODELS = new Set([
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.6-flash',
  'gemini-3.5-flash',
]);

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

function isAllowedBetaUser(user: Record<string, unknown> | null): boolean {
  if (!user) return false;
  const email = String(user.email || '');
  const meta = (user.user_metadata || {}) as Record<string, unknown>;
  const nome = String(meta.nome || meta.name || meta.full_name || '');
  return /pinccitare|lucas\s+pin/i.test(`${nome} ${email}`);
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Método não permitido.' }, 405);
  }

  const geminiKey = (Deno.env.get('GEMINI_API_KEY') || '').trim();
  if (!geminiKey) {
    return jsonResponse({ error: 'Secret GEMINI_API_KEY não configurado no Supabase.' }, 500);
  }

  const supabaseUrl = (Deno.env.get('SUPABASE_URL') || '').replace(/\/+$/, '');
  const supabaseAnon = Deno.env.get('SUPABASE_ANON_KEY') || '';
  const authHeader = req.headers.get('Authorization') || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();

  if (!token || !supabaseUrl || !supabaseAnon) {
    return jsonResponse({ error: 'Autenticação necessária.' }, 401);
  }

  // Valida o JWT do usuário diretamente no Auth do Supabase
  const authResp = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: supabaseAnon, Authorization: `Bearer ${token}` },
  });
  if (!authResp.ok) {
    return jsonResponse({ error: 'Sessão inválida ou expirada.' }, 401);
  }
  const user = (await authResp.json()) as Record<string, unknown>;

  // Beta restrito à conta do Dr. Lucas Pinccitare
  if (!isAllowedBetaUser(user)) {
    return jsonResponse({ error: 'Recurso em beta restrito à conta autorizada.' }, 403);
  }

  let body: {
    model?: string;
    stream?: boolean;
    payload?: Record<string, unknown>;
  };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'JSON inválido.' }, 400);
  }

  const model = String(body.model || 'gemini-3.5-flash-lite').trim();
  if (!ALLOWED_MODELS.has(model)) {
    return jsonResponse({ error: `Modelo não permitido: ${model}` }, 400);
  }
  if (!body.payload || typeof body.payload !== 'object') {
    return jsonResponse({ error: 'Campo payload obrigatório.' }, 400);
  }

  const endpoint = body.stream
    ? `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(geminiKey)}`
    : `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`;

  const upstream = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body.payload),
  });

  if (body.stream && upstream.ok && upstream.body) {
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        ...CORS_HEADERS,
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
      },
    });
  }

  const text = await upstream.text();
  return new Response(text, {
    status: upstream.status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': upstream.headers.get('Content-Type') || 'application/json',
    },
  });
});
