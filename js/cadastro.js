import { sb, configurado, traduzErro, aviso, esconder, urlDe, esc } from './sb.js';

const msg = document.getElementById('msg');
const form = document.getElementById('form-cadastro');
const caixaSegmentos = document.getElementById('segmentos');

function so_digitos(t) { return String(t || '').replace(/\D/g, ''); }

function formatarCnpj(t) {
  const d = so_digitos(t).slice(0, 14);
  return d.replace(/^(\d{2})(\d)/, '$1.$2')
          .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
          .replace(/\.(\d{3})(\d)/, '.$1/$2')
          .replace(/(\d{4})(\d)/, '$1-$2');
}

function formatarTelefone(t) {
  const d = so_digitos(t).slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

form.cnpj.addEventListener('input', () => { form.cnpj.value = formatarCnpj(form.cnpj.value); });
form.telefone.addEventListener('input', () => { form.telefone.value = formatarTelefone(form.telefone.value); });

async function carregarSegmentos() {
  const { data, error } = await sb.from('segmentos').select('slug, nome').order('ordem');
  if (error) { caixaSegmentos.innerHTML = `<p>${esc(traduzErro(error))}</p>`; return; }
  caixaSegmentos.innerHTML = data.map(s => `
    <label class="opcao"><input type="checkbox" name="segmentos" value="${esc(s.slug)}"><span>${esc(s.nome)}</span></label>
  `).join('');
}

form.addEventListener('submit', async e => {
  e.preventDefault();
  esconder(msg);
  const d = new FormData(form);
  const campo = n => String(d.get(n) || '').trim();
  const nome = campo('nome'), empresa = campo('empresa'), email = campo('email');
  const telefone = campo('telefone'), cnpj = campo('cnpj');
  const senha = String(d.get('senha') || ''), senha2 = String(d.get('senha2') || '');
  const segmentos = d.getAll('segmentos').map(String);

  const erros = [];
  if (!nome) erros.push('Preencha o seu nome.');
  if (!empresa) erros.push('Preencha o nome da empresa.');
  if (so_digitos(telefone).length < 10) erros.push('Preencha o telefone com DDD.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) erros.push('Confira o e-mail.');
  if (cnpj && so_digitos(cnpj).length !== 14) erros.push('O CNPJ precisa ter 14 números (ou deixe em branco).');
  if (senha.length < 8) erros.push('A senha precisa ter pelo menos 8 caracteres.');
  if (senha !== senha2) erros.push('As duas senhas estão diferentes.');
  if (!segmentos.length) erros.push('Marque pelo menos um segmento de interesse.');
  if (!d.get('termos')) erros.push('Para continuar, é preciso concordar com a Política de Privacidade.');
  if (erros.length) {
    aviso(msg, 'erro', '<ul style="margin:0;padding-left:1.2em">' + erros.map(x => `<li>${esc(x)}</li>`).join('') + '</ul>');
    msg.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  const botao = form.querySelector('button[type=submit]');
  botao.disabled = true;
  try {
    const { data, error } = await sb.auth.signUp({
      email,
      password: senha,
      options: {
        emailRedirectTo: urlDe('entrar.html') + '?confirmado=1',
        data: {
          nome, empresa, telefone,
          cnpj: cnpj || null,
          segmentos,
          aceita_informativos: Boolean(d.get('informativos'))
        }
      }
    });
    if (error) throw error;

    // Quando o e-mail já existe, o Supabase devolve um usuário "vazio" (sem identidades)
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      aviso(msg, 'erro', 'Este e-mail já tem cadastro. <a href="entrar.html">Entre por aqui</a> ou use "Esqueci minha senha".');
      return;
    }

    document.getElementById('bloco-form').hidden = true;
    aviso(msg, 'ok', `
      <p><strong>Quase lá, ${esc(nome.split(' ')[0])}!</strong></p>
      <p>Enviamos um link de confirmação para <strong>${esc(email)}</strong>. Abra o seu e-mail e clique no link para confirmar
      (se não encontrar, confira a caixa de spam).</p>
      <p>Depois disso, a Diretriz analisa o seu cadastro e libera o acesso à biblioteca.</p>`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (erro) {
    aviso(msg, 'erro', esc(traduzErro(erro)));
  } finally {
    botao.disabled = false;
  }
});

if (!configurado) {
  aviso(msg, 'info', 'O cadastro estará disponível em breve. Enquanto isso, fale com a Diretriz pelo WhatsApp.');
  document.getElementById('bloco-form').hidden = true;
} else {
  carregarSegmentos();
}
