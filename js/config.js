// Endereço e chave pública do Supabase.
//
// A chave "publishable" (ou "anon") é PÚBLICA por natureza: ela só permite o que
// as regras de acesso do banco (RLS) liberam. NUNCA coloque aqui a chave "secret"
// nem a "service_role".
//
// - No computador (127.0.0.1 / localhost): usa o Supabase local do Docker.
// - Na internet: usa o projeto de produção (preencher quando ele for criado).

const LOCAL = ['127.0.0.1', 'localhost'].includes(location.hostname);

const PRODUCAO = {
  url: 'https://gztosvxurglpvwlxsfez.supabase.co',
  chave: 'sb_publishable_jIN7z6WnSi69WhOsI466Zg_6t48DnQl'
};

const DESENVOLVIMENTO = {
  url: 'http://127.0.0.1:54321',
  chave: 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH' // chave de demonstração do Supabase local
};

const ATIVO = LOCAL ? DESENVOLVIMENTO : PRODUCAO;

export const SUPABASE_URL = ATIVO.url;
export const SUPABASE_ANON_KEY = ATIVO.chave;
