-- =====================================================================
-- Dados de EXEMPLO, só para o ambiente local (supabase start / db reset).
-- Não são enviados para a produção.
-- Os usuários de teste são criados por ferramentas/criar-usuarios-teste.ps1
-- =====================================================================

-- Aviso de cadastro novo: no computador vai para a caixa de e-mails de teste (Mailpit).
-- Na produção: provedor 'brevo', chave do Brevo e destino diretriz.quimica@uol.com.br.
select vault.create_secret('mailpit',                                       'aviso_provedor');
select vault.create_secret('avisos.diretriz@example.com',                   'aviso_destino');
select vault.create_secret('site.diretriz@example.com',                     'aviso_remetente');
select vault.create_secret('http://127.0.0.1:5500/painel.html#cadastros',   'aviso_link_painel');
-- Endereço da API (usado no link dos e-mails de confirmação e senha nova)
select vault.create_secret('http://127.0.0.1:54321',                       'supabase_url');

insert into public.documentos (segmento_id, titulo, tipo, numero, ano, descricao, link_externo) values
  ((select id from public.segmentos where slug = 'cosmeticos'),
   '[Exemplo] Boas Práticas de Fabricação de cosméticos', 'RDC', '000', 2025,
   'Legislação de exemplo para testar a biblioteca. Na produção, a Diretriz cadastra as legislações reais.',
   'https://www.gov.br/anvisa'),
  ((select id from public.segmentos where slug = 'cosmeticos'),
   '[Exemplo] Rotulagem de produtos de higiene pessoal, cosméticos e perfumes', 'RDC', '001', 2024,
   'Exemplo de comentário da Diretriz sobre a legislação.',
   'https://www.gov.br/anvisa'),
  ((select id from public.segmentos where slug = 'saneantes'),
   '[Exemplo] Registro e notificação de saneantes', 'RDC', '002', 2023,
   null,
   'https://www.gov.br/anvisa'),
  ((select id from public.segmentos where slug = 'geral'),
   '[Exemplo] Lei de vigilância sanitária', 'Lei', '0000', 1976,
   'Exemplo de legislação geral, comum a todos os segmentos.',
   'https://www.gov.br/anvisa');

insert into public.notas (titulo, slug, resumo, conteudo, publicada, publicada_em) values
  ('[Exemplo] Bem-vindo às Notas da Diretriz',
   'exemplo-bem-vindo-as-notas-da-diretriz',
   'Nota de exemplo para testar a página de notas. Na produção, a Diretriz escreve as notas reais pelo painel.',
   '<p>Esta é uma <strong>nota de exemplo</strong>, usada só para testar o site no computador.</p><h2>Como as notas funcionam</h2><p>A Diretriz escreve as notas pelo painel, com títulos, listas e links:</p><ul><li>comentários sobre novas legislações;</li><li>orientações para o dia a dia da regularização;</li><li>novidades sobre matérias-primas.</li></ul><blockquote>As notas publicadas ficam abertas para todos os visitantes do site.</blockquote>',
   true, now() - interval '2 days'),
  ('[Exemplo] Rascunho que ninguém vê',
   'exemplo-rascunho',
   'Esta nota está como rascunho e não aparece no site.',
   '<p>Rascunho de exemplo.</p>',
   false, null);
