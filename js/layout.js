// Topo e rodapé das páginas internas (notas, área do cliente, painel...)
import { sb, WHATSAPP, meuPerfil, destinoDoPerfil } from './sb.js';

const ICONE_WHATS = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>';

function topoHTML() {
  return `
<a class="pular" href="#conteudo">Pular para o conteúdo</a>
<header class="topo" id="topo">
  <div class="wrap topo__in">
    <a href="index.html" class="logo" aria-label="Diretriz, página inicial">
      <img class="logo__img" src="img/logo.png" alt="Diretriz Consultoria Química e Repres. Ltda" width="1569" height="256">
    </a>
    <button class="menu-btn" type="button" aria-expanded="false" aria-controls="nav">Menu</button>
    <nav class="nav" id="nav" aria-label="Menu principal">
      <a href="index.html#servicos">Serviços</a>
      <a href="index.html#sobre">Sobre</a>
      <a href="notas.html">Notas</a>
      <a href="index.html#contato">Contato</a>
      <a href="entrar.html" class="nav__area" data-area>Área do cliente</a>
      <a class="btn btn--pequeno" href="${WHATSAPP}" target="_blank" rel="noopener">${ICONE_WHATS}WhatsApp</a>
    </nav>
  </div>
</header>`;
}

function rodapeHTML() {
  return `
<footer class="rodape">
  <div class="wrap">
    <div class="rodape__grade">
      <div>
        <img class="rodape__logo" src="img/logo-branco.png" alt="Diretriz Consultoria Química e Repres. Ltda" width="1569" height="256">
        <p>Lauro de Freitas - BA<br>Vamos até onde você precisa!</p>
      </div>
      <div>
        <h4>Páginas</h4>
        <ul>
          <li><a href="index.html">Início</a></li>
          <li><a href="index.html#servicos">Serviços</a></li>
          <li><a href="notas.html">Notas da Diretriz</a></li>
          <li><a href="entrar.html">Área do cliente</a></li>
          <li><a href="privacidade.html">Política de Privacidade</a></li>
        </ul>
      </div>
      <div>
        <h4>Contato</h4>
        <ul>
          <li><a href="tel:+557133747541">(71) 3374-7541</a></li>
          <li><a href="https://wa.me/5571999911297" target="_blank" rel="noopener">(71) 99991-1297</a></li>
          <li><a href="https://wa.me/5571999672706" target="_blank" rel="noopener">(71) 99967-2706</a></li>
          <li><a href="mailto:diretriz.quimica@uol.com.br">diretriz.quimica@uol.com.br</a></li>
        </ul>
      </div>
    </div>
    <p class="rodape__base">© ${new Date().getFullYear()} Diretriz Consultoria Química e Representações Ltda</p>
  </div>
</footer>`;
}

function ligarMenu() {
  const topo = document.getElementById('topo');
  const botao = topo.querySelector('.menu-btn');
  const nav = document.getElementById('nav');
  const definir = aberto => {
    nav.classList.toggle('aberto', aberto);
    botao.setAttribute('aria-expanded', aberto ? 'true' : 'false');
    botao.textContent = aberto ? 'Fechar' : 'Menu';
  };
  botao.addEventListener('click', () => definir(!nav.classList.contains('aberto')));
  nav.addEventListener('click', e => {
    // Fecha ao tocar num link ou no fundo escurecido abaixo do menu
    const noFundo = e.target === nav && e.clientY > nav.getBoundingClientRect().bottom;
    if (e.target.closest('a') || noFundo) definir(false);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') definir(false); });
  const aoRolar = () => topo.classList.toggle('rolou', window.scrollY > 8);
  window.addEventListener('scroll', aoRolar, { passive: true });
  aoRolar();
}

// Troca o link "Área do cliente" conforme quem está logado
export async function atualizarLinkArea() {
  const link = document.querySelector('[data-area]');
  if (!link || !sb) return;
  try {
    const perfil = await meuPerfil();
    if (!perfil) return;
    link.href = destinoDoPerfil(perfil);
    link.textContent = perfil.papel === 'admin' ? 'Painel da Diretriz' : 'Minha área';
  } catch { /* sem conexão: mantém o link padrão */ }
}

export function montarLayout() {
  document.body.insertAdjacentHTML('afterbegin', topoHTML());
  document.body.insertAdjacentHTML('beforeend', rodapeHTML());
  ligarMenu();
  atualizarLinkArea();
}
