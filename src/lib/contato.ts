// Usado pelo formulário (ContactForm.astro) e pelo servidor (server/contato.ts).
// O valor é o rótulo que aparece no assunto do e-mail recebido pela equipe.
export const assuntos = {
  geral: 'Informações gerais',
  filiacao: 'Filiação',
  rio2030: 'Congresso Rio 2030',
  imprensa: 'Imprensa',
  parcerias: 'Parcerias e apoio institucional',
} as const;
export type Assunto = keyof typeof assuntos;
export const limites = { nome: 100, email: 200, mensagem: 5000 } as const;
