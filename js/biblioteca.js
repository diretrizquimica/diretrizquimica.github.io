import { sb, configurado, meuPerfil, traduzErro, aviso, esc, referencia } from './sb.js';

const msg = document.getElementById('msg');
const area = document.getElementById('area');
const filtros = document.getElementById('filtros');
const busca = document.getElementById('busca');
const lista = document.getElementById('lista');

let segmentos = [];
let documentos = [];
let filtroAtual = 'todos';

function normalizar(t) {
  return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function desenharFiltros() {
  const contagem = id => documentos.filter(d => d.segmento_id === id).length;
  const botoes = [{ id: 'todos', nome: 'Todos', n: documentos.length }]
    .concat(segmentos.map(s => ({ id: s.id, nome: s.nome, n: contagem(s.id) })));
  filtros.innerHTML = botoes.map(b => `
    <button type="button" class="filtro" data-id="${b.id}" aria-pressed="${String(b.id) === String(filtroAtual)}">
      ${esc(b.nome)}<span class="num">${b.n}</span>
    </button>`).join('');
}

function desenharLista() {
  const termo = normalizar(busca.value.trim());
  const visiveis = documentos.filter(d =>
    (filtroAtual === 'todos' || d.segmento_id === Number(filtroAtual)) &&
    (!termo || normalizar([d.titulo, d.tipo, d.numero, d.ano, d.descricao].join(' ')).includes(termo))
  );

  if (!visiveis.length) {
    lista.innerHTML = `<p class="vazio">${documentos.length
      ? 'Nenhuma legislação encontrada com esse filtro.'
      : 'A biblioteca ainda está sendo montada. Volte em breve!'}</p>`;
    return;
  }

  lista.innerHTML = segmentos
    .filter(s => visiveis.some(d => d.segmento_id === s.id))
    .map(s => `
      <section class="prateleira">
        <h2>${esc(s.nome)}</h2>
        ${visiveis.filter(d => d.segmento_id === s.id).map(d => `
          <article class="doc">
            <div>
              ${referencia(d) ? `<p class="doc__ref">${esc(referencia(d))}</p>` : ''}
              <h3>${esc(d.titulo)}</h3>
              ${d.descricao ? `<p>${esc(d.descricao)}</p>` : ''}
            </div>
            <div class="doc__acoes">
              ${d.arquivo_path ? `<button type="button" class="btn btn--mini" data-baixar="${d.id}">Baixar PDF</button>` : ''}
              ${d.link_externo ? `<a class="btn btn--mini btn--linha" href="${esc(d.link_externo)}" target="_blank" rel="noopener">Abrir no site oficial</a>` : ''}
            </div>
          </article>`).join('')}
      </section>`).join('');
}

async function baixar(id, botao) {
  const doc = documentos.find(d => d.id === id);
  if (!doc) return;
  botao.disabled = true;
  const { data, error } = await sb.storage.from('biblioteca')
    .createSignedUrl(doc.arquivo_path, 120, { download: doc.arquivo_nome || true });
  botao.disabled = false;
  if (error) { aviso(msg, 'erro', esc(traduzErro(error))); return; }
  // Link seguro e temporário (2 min). O servidor manda como download, então a página não sai do lugar.
  const a = document.createElement('a');
  a.href = data.signedUrl;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

async function iniciar() {
  if (!configurado) { aviso(msg, 'info', 'A área do cliente estará disponível em breve.'); return; }

  let perfil;
  try { perfil = await meuPerfil(); } catch (e) { aviso(msg, 'erro', esc(traduzErro(e))); return; }
  if (!perfil) { location.replace('entrar.html'); return; }
  if (perfil.papel !== 'admin' && perfil.status !== 'aprovado') { location.replace('entrar.html'); return; }

  document.getElementById('nome').textContent = perfil.nome.split(' ')[0];
  if (perfil.papel === 'admin') {
    document.getElementById('link-painel').innerHTML = '<a class="link-simples" href="painel.html">Ir para o painel da Diretriz</a>';
  }
  const caixaInfo = document.getElementById('informativos');
  caixaInfo.checked = perfil.aceita_informativos;
  caixaInfo.addEventListener('change', async () => {
    const { error } = await sb.from('perfis').update({ aceita_informativos: caixaInfo.checked }).eq('id', perfil.id);
    if (error) { caixaInfo.checked = !caixaInfo.checked; aviso(msg, 'erro', esc(traduzErro(error))); return; }
    aviso(msg, 'ok', caixaInfo.checked
      ? 'Pronto! Você vai receber os informativos da Diretriz.'
      : 'Pronto! Você não vai mais receber informativos da Diretriz.');
  });
  document.getElementById('sair').addEventListener('click', async () => {
    await sb.auth.signOut();
    location.replace('entrar.html');
  });
  area.hidden = false;

  const [rSeg, rDoc] = await Promise.all([
    sb.from('segmentos').select('*').order('ordem'),
    sb.from('documentos').select('*').order('ano', { ascending: false, nullsFirst: false }).order('titulo')
  ]);
  if (rSeg.error || rDoc.error) { aviso(msg, 'erro', esc(traduzErro(rSeg.error || rDoc.error))); return; }
  segmentos = rSeg.data;
  documentos = rDoc.data;

  // Começa no primeiro segmento de interesse da pessoa, se houver
  const preferido = segmentos.find(s => (perfil.segmentos || []).includes(s.slug) && documentos.some(d => d.segmento_id === s.id));
  if (preferido && perfil.segmentos.length === 1) filtroAtual = preferido.id;

  desenharFiltros();
  desenharLista();
}

filtros.addEventListener('click', e => {
  const b = e.target.closest('.filtro');
  if (!b) return;
  filtroAtual = b.dataset.id === 'todos' ? 'todos' : Number(b.dataset.id);
  desenharFiltros();
  desenharLista();
});
busca.addEventListener('input', desenharLista);
lista.addEventListener('click', e => {
  const b = e.target.closest('[data-baixar]');
  if (b) baixar(Number(b.dataset.baixar), b);
});

iniciar();
