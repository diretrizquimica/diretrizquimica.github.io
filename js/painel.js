// Painel da Diretriz: cadastros, biblioteca e notas (só para administradores)
import { sb, configurado, meuPerfil, traduzErro, aviso, esconder, esc, dataBR, slugDe, referencia } from './sb.js';

const TIPOS = ['RDC', 'Lei', 'Decreto', 'Portaria', 'Resolução', 'Instrução Normativa', 'Nota Técnica', 'Guia', 'Outro'];
const SITUACAO = { pendente: 'Aguardando aprovação', aprovado: 'Aprovado', recusado: 'Recusado' };

const msg = document.getElementById('msg');
let eu = null;
let perfis = [];
let segmentos = [];
let docs = [];
let notas = [];
let filtroCad = 'pendente';
let quill = null;

function avisar(tipo, html) {
  aviso(msg, tipo, html);
  msg.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function erro(e) { avisar('erro', esc(traduzErro(e))); }

// =====================================================================
// Abas
// =====================================================================
function abrirAba(nome) {
  if (!['cadastros', 'biblioteca', 'notas'].includes(nome)) nome = 'cadastros';
  document.querySelectorAll('.aba').forEach(b => b.setAttribute('aria-selected', String(b.dataset.aba === nome)));
  document.querySelectorAll('.painel-aba').forEach(p => { p.hidden = p.dataset.painel !== nome; });
  history.replaceState(null, '', '#' + nome);
  esconder(msg);
}
document.querySelectorAll('.aba').forEach(b => b.addEventListener('click', () => abrirAba(b.dataset.aba)));

// =====================================================================
// Cadastros
// =====================================================================
function nomeSegmento(slug) { return (segmentos.find(s => s.slug === slug) || {}).nome || slug; }

function linkWhats(tel) {
  let d = String(tel || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.length <= 11) d = '55' + d;
  return `https://wa.me/${d}`;
}

async function carregarCadastros() {
  const { data, error } = await sb.from('perfis').select('*').order('criado_em', { ascending: false });
  if (error) return erro(error);
  perfis = data;
  desenharCadastros();
}

function desenharCadastros() {
  const pendentes = perfis.filter(p => p.status === 'pendente').length;
  const badge = document.getElementById('num-pendentes');
  badge.textContent = pendentes;
  badge.hidden = pendentes === 0;

  const contar = s => perfis.filter(p => s === 'todos' || p.status === s).length;
  const filtros = [['pendente', 'Aguardando'], ['aprovado', 'Aprovados'], ['recusado', 'Recusados'], ['todos', 'Todos']];
  document.getElementById('filtro-cad').innerHTML = filtros.map(([v, rotulo]) => `
    <button type="button" class="filtro" data-filtro="${v}" aria-pressed="${v === filtroCad}">${rotulo}<span class="num">${contar(v)}</span></button>
  `).join('');

  const lista = perfis.filter(p => filtroCad === 'todos' || p.status === filtroCad);
  const caixa = document.getElementById('lista-cad');
  if (!lista.length) {
    caixa.innerHTML = `<p class="vazio">${filtroCad === 'pendente' ? 'Nenhum cadastro aguardando aprovação.' : 'Nenhum cadastro aqui.'}</p>`;
    return;
  }

  caixa.innerHTML = lista.map(p => {
    const souEu = p.id === eu.id;
    const botoes = [];
    if (p.status === 'pendente') {
      botoes.push(`<button class="btn btn--mini" data-acao="aprovar" data-id="${p.id}">Aprovar</button>`);
      botoes.push(`<button class="btn btn--mini btn--linha" data-acao="recusar" data-id="${p.id}">Recusar</button>`);
    } else if (p.status === 'recusado') {
      botoes.push(`<button class="btn btn--mini" data-acao="aprovar" data-id="${p.id}">Aprovar</button>`);
      botoes.push(`<button class="btn btn--mini btn--linha" data-acao="pendente" data-id="${p.id}">Voltar para "aguardando"</button>`);
    } else if (!souEu) {
      if (p.papel === 'admin') {
        botoes.push(`<button class="btn btn--mini btn--linha" data-acao="cliente" data-id="${p.id}">Tirar de administrador</button>`);
      } else {
        botoes.push(`<button class="btn btn--mini btn--linha" data-acao="remover" data-id="${p.id}">Remover acesso</button>`);
        botoes.push(`<button class="link-simples" data-acao="admin" data-id="${p.id}">Tornar administrador</button>`);
      }
    }
    const whats = linkWhats(p.telefone);
    return `
      <article class="cadastro">
        <div>
          <p style="margin:0 0 6px">
            <span class="selo selo--${p.status}">${SITUACAO[p.status]}</span>
            ${p.papel === 'admin' ? '<span class="selo selo--admin">Administrador</span>' : ''}
            ${souEu ? '<small>(você)</small>' : ''}
          </p>
          <h3>${esc(p.nome)}</h3>
          <p class="cadastro__empresa">${esc(p.empresa)}</p>
          <dl>
            <dt>E-mail</dt><dd><a href="mailto:${esc(p.email)}">${esc(p.email)}</a></dd>
            <dt>Telefone</dt><dd>${esc(p.telefone || '-')} ${whats ? `· <a href="${whats}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</dd>
            ${p.cnpj ? `<dt>CNPJ</dt><dd>${esc(p.cnpj)}</dd>` : ''}
            <dt>Segmentos</dt><dd>${esc((p.segmentos || []).map(nomeSegmento).join(', ') || '-')}</dd>
            <dt>Informativos</dt><dd>${p.aceita_informativos ? 'Aceitou receber' : 'Não quer receber'}</dd>
            <dt>Cadastro</dt><dd>${dataBR(p.criado_em, true)}</dd>
            ${p.analisado_em ? `<dt>Analisado</dt><dd>${dataBR(p.analisado_em, true)}</dd>` : ''}
          </dl>
        </div>
        <div class="cadastro__acoes">${botoes.join('')}</div>
      </article>`;
  }).join('');
}

document.getElementById('filtro-cad').addEventListener('click', e => {
  const b = e.target.closest('[data-filtro]');
  if (!b) return;
  filtroCad = b.dataset.filtro;
  desenharCadastros();
});

document.getElementById('lista-cad').addEventListener('click', async e => {
  const b = e.target.closest('[data-acao]');
  if (!b) return;
  const p = perfis.find(x => x.id === b.dataset.id);
  if (!p) return;
  const nome = p.nome;
  let chamada, ok;
  switch (b.dataset.acao) {
    case 'aprovar':
      chamada = () => sb.rpc('analisar_cadastro', { p_id: p.id, p_status: 'aprovado' });
      ok = `<strong>${esc(nome)}</strong> foi aprovado e já pode acessar a biblioteca. Que tal avisar pelo WhatsApp?`;
      break;
    case 'recusar':
      if (!confirm(`Recusar o cadastro de ${nome}?`)) return;
      chamada = () => sb.rpc('analisar_cadastro', { p_id: p.id, p_status: 'recusado' });
      ok = `O cadastro de <strong>${esc(nome)}</strong> foi recusado.`;
      break;
    case 'pendente':
      chamada = () => sb.rpc('analisar_cadastro', { p_id: p.id, p_status: 'pendente' });
      ok = `O cadastro de <strong>${esc(nome)}</strong> voltou para "aguardando".`;
      break;
    case 'remover':
      if (!confirm(`Remover o acesso de ${nome} à biblioteca?`)) return;
      chamada = () => sb.rpc('analisar_cadastro', { p_id: p.id, p_status: 'recusado' });
      ok = `<strong>${esc(nome)}</strong> não tem mais acesso à biblioteca.`;
      break;
    case 'admin':
      if (!confirm(`${nome} vai poder aprovar cadastros, mexer na biblioteca e publicar notas. Confirmar?`)) return;
      chamada = () => sb.rpc('definir_papel', { p_id: p.id, p_papel: 'admin' });
      ok = `<strong>${esc(nome)}</strong> agora é administrador.`;
      break;
    case 'cliente':
      if (!confirm(`Tirar ${nome} de administrador?`)) return;
      chamada = () => sb.rpc('definir_papel', { p_id: p.id, p_papel: 'cliente' });
      ok = `<strong>${esc(nome)}</strong> não é mais administrador.`;
      break;
    default: return;
  }
  b.disabled = true;
  const { error } = await chamada();
  if (error) { b.disabled = false; return erro(error); }
  await carregarCadastros();
  avisar('ok', ok);
});

// Planilha (CSV) com quem aceitou receber informativos
document.getElementById('exportar').addEventListener('click', () => {
  const lista = perfis.filter(p => p.aceita_informativos);
  if (!lista.length) { avisar('info', 'Ninguém aceitou receber informativos até agora.'); return; }
  const cel = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const linhas = [['Nome', 'Empresa', 'E-mail', 'Telefone', 'Segmentos', 'Situação do cadastro', 'Aceitou em']]
    .concat(lista.map(p => [
      p.nome, p.empresa, p.email, p.telefone,
      (p.segmentos || []).map(nomeSegmento).join(', '),
      SITUACAO[p.status], dataBR(p.informativos_atualizado_em || p.criado_em, true)
    ]));
  const csv = '﻿' + linhas.map(l => l.map(cel).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `informativos-diretriz-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});

// =====================================================================
// Biblioteca
// =====================================================================
const formDoc = document.getElementById('form-doc');
const formSeg = document.getElementById('form-seg');

async function carregarBiblioteca() {
  const [rSeg, rDoc] = await Promise.all([
    sb.from('segmentos').select('*').order('ordem'),
    sb.from('documentos').select('*').order('ano', { ascending: false, nullsFirst: false }).order('titulo')
  ]);
  if (rSeg.error || rDoc.error) return erro(rSeg.error || rDoc.error);
  segmentos = rSeg.data;
  docs = rDoc.data;

  const selSeg = formDoc.segmento_id;
  const escolhido = selSeg.value;
  selSeg.innerHTML = segmentos.map(s => `<option value="${s.id}">${esc(s.nome)}</option>`).join('');
  if (escolhido) selSeg.value = escolhido;
  desenharDocs();
}

function desenharDocs() {
  document.getElementById('total-docs').textContent =
    docs.length === 1 ? '1 legislação' : `${docs.length} legislações`;
  const caixa = document.getElementById('lista-docs');
  if (!docs.length) { caixa.innerHTML = '<p class="vazio">A biblioteca ainda está vazia. Adicione a primeira legislação ao lado.</p>'; return; }
  caixa.innerHTML = segmentos.map(s => {
    const doSeg = docs.filter(d => d.segmento_id === s.id);
    return `
      <h3 class="prateleira-admin">${esc(s.nome)} <small>(${doSeg.length})</small></h3>
      ${doSeg.length ? `<ul class="lista-admin">${doSeg.map(d => `
        <li>
          <div>
            <strong>${esc(d.titulo)}</strong>
            <small>${esc(referencia(d) || 'Sem número')}${d.arquivo_path ? ' · PDF' : ''}${d.link_externo ? ' · link' : ''}</small>
          </div>
          <div class="doc__acoes">
            <button class="btn btn--mini btn--linha" data-editar-doc="${d.id}">Editar</button>
            <button class="link-simples" data-excluir-doc="${d.id}">Excluir</button>
          </div>
        </li>`).join('')}</ul>` : '<p class="ajuda">Nenhuma legislação neste segmento.</p>'}`;
  }).join('');
}

function limparFormDoc() {
  formDoc.reset();
  formDoc.doc_id.value = '';
  document.getElementById('titulo-form-doc').textContent = 'Adicionar legislação';
  document.getElementById('cancelar-doc').hidden = true;
  document.getElementById('caixa-remover').hidden = true;
}

function editarDoc(id) {
  const d = docs.find(x => x.id === id);
  if (!d) return;
  limparFormDoc();
  formDoc.doc_id.value = d.id;
  formDoc.segmento_id.value = d.segmento_id;
  formDoc.tipo.value = TIPOS.includes(d.tipo) ? d.tipo : 'Outro';
  formDoc.numero.value = d.numero || '';
  formDoc.ano.value = d.ano || '';
  formDoc.titulo.value = d.titulo;
  formDoc.descricao.value = d.descricao || '';
  formDoc.link_externo.value = d.link_externo || '';
  if (d.arquivo_path) {
    document.getElementById('caixa-remover').hidden = false;
    document.getElementById('arquivo-atual').textContent = `Arquivo atual: ${d.arquivo_nome || 'PDF'}. Para trocar, é só escolher outro PDF acima.`;
  }
  document.getElementById('titulo-form-doc').textContent = 'Editar legislação';
  document.getElementById('cancelar-doc').hidden = false;
  formDoc.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

formDoc.addEventListener('submit', async e => {
  e.preventDefault();
  esconder(msg);
  const id = Number(formDoc.doc_id.value) || null;
  const atual = id ? docs.find(d => d.id === id) : null;
  const titulo = formDoc.titulo.value.trim();
  const ano = formDoc.ano.value.trim();
  const link = formDoc.link_externo.value.trim();
  const arquivo = formDoc.arquivo.files[0] || null;
  const removerArquivo = formDoc.remover_arquivo.checked && !arquivo;

  const problemas = [];
  if (!titulo) problemas.push('Preencha o título.');
  if (ano && !/^(19|20)\d{2}$/.test(ano)) problemas.push('O ano precisa ter 4 números (ex.: 2022).');
  if (link && !/^https?:\/\//i.test(link)) problemas.push('O link precisa começar com https://');
  if (arquivo && arquivo.type !== 'application/pdf') problemas.push('O arquivo precisa ser PDF.');
  if (arquivo && arquivo.size > 20 * 1024 * 1024) problemas.push('O PDF passa de 20 MB.');
  const vaiTerArquivo = arquivo || (atual && atual.arquivo_path && !removerArquivo);
  if (!link && !vaiTerArquivo) problemas.push('Informe o link do site oficial, o PDF ou os dois.');
  if (problemas.length) { avisar('erro', problemas.map(esc).join('<br>')); return; }

  const botao = formDoc.querySelector('button[type=submit]');
  botao.disabled = true;
  try {
    let caminho = atual ? atual.arquivo_path : null;
    let nomeArquivo = atual ? atual.arquivo_nome : null;
    let enviado = null;

    if (arquivo) {
      const seg = segmentos.find(s => s.id === Number(formDoc.segmento_id.value));
      enviado = `${seg ? seg.slug : 'geral'}/${Date.now()}-${slugDe(arquivo.name.replace(/\.pdf$/i, ''))}.pdf`;
      const { error } = await sb.storage.from('biblioteca').upload(enviado, arquivo, { contentType: 'application/pdf', upsert: false });
      if (error) throw error;
      caminho = enviado;
      nomeArquivo = arquivo.name;
    } else if (removerArquivo) {
      caminho = null;
      nomeArquivo = null;
    }

    const linha = {
      segmento_id: Number(formDoc.segmento_id.value),
      tipo: formDoc.tipo.value,
      numero: formDoc.numero.value.trim() || null,
      ano: ano ? Number(ano) : null,
      titulo,
      descricao: formDoc.descricao.value.trim() || null,
      link_externo: link || null,
      arquivo_path: caminho,
      arquivo_nome: nomeArquivo
    };
    const { error } = id
      ? await sb.from('documentos').update(linha).eq('id', id)
      : await sb.from('documentos').insert(linha);
    if (error) {
      if (enviado) await sb.storage.from('biblioteca').remove([enviado]);
      throw error;
    }
    // O PDF antigo sai do armazenamento quando foi trocado ou removido
    if (atual && atual.arquivo_path && atual.arquivo_path !== caminho) {
      await sb.storage.from('biblioteca').remove([atual.arquivo_path]);
    }

    limparFormDoc();
    await carregarBiblioteca();
    avisar('ok', id ? 'Legislação atualizada.' : `<strong>${esc(titulo)}</strong> foi adicionada à biblioteca.`);
  } catch (e2) {
    erro(e2);
  } finally {
    botao.disabled = false;
  }
});

document.getElementById('cancelar-doc').addEventListener('click', limparFormDoc);

document.getElementById('lista-docs').addEventListener('click', async e => {
  const editar = e.target.closest('[data-editar-doc]');
  if (editar) { editarDoc(Number(editar.dataset.editarDoc)); return; }
  const excluir = e.target.closest('[data-excluir-doc]');
  if (!excluir) return;
  const d = docs.find(x => x.id === Number(excluir.dataset.excluirDoc));
  if (!d || !confirm(`Excluir "${d.titulo}" da biblioteca?`)) return;
  const { error } = await sb.from('documentos').delete().eq('id', d.id);
  if (error) return erro(error);
  if (d.arquivo_path) await sb.storage.from('biblioteca').remove([d.arquivo_path]);
  if (Number(formDoc.doc_id.value) === d.id) limparFormDoc();
  await carregarBiblioteca();
  avisar('ok', 'Legislação excluída.');
});

formSeg.addEventListener('submit', async e => {
  e.preventDefault();
  const nome = formSeg.nome.value.trim();
  if (!nome) { avisar('erro', 'Digite o nome do novo segmento.'); return; }
  const slug = slugDe(nome);
  if (segmentos.some(s => s.slug === slug)) { avisar('erro', 'Esse segmento já existe.'); return; }
  const ordem = Math.max(0, ...segmentos.map(s => s.ordem)) + 1;
  const { error } = await sb.from('segmentos').insert({ nome, slug, ordem });
  if (error) return erro(error);
  formSeg.reset();
  await carregarBiblioteca();
  avisar('ok', `Segmento <strong>${esc(nome)}</strong> criado.`);
});

// =====================================================================
// Notas
// =====================================================================
const formNota = document.getElementById('form-nota');
const blocoLista = document.getElementById('bloco-lista-notas');
const blocoEditor = document.getElementById('bloco-editor');

async function carregarNotas() {
  const { data, error } = await sb.from('notas')
    .select('id, titulo, slug, resumo, publicada, publicada_em, atualizado_em')
    .order('atualizado_em', { ascending: false });
  if (error) return erro(error);
  notas = data;
  const lista = document.getElementById('lista-notas');
  if (!notas.length) {
    lista.innerHTML = '<li class="vazio" style="display:block">Nenhuma nota ainda. Clique em "Escrever nova nota".</li>';
    return;
  }
  lista.innerHTML = notas.map(n => `
    <li>
      <div>
        <strong>${esc(n.titulo)}</strong>
        <small>${n.publicada
          ? `<span class="selo selo--aprovado">Publicada</span> em ${dataBR(n.publicada_em)}`
          : '<span class="selo selo--rascunho">Rascunho</span>'} · alterada em ${dataBR(n.atualizado_em, true)}</small>
      </div>
      <div class="doc__acoes">
        ${n.publicada ? `<a class="link-simples" href="nota.html?n=${encodeURIComponent(n.slug)}" target="_blank" rel="noopener">Ver no site</a>` : ''}
        <button class="btn btn--mini btn--linha" data-editar-nota="${n.id}">Editar</button>
        <button class="link-simples" data-excluir-nota="${n.id}">Excluir</button>
      </div>
    </li>`).join('');
}

function prepararEditor() {
  if (quill) return true;
  if (!window.Quill) { avisar('erro', 'Não foi possível carregar o editor de texto. Verifique a internet e recarregue a página.'); return false; }
  quill = new window.Quill('#editor', {
    theme: 'snow',
    placeholder: 'Escreva aqui o texto da nota…',
    modules: {
      toolbar: [
        [{ header: [2, 3, false] }],
        ['bold', 'italic', 'underline'],
        [{ list: 'ordered' }, { list: 'bullet' }],
        ['blockquote', 'link'],
        ['clean']
      ]
    }
  });
  return true;
}

async function abrirEditor(id) {
  if (!prepararEditor()) return;
  formNota.reset();
  formNota.nota_id.value = '';
  quill.setContents([]);
  document.getElementById('titulo-editor').textContent = id ? 'Editar nota' : 'Nova nota';
  if (id) {
    const { data, error } = await sb.from('notas').select('*').eq('id', id).single();
    if (error) return erro(error);
    formNota.nota_id.value = data.id;
    formNota.titulo.value = data.titulo;
    formNota.resumo.value = data.resumo || '';
    formNota.publicada.checked = data.publicada;
    quill.clipboard.dangerouslyPasteHTML(data.conteudo || '');
  }
  blocoLista.hidden = true;
  blocoEditor.hidden = false;
  esconder(msg);
  formNota.titulo.focus();
}

function fecharEditor() {
  blocoEditor.hidden = true;
  blocoLista.hidden = false;
}

formNota.addEventListener('submit', async e => {
  e.preventDefault();
  esconder(msg);
  const id = Number(formNota.nota_id.value) || null;
  const titulo = formNota.titulo.value.trim();
  if (!titulo) { avisar('erro', 'Preencha o título da nota.'); return; }
  if (!quill.getText().trim()) { avisar('erro', 'Escreva o texto da nota.'); return; }

  const publicada = formNota.publicada.checked;
  const linha = {
    titulo,
    resumo: formNota.resumo.value.trim() || null,
    conteudo: quill.getSemanticHTML().replace(/&nbsp;/g, ' '),
    publicada
  };
  const atual = id ? notas.find(n => n.id === id) : null;
  if (publicada && !(atual && atual.publicada_em)) linha.publicada_em = new Date().toISOString();

  const botao = formNota.querySelector('button[type=submit]');
  botao.disabled = true;
  try {
    let resposta;
    if (id) {
      resposta = await sb.from('notas').update(linha).eq('id', id);
    } else {
      linha.slug = slugDe(titulo);
      resposta = await sb.from('notas').insert(linha);
      if (resposta.error && resposta.error.code === '23505') {
        linha.slug += '-' + Date.now().toString(36).slice(-4);
        resposta = await sb.from('notas').insert(linha);
      }
    }
    if (resposta.error) throw resposta.error;
    fecharEditor();
    await carregarNotas();
    avisar('ok', publicada
      ? `A nota <strong>${esc(titulo)}</strong> está publicada no site.`
      : `A nota <strong>${esc(titulo)}</strong> foi salva como rascunho.`);
  } catch (e2) {
    erro(e2);
  } finally {
    botao.disabled = false;
  }
});

document.getElementById('nova-nota').addEventListener('click', () => abrirEditor(null));
document.getElementById('cancelar-nota').addEventListener('click', fecharEditor);
document.getElementById('lista-notas').addEventListener('click', async e => {
  const editar = e.target.closest('[data-editar-nota]');
  if (editar) { abrirEditor(Number(editar.dataset.editarNota)); return; }
  const excluir = e.target.closest('[data-excluir-nota]');
  if (!excluir) return;
  const n = notas.find(x => x.id === Number(excluir.dataset.excluirNota));
  if (!n || !confirm(`Excluir a nota "${n.titulo}"? Não dá para desfazer.`)) return;
  const { error } = await sb.from('notas').delete().eq('id', n.id);
  if (error) return erro(error);
  await carregarNotas();
  avisar('ok', 'Nota excluída.');
});

// =====================================================================
// Início
// =====================================================================
async function iniciar() {
  if (!configurado) { aviso(msg, 'info', 'O painel estará disponível quando o banco de dados de produção for criado.'); return; }
  try { eu = await meuPerfil(); } catch (e) { return erro(e); }
  if (!eu) { location.replace('entrar.html'); return; }
  if (eu.papel !== 'admin') { location.replace('biblioteca.html'); return; }

  formDoc.tipo.innerHTML = TIPOS.map(t => `<option>${t}</option>`).join('');
  document.getElementById('sair').addEventListener('click', async () => {
    await sb.auth.signOut();
    location.replace('entrar.html');
  });
  document.getElementById('painel').hidden = false;

  await carregarBiblioteca();   // também carrega os segmentos usados nos cadastros
  await Promise.all([carregarCadastros(), carregarNotas()]);
  abrirAba(location.hash.slice(1));
}

iniciar();
