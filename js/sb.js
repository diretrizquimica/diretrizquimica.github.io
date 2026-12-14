// Conexão com o Supabase e funções de apoio usadas em todas as páginas.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const configurado = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const sb = configurado
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      // "implicit": os links de e-mail funcionam mesmo abertos em outro aparelho
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' }
    })
  : null;

export const WHATSAPP = 'https://wa.me/5571999911297?text=' +
  encodeURIComponent('Olá! Vim pelo site da Diretriz e gostaria de mais informações.');

// Endereço completo de outra página do site (funciona no computador e no GitHub Pages)
export function urlDe(pagina) {
  return new URL(pagina, location.href).href.split('#')[0];
}

export async function sessaoAtual() {
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session;
}

export async function meuPerfil() {
  const sessao = await sessaoAtual();
  if (!sessao) return null;
  const { data, error } = await sb.from('perfis').select('*').eq('id', sessao.user.id).maybeSingle();
  if (error) throw error;
  return data;
}

// Para onde cada pessoa vai depois de entrar
export function destinoDoPerfil(perfil) {
  if (!perfil) return 'entrar.html';
  if (perfil.papel === 'admin') return 'painel.html';
  return 'biblioteca.html';
}

// Evita que textos digitados virem código na página
export function esc(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

export function dataBR(iso, comHora = false) {
  if (!iso) return '';
  const d = new Date(iso);
  return comHora
    ? d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
    : d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
}

// Mensagens de erro do Supabase em português
export function traduzErro(erro) {
  const msg = (erro && (erro.message || erro.error_description || String(erro))) || '';
  const mapa = [
    [/invalid login credentials/i, 'E-mail ou senha incorretos.'],
    [/email not confirmed/i, 'Você ainda não confirmou o seu e-mail. Abra o link que enviamos para a sua caixa de entrada.'],
    [/user already registered|already been registered/i, 'Este e-mail já tem cadastro. Use "Entrar" ou "Esqueci minha senha".'],
    [/password should be at least|password is too short|weak password/i, 'A senha precisa ter pelo menos 8 caracteres.'],
    [/new password should be different/i, 'A nova senha precisa ser diferente da anterior.'],
    [/rate limit|too many requests|security purposes/i, 'Muitas tentativas seguidas. Aguarde um minuto e tente de novo.'],
    [/unable to validate email|invalid format|email address .* is invalid/i, 'Confira o e-mail digitado.'],
    [/failed to fetch|networkerror|load failed/i, 'Não foi possível conectar. Verifique a sua internet e tente de novo.'],
    [/duplicate key.*slug/i, 'Já existe uma nota com esse título. Mude um pouco o título.'],
    [/mime type|not supported/i, 'Só é possível enviar arquivos PDF.'],
    [/exceeded the maximum allowed size|payload too large/i, 'O arquivo passa de 20 MB.'],
    [/jwt expired|session.*missing|not authenticated/i, 'Sua sessão expirou. Entre novamente.']
  ];
  for (const [padrao, texto] of mapa) if (padrao.test(msg)) return texto;
  return msg || 'Algo deu errado. Tente de novo.';
}

// Caixa de aviso (info, ok, erro) dentro de um elemento
export function aviso(el, tipo, html) {
  if (!el) return;
  el.className = 'aviso aviso--' + tipo;
  el.innerHTML = html;
  el.hidden = false;
}

export function esconder(el) { if (el) el.hidden = true; }

// Referência de uma legislação: "RDC nº 752/2022"
export function referencia(doc) {
  const partes = [doc.tipo && doc.tipo !== 'Outro' ? doc.tipo : ''];
  if (doc.numero) partes.push('nº ' + doc.numero + (doc.ano ? '/' + doc.ano : ''));
  else if (doc.ano) partes.push(String(doc.ano));
  return partes.filter(Boolean).join(' ');
}

// Gera um endereço amigável a partir do título ("Nova RDC de rotulagem" -> "nova-rdc-de-rotulagem")
export function slugDe(texto) {
  return String(texto || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'nota';
}
