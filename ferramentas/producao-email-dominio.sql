-- =====================================================================
-- PRODUÇÃO: e-mails saindo pelo domínio próprio (diretrizquimica.com.br)
-- Rodar SÓ DEPOIS de:
--   1. o domínio estar "Autenticado" no Brevo;
--   2. o remetente contato@diretrizquimica.com.br estar cadastrado no Brevo.
-- Colar tudo no SQL Editor > "Run". Junta a migração 20261222120000 + Vault.
-- =====================================================================

create or replace function public.enviar_email(
  p_para            text,
  p_assunto         text,
  p_html            text,
  p_nome_remetente  text default 'Diretriz Consultoria Química',
  p_responder_email text default null,
  p_responder_nome  text default null)
returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  provedor  text := public.config_aviso('aviso_provedor');
  remetente text := coalesce(public.config_aviso('aviso_remetente'), public.config_aviso('aviso_destino'));
  corpo     jsonb;
  pedido    bigint;
begin
  -- Sem "responder para" informado: a resposta vai para o e-mail da Diretriz
  if p_responder_email is null then
    p_responder_email := public.config_aviso('aviso_destino');
    p_responder_nome  := coalesce(p_responder_nome, 'Diretriz Consultoria Química');
  end if;

  if provedor is null or remetente is null then
    raise exception 'Envio de e-mail não configurado (aviso_provedor / aviso_remetente).';
  end if;

  if provedor = 'brevo' then
    corpo := jsonb_build_object(
      'sender',      jsonb_build_object('name', p_nome_remetente, 'email', remetente),
      'to',          jsonb_build_array(jsonb_build_object('email', p_para)),
      'subject',     p_assunto,
      'htmlContent', p_html);
    if p_responder_email is not null then
      corpo := corpo || jsonb_build_object('replyTo',
        jsonb_build_object('email', p_responder_email, 'name', coalesce(p_responder_nome, p_responder_email)));
    end if;
    select net.http_post(
      url     := 'https://api.brevo.com/v3/smtp/email',
      headers := jsonb_build_object(
                   'api-key', public.config_aviso('aviso_chave'),
                   'Content-Type', 'application/json',
                   'accept', 'application/json'),
      body    := corpo
    ) into pedido;

  elsif provedor = 'mailpit' then
    -- Ambiente local: cai na caixa de e-mails de teste (nada sai do computador)
    corpo := jsonb_build_object(
      'From',    jsonb_build_object('Email', remetente, 'Name', p_nome_remetente),
      'To',      jsonb_build_array(jsonb_build_object('Email', p_para)),
      'Subject', p_assunto,
      'HTML',    p_html);
    if p_responder_email is not null then
      corpo := corpo || jsonb_build_object('ReplyTo', jsonb_build_array(
        jsonb_build_object('Email', p_responder_email, 'Name', coalesce(p_responder_nome, p_responder_email))));
    end if;
    select net.http_post(
      url     := 'http://supabase_inbucket_diretriz-site:8025/api/v1/send',
      headers := jsonb_build_object('Content-Type', 'application/json'),
      body    := corpo
    ) into pedido;

  else
    raise exception 'Provedor de e-mail desconhecido: %', provedor;
  end if;

  return pedido;
end;
$$;
revoke execute on function public.enviar_email(text, text, text, text, text, text) from public, anon, authenticated;

-- Remetente novo (quem responder cai no e-mail da Diretriz, o aviso_destino)
select vault.update_secret(
  (select id from vault.secrets where name = 'aviso_remetente'),
  'contato@diretrizquimica.com.br');

-- Conferência: deve mostrar o remetente novo e o e-mail da Diretriz
select
  (select decrypted_secret from vault.decrypted_secrets where name = 'aviso_remetente') as remetente,
  (select decrypted_secret from vault.decrypted_secrets where name = 'aviso_destino')   as responder_para;
