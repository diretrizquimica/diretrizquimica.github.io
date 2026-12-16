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

  var reduzir = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Animações que esperam aparecer na tela (frasco do topo e "Como trabalhamos")
  var animaveis = document.querySelectorAll("[data-animar]");
  if (!reduzir && "IntersectionObserver" in window) {
    var observador = new IntersectionObserver(function (itens) {
      itens.forEach(function (item) {
        if (item.isIntersecting) { item.target.classList.remove("esperando"); observador.unobserve(item.target); }
      });
    }, { threshold: 0.3 });
    animaveis.forEach(function (el) { el.classList.add("esperando"); observador.observe(el); });
  }

  // Partes do site surgindo ao rolar: as que entram juntas na tela aparecem uma depois da outra
  if (!reduzir && "IntersectionObserver" in window) {
    var partes = document.querySelectorAll(".secao__topo, .coluna, .frente, .convite, .motivo, .sobre__texto, .sobre__equipe, .duvidas__lado, .faq, .contato");
    var revelador = new IntersectionObserver(function (itens) {
      var novos = itens.filter(function (item) { return item.isIntersecting; });
      novos.forEach(function (item, i) {
        var el = item.target;
        el.style.setProperty("--atraso", (i * 0.12) + "s");
        el.classList.add("visto");
        el.addEventListener("animationend", function terminou(e) {
          if (e.target !== el) return; // ignora animações de dentro do bloco
          el.removeEventListener("animationend", terminou);
          el.classList.remove("revelar"); el.classList.remove("visto"); el.style.removeProperty("--atraso");
        });
        revelador.unobserve(el);
      });
    }, { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
    partes.forEach(function (el) { el.classList.add("revelar"); revelador.observe(el); });
  }

  // Dúvidas: a resposta abre e fecha deslizando
  if (!reduzir && Element.prototype.animate) {
    document.querySelectorAll(".faq details").forEach(function (d) {
      var pergunta = d.querySelector("summary");
      var resposta = d.querySelector("summary + *");
      if (!pergunta || !resposta) return;
      pergunta.addEventListener("click", function (e) {
        e.preventDefault();
        if (d.classList.contains("animando")) return;
        d.classList.add("animando");
        var margem = getComputedStyle(resposta).marginBottom;
        var fim = function () { d.classList.remove("animando"); d.classList.remove("fechando"); };
        if (!d.open) {
          d.open = true;
          var altura = resposta.offsetHeight + "px";
          resposta.animate([
            { height: "0px", opacity: 0, marginBottom: "0px" },
            { height: altura, opacity: 1, marginBottom: margem }
          ], { duration: 320, easing: "cubic-bezier(.3, .7, .4, 1)" }).onfinish = fim;
        } else {
          d.classList.add("fechando");
          var alturaAtual = resposta.offsetHeight + "px";
          resposta.animate([
            { height: alturaAtual, opacity: 1, marginBottom: margem },
            { height: "0px", opacity: 0, marginBottom: "0px" }
          ], { duration: 260, easing: "ease-in" }).onfinish = function () { d.open = false; fim(); };
        }
      });
    });
  }

  // Ano do rodapé
  var ano = document.getElementById('ano');
  if (ano) ano.textContent = new Date().getFullYear();
})();
