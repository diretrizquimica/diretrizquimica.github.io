(function () {
  // Linha fina embaixo do topo quando a página rola
  var topo = document.getElementById('topo');
  function aoRolar() { topo.classList.toggle('rolou', window.scrollY > 8); }
  window.addEventListener('scroll', aoRolar, { passive: true });
  aoRolar();

  // Menu do celular
  var botao = document.querySelector('.menu-btn');
  var nav = document.getElementById('nav');
  function definirMenu(aberto) {
    nav.classList.toggle('aberto', aberto);
    botao.setAttribute('aria-expanded', aberto ? 'true' : 'false');
    botao.textContent = aberto ? 'Fechar' : 'Menu';
  }
  botao.addEventListener('click', function () {
    definirMenu(!nav.classList.contains('aberto'));
  });
  nav.addEventListener('click', function (e) {
    // Fecha ao tocar num link ou no fundo escurecido abaixo do menu
    var noFundo = e.target === nav && e.clientY > nav.getBoundingClientRect().bottom;
    if (e.target.closest('a') || noFundo) definirMenu(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('aberto')) definirMenu(false);
  });
  window.addEventListener('resize', function () {
    if (window.innerWidth > 1100 && nav.classList.contains('aberto')) definirMenu(false);
  });

  // Ano do rodapé
  var ano = document.getElementById('ano');
  if (ano) ano.textContent = new Date().getFullYear();
})();
