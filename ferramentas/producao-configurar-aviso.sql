-- =====================================================================
-- PRODUÇÃO: liga o aviso por e-mail de cadastro novo.
--
-- Rodar UMA vez no Supabase de produção (menu "SQL Editor"), DEPOIS de:
--   1. criar a conta no Brevo e verificar o remetente diretriz.quimica@uol.com.br;
--   2. gerar uma chave de API no Brevo (SMTP & API > API Keys).
--
-- Troque COLE_AQUI_A_CHAVE_DO_BREVO pela chave, direto no SQL Editor.
-- NUNCA salve a chave neste arquivo nem mande por chat.
-- =====================================================================

select vault.create_secret('brevo',                       'aviso_provedor');
select vault.create_secret('COLE_AQUI_A_CHAVE_DO_BREVO',  'aviso_chave');
select vault.create_secret('diretriz.quimica@uol.com.br', 'aviso_destino');
select vault.create_secret('diretriz.quimica@uol.com.br', 'aviso_remetente');
-- Quando o site tiver o domínio próprio, trocar este endereço:
select vault.create_secret('https://diretrizquimica.github.io/painel.html#cadastros', 'aviso_link_painel');


-- ---------------------------------------------------------------------
-- Para TROCAR um valor depois (ex.: chave nova ou endereço do painel):
--   select vault.update_secret(
--     (select id from vault.secrets where name = 'aviso_link_painel'),
--     'https://www.diretrizquimica.com.br/painel.html#cadastros');
--
-- Para TESTAR o envio com um cadastro que já existe:
--   select public.enviar_aviso_cadastro((select id from public.perfis order by criado_em desc limit 1));
--
-- Para VER se o Brevo aceitou (201 = enviado):
--   select status_code, content from net._http_response order by id desc limit 5;
-- ---------------------------------------------------------------------
