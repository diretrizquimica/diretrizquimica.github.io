import { sb, configurado, meuPerfil, destinoDoPerfil, traduzErro, aviso, esconder, urlDe, esc } from './sb.js';

const msg = document.getElementById('msg');
const blocoEntrar = document.getElementById('bloco-entrar');
const blocoEsqueci = document.getElementById('bloco-esqueci');
const blocoSituacao = document.getElementById('bloco-situacao');
const formEntrar = document.getElementById('form-entrar');
const formEsqueci = document.getElementById('form-esqueci');

function mostrar(bloco) {
  for (const b of [blocoEntrar, blocoEsqueci, blocoSituacao]) b.hidden = b !== bloco;
}

function mostrarSituacao(perfil, veioDaConfirmacao) {
  const texto = document.getElementById('situacao-texto');
  if (perfil.status === 'recusado') {
    texto.innerHTML = `
      <h2>Cadastro não aprovado</h2>
      <p>Olá, ${esc(perfil.nome)}. O seu cadastro não foi aprovado para acessar a biblioteca.
      Se achar que foi um engano, fale com a Diretriz.</p>`;
  } else {
    texto.innerHTML = `
      ${veioDaConfirmacao ? '<p class="aviso aviso--ok"><strong>E-mail confirmado!</strong></p>' : ''}
      <h2>Cadastro em análise</h2>
      <p>Olá, ${esc(perfil.nome)}. Recebemos o seu cadastro${perfil.empresa && perfil.empresa !== '-' ? ' da <strong>' + esc(perfil.empresa) + '</strong>' : ''}.
      A Diretriz vai analisar e liberar o seu acesso à biblioteca. Assim que for aprovado, é só entrar de novo por esta página.</p>`;
  }
  mostrar(blocoSituacao);
}

async function verificarSessao(veioDaConfirmacao = false) {
  const perfil = await meuPerfil();
  if (!perfil) return false;
  if (perfil.papel === 'admin' || perfil.status === 'aprovado') {
    location.replace(destinoDoPerfil(perfil));
    return true;
  }
  mostrarSituacao(perfil, veioDaConfirmacao);
  return true;
}

async function iniciar() {
  if (!configurado) {
    aviso(msg, 'info', 'A área do cliente estará disponível em breve. Enquanto isso, fale com a Diretriz pelo WhatsApp.');
    blocoEntrar.hidden = true;
    return;
  }

  // Volta de um link de e-mail com problema (ex.: link expirado)
  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.get('error_description')) {
    const expirado = /expired|invalid/i.test(hash.get('error_description'));
    aviso(msg, 'erro', expirado
      ? 'Este link expirou ou já foi usado. Entre com o seu e-mail e senha. Se precisar, use "Esqueci minha senha".'
      : esc(hash.get('error_description')));
    history.replaceState(null, '', location.pathname);
  }

  const veioDaConfirmacao = new URLSearchParams(location.search).has('confirmado');
  try {
    await verificarSessao(veioDaConfirmacao);
  } catch (e) {
    aviso(msg, 'erro', esc(traduzErro(e)));
  }
}

formEntrar.addEventListener('submit', async e => {
  e.preventDefault();
  esconder(msg);
  const dados = new FormData(formEntrar);
  const email = String(dados.get('email') || '').trim();
  const senha = String(dados.get('senha') || '');
  if (!email || !senha) { aviso(msg, 'erro', 'Preencha o e-mail e a senha.'); return; }

  const botao = formEntrar.querySelector('button[type=submit]');
  botao.disabled = true;
  try {
    const { error } = await sb.auth.signInWithPassword({ email, password: senha });
    if (error) {
      if (/email not confirmed/i.test(error.message)) {
        aviso(msg, 'erro', `${esc(traduzErro(error))}
          <p><button type="button" class="link-simples" id="reenviar">Reenviar o e-mail de confirmação</button></p>`);
        document.getElementById('reenviar').addEventListener('click', async () => {
          const { error: erro2 } = await sb.auth.resend({
            type: 'signup', email, options: { emailRedirectTo: urlDe('entrar.html') + '?confirmado=1' }
          });
          aviso(msg, erro2 ? 'erro' : 'ok', erro2 ? esc(traduzErro(erro2)) : 'Pronto! Enviamos de novo o link de confirmação para <strong>' + esc(email) + '</strong>.');
        });
      } else {
        aviso(msg, 'erro', esc(traduzErro(error)));
      }
      return;
    }
    await verificarSessao();
  } catch (erro) {
    aviso(msg, 'erro', esc(traduzErro(erro)));
  } finally {
    botao.disabled = false;
  }
});

document.getElementById('abrir-esqueci').addEventListener('click', () => {
  esconder(msg);
  formEsqueci.email.value = formEntrar.email.value;
  mostrar(blocoEsqueci);
  formEsqueci.email.focus();
});
document.getElementById('voltar-entrar').addEventListener('click', () => { esconder(msg); mostrar(blocoEntrar); });

formEsqueci.addEventListener('submit', async e => {
  e.preventDefault();
  const email = String(new FormData(formEsqueci).get('email') || '').trim();
  if (!email) { aviso(msg, 'erro', 'Digite o seu e-mail.'); return; }
  const botao = formEsqueci.querySelector('button[type=submit]');
  botao.disabled = true;
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: urlDe('nova-senha.html') });
  botao.disabled = false;
  if (error) { aviso(msg, 'erro', esc(traduzErro(error))); return; }
  aviso(msg, 'ok', `Se <strong>${esc(email)}</strong> tiver cadastro, você vai receber em instantes um link para criar uma senha nova. Confira também a caixa de spam.`);
  mostrar(blocoEntrar);
});

document.getElementById('sair').addEventListener('click', async () => {
  await sb.auth.signOut();
  location.replace(location.pathname);
});

iniciar();
