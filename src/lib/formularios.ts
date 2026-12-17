// Formulários de filiação e lista de interesse do Rio 2030.
// Usado por components/SignupForm.astro e por server/formularios.ts.
// Os valores em português são os rótulos que aparecem no e-mail recebido pela equipe.
export const tipos = {
  filiacao: 'Pré-cadastro de filiação',
  rio2030: 'Lista de interesse Rio 2030',
} as const;
export type Tipo = keyof typeof tipos;

export const atuacoes = {
  ensino_superior: 'Professor(a) no ensino superior',
  pesquisa: 'Pesquisador(a)',
  pos: 'Estudante de pós-graduação',
  basica: 'Professor(a) da educação básica',
  outro: 'Outro',
} as const;
export type Atuacao = keyof typeof atuacoes;

export const perfis = {
  pesquisa: 'Pesquisador(a) ou professor(a) universitário(a)',
  escola: 'Professor(a) de alemão da educação básica',
  estudante: 'Estudante',
  instituicao: 'Representante de instituição',
  outro: 'Outro',
} as const;
export type Perfil = keyof typeof perfis;

export const idiomas = { pt: 'Português', en: 'English', de: 'Deutsch' } as const;
export type Idioma = keyof typeof idiomas;

export const limites = { nome: 100, email: 200, instituicao: 200, pais: 80, lattes: 300, apresentacao: 1500 } as const;
