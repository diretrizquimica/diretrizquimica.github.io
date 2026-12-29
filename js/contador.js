// Contador de visitas (Cloudflare Web Analytics): grátis, sem cookies, só números gerais
// (visitas, páginas, de onde a pessoa veio, celular ou computador, país).
// Fica só nas páginas públicas. Não liga quando o endereço traz dados de login
// (links que chegam por e-mail), para esses códigos nunca saírem do site.
(function () {
  if (location.hostname !== 'diretrizquimica.com.br') return; // não conta testes no computador
  var endereco = location.search + location.hash;
  if (/access_token|refresh_token|token_hash|[?&#]code=|type=recovery|error_code/.test(endereco)) return;

  var s = document.createElement('script');
  s.defer = true;
  s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  s.setAttribute('data-cf-beacon', '{"token": "00e3f40b0b424b18b2a001913a122ec2"}');
  document.head.appendChild(s);
})();
