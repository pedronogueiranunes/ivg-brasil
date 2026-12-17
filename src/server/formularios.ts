// Recebe o pré-cadastro de filiação e a lista de interesse do Rio 2030 e avisa a equipe por e-mail (Resend).
// A chave fica em RESEND_API_KEY, como segredo do Worker na Cloudflare. Nunca no repositório.
import type { APIRoute } from 'astro';
import { tipos, atuacoes, perfis, idiomas, limites, type Tipo } from '@/lib/formularios';

interface Env {
  RESEND_API_KEY?: string;
  CONTATO_PARA?: string;
  LIMITE_CONTATO?: { limit(o: { key: string }): Promise<{ success: boolean }> };
}

const REMETENTE = 'Site IVG Brasil <site@ivgbrasil.org>';
const DESTINO = 'contato@ivgbrasil.org';

type Resultado = 'ok' | 'invalido' | 'limite' | 'erro';
const status: Record<Resultado, number> = { ok: 200, invalido: 400, limite: 429, erro: 502 };
const texto: Record<Resultado, string> = {
  ok: 'Recebemos o seu envio.',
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
    `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>IVG Brasil</title><body><p>${texto[r]}</p><p><a href="/">Voltar ao início</a></p>`,
    { status: status[r], headers: { 'content-type': 'text/html; charset=utf-8' } },
  );
}

const umaLinha = (s: string) => s.replace(/[\r\n]+/g, ' ');

export const POST: APIRoute = async ({ request, locals, url }) => {
  const env = ((locals as { runtime?: { env?: Env } }).runtime?.env ?? {}) as Env;

  // Só aceita envios feitos pelo próprio site.
  if (request.headers.get('origin') !== url.origin) return responder(request, 'invalido');
  if (Number(request.headers.get('content-length') ?? 0) > 20_000) return responder(request, 'invalido');

  const ip = request.headers.get('cf-connecting-ip') ?? 'sem-ip';
  if (env.LIMITE_CONTATO && !(await env.LIMITE_CONTATO.limit({ key: `form-${ip}` })).success) return responder(request, 'limite');

  let dados: FormData;
  try {
    dados = await request.formData();
  } catch {
    return responder(request, 'invalido');
  }
  const campo = (n: string) => String(dados.get(n) ?? '').trim();

  // Campo invisível: só robôs preenchem. Respondemos como se tivesse dado certo.
  if (campo('site')) return responder(request, 'ok');

  const tipo = campo('tipo') as Tipo;
  if (!Object.hasOwn(tipos, tipo)) return responder(request, 'invalido');

  const nome = umaLinha(campo('nome'));
  const email = campo('email');
  let valido =
    nome.length >= 2 && nome.length <= limites.nome &&
    email.length <= limites.email && /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(email) &&
    campo('consentimento') === 'sim';

  let corpo = `${tipos[tipo]}\nNome: ${nome}\nE-mail: ${email}\n`;

  if (tipo === 'filiacao') {
    const instituicao = umaLinha(campo('instituicao'));
    const atuacao = campo('atuacao');
    const lattes = umaLinha(campo('lattes'));
    const apresentacao = campo('apresentacao');
    valido = valido &&
      instituicao.length >= 2 && instituicao.length <= limites.instituicao &&
      Object.hasOwn(atuacoes, atuacao) &&
      lattes.length <= limites.lattes &&
      apresentacao.length >= 10 && apresentacao.length <= limites.apresentacao;
    corpo += `Instituição: ${instituicao}\nAtuação: ${atuacoes[atuacao as keyof typeof atuacoes] ?? atuacao}\nLattes ou ORCID: ${lattes || '(não informado)'}\n\nApresentação:\n${apresentacao}\n`;
  } else {
    const pais = umaLinha(campo('pais'));
    const perfil = campo('perfil');
    const idioma = campo('idioma');
    valido = valido &&
      pais.length >= 2 && pais.length <= limites.pais &&
      Object.hasOwn(perfis, perfil) &&
      Object.hasOwn(idiomas, idioma);
    corpo += `País: ${pais}\nPerfil: ${perfis[perfil as keyof typeof perfis] ?? perfil}\nIdioma dos avisos: ${idiomas[idioma as keyof typeof idiomas] ?? idioma}\n`;
  }
  if (!valido) return responder(request, 'invalido');

  if (!env.RESEND_API_KEY) {
    console.error('formularios: RESEND_API_KEY não configurada');
    return responder(request, 'erro');
  }

  const envio = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: REMETENTE,
      to: [env.CONTATO_PARA || DESTINO],
      reply_to: email,
      subject: `[Site] ${tipos[tipo]}: ${nome}`,
      text: corpo,
    }),
  }).catch(() => null);

  if (!envio?.ok) {
    console.error('formularios: Resend respondeu', envio?.status ?? 'sem resposta');
    return responder(request, 'erro');
  }
  return responder(request, 'ok');
};
