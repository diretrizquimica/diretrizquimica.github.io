// Página inicial: mostra as notas mais recentes e ajusta o link "Área do cliente"
import { sb, configurado, esc, dataBR } from './sb.js';
import { atualizarLinkArea } from './layout.js';

async function notasRecentes() {
  if (!configurado) return;
  const { data, error } = await sb.from('notas')
    .select('titulo, slug, resumo, publicada_em')
    .eq('publicada', true)
    .order('publicada_em', { ascending: false })
    .limit(3);
  if (error || !data || !data.length) return;  // sem notas: a seção continua escondida
  document.getElementById('lista-notas-recentes').innerHTML = data.map(n => `
    <a class="nota-cartao" href="nota.html?n=${encodeURIComponent(n.slug)}">
      <time datetime="${esc(n.publicada_em)}">${dataBR(n.publicada_em)}</time>
      <h3>${esc(n.titulo)}</h3>
      ${n.resumo ? `<p>${esc(n.resumo)}</p>` : ''}
      <span class="ler">Ler a nota →</span>
    </a>`).join('');
  document.getElementById('notas-recentes').hidden = false;
}

notasRecentes();
atualizarLinkArea();
