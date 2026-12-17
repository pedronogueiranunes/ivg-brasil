// Recebe o formulário de contato e envia por e-mail pelo Resend.
// A chave fica em RESEND_API_KEY, como segredo do Worker na Cloudflare. Nunca no repositório.
import type { APIRoute } from 'astro';
import { assuntos, limites, type Assunto } from '@/lib/contato';

interface Env {
  RESEND_API_KEY?: string;
  CONTATO_PARA?: string;
  LIMITE_CONTATO?: { limit(o: { key: string }): Promise<{ success: boolean }> };
}

const REMETENTE = 'Site IVG Brasil <site@ivgbrasil.org>';
const DESTINO = 'contato@ivgbrasil.org';

export type Resultado = 'ok' | 'invalido' | 'limite' | 'erro';
const status: Record<Resultado, number> = { ok: 200, invalido: 400, limite: 429, erro: 502 };
const texto: Record<Resultado, string> = {
  ok: 'Mensagem enviada. Vamos responder pelo e-mail informado.',
  invalido: 'Confira os campos e tente de novo.',
  limite: 'Muitos envios seguidos. Espere um minuto e tente de novo.',
  erro: `Não foi possível enviar agora. Escreva para ${DESTINO}.`,
};

function responder(request: Request, r: Resultado) {
  if (request.headers.get('accept')?.includes('application/json')) {
    return Response.json({ resultado: r }, { status: status[r] });
  }
  // Sem JavaScript: uma página simples com a resposta e o caminho de volta.
  return new Response(
    `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Contato · IVG Brasil</title><body><p>${texto[r]}</p><p><a href="/contato/">Voltar</a></p>`,
    { status: status[r], headers: { 'content-type': 'text/html; charset=utf-8' } },
  );
}

export const POST: APIRoute = async ({ request, locals, url }) => {
  const env = ((locals as { runtime?: { env?: Env } }).runtime?.env ?? {}) as Env;

  // Só aceita envios feitos pelo próprio site.
  if (request.headers.get('origin') !== url.origin) return responder(request, 'invalido');
  if (Number(request.headers.get('content-length') ?? 0) > 20_000) return responder(request, 'invalido');

  const ip = request.headers.get('cf-connecting-ip') ?? 'sem-ip';
  if (env.LIMITE_CONTATO && !(await env.LIMITE_CONTATO.limit({ key: ip })).success) return responder(request, 'limite');

  let dados: FormData;
  try {
    dados = await request.formData();
  } catch {
    return responder(request, 'invalido');
  }
  const campo = (n: string) => String(dados.get(n) ?? '').trim();

  // Campo invisível: só robôs preenchem. Respondemos como se tivesse dado certo.
  if (campo('site')) return responder(request, 'ok');

  const nome = campo('nome').replace(/[\r\n]+/g, ' ');
  const email = campo('email');
  const assunto = campo('assunto') as Assunto;
  const mensagem = campo('mensagem');
  const valido =
    nome.length >= 2 && nome.length <= limites.nome &&
    email.length <= limites.email && /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(email) &&
    Object.hasOwn(assuntos, assunto) &&
    mensagem.length >= 10 && mensagem.length <= limites.mensagem &&
    campo('consentimento') === 'sim';
  if (!valido) return responder(request, 'invalido');

  if (!env.RESEND_API_KEY) {
    console.error('contato: RESEND_API_KEY não configurada');
    return responder(request, 'erro');
  }

  const envio = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: REMETENTE,
      to: [env.CONTATO_PARA || DESTINO],
      reply_to: email,
      subject: `[Site] ${assuntos[assunto]}: ${nome}`,
      text: `Assunto: ${assuntos[assunto]}\nNome: ${nome}\nE-mail: ${email}\n\n${mensagem}\n`,
    }),
  }).catch(() => null);

  if (!envio?.ok) {
    console.error('contato: Resend respondeu', envio?.status ?? 'sem resposta');
    return responder(request, 'erro');
  }
  return responder(request, 'ok');
};
