-- =====================================================================
-- PRODUÇÃO: e-mails do site pelo Brevo (API) + resumo mensal para a Diretriz
-- Rodar UMA vez no SQL Editor: colar tudo > "Run".
-- Depois LIGAR o hook: Authentication > Auth Hooks > Send Email > Postgres
--   > schema public > função enviar_email_auth.
-- Junta a migração 20261214120000 + a configuração da produção.
-- =====================================================================

-- =====================================================================
-- E-mails do site pelo Brevo (API) + resumo mensal para a Diretriz
--
-- Por quê: o Brevo desativa chaves paradas há 90 dias. Antes eram duas
-- (SMTP para os e-mails do login e API para o aviso de cadastro).
-- Agora TODOS os e-mails saem pela chave da API, e o resumo mensal
-- (todo dia 1º) garante que ela nunca fica 90 dias parada.
--
--   1. enviar_email        envio genérico (Brevo na produção, Mailpit no computador)
--   2. enviar_email_auth   "Send Email Hook" do Supabase Auth: confirmação de
--                          cadastro e "esqueci minha senha" em português
--   3. enviar_resumo_mensal resumo do mês para a Diretriz (pg_cron, dia 1º às 9h)
--
-- Configuração nova no cofre (Vault): supabase_url = endereço da API do projeto.
-- Depois de aplicar, LIGAR o hook: Authentication > Auth Hooks > Send Email >
-- Postgres > public.enviar_email_auth.
-- =====================================================================

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;


-- Codifica um texto para usar dentro de um endereço (URL)
create or replace function public.url_cod(p text)
returns text
language plpgsql immutable set search_path = ''
as $$
declare
  b bytea := convert_to(coalesce(p, ''), 'UTF8');
  r text := '';
  c int;
begin
  for i in 0 .. length(b) - 1 loop
    c := get_byte(b, i);
    if (c between 48 and 57) or (c between 65 and 90) or (c between 97 and 122) or c in (45, 46, 95, 126) then
      r := r || chr(c);
    else
      r := r || '%' || upper(lpad(to_hex(c), 2, '0'));
    end if;
  end loop;
  return r;
end;
$$;


-- 1. Envio genérico de e-mail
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


-- 2. E-mails do login (Send Email Hook do Supabase Auth)
create or replace function public.enviar_email_auth(event jsonb)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  tipo    text := event -> 'email_data' ->> 'email_action_type';
  hash    text := event -> 'email_data' ->> 'token_hash';
  codigo  text := event -> 'email_data' ->> 'token';
  volta   text := coalesce(nullif(event -> 'email_data' ->> 'redirect_to', ''), event -> 'email_data' ->> 'site_url');
  para    text := event -> 'user' ->> 'email';
  api     text := public.config_aviso('supabase_url');
  link    text;
  assunto text;
  html    text;
begin
  if api is null then
    return jsonb_build_object('error', jsonb_build_object('http_code', 500,
      'message', 'Envio de e-mail não configurado (supabase_url).'));
  end if;

  -- Mesmo link que o Supabase monta nos modelos de e-mail ({{ .ConfirmationURL }})
  link := rtrim(api, '/') || '/auth/v1/verify' || chr(63)
       || 'token=' || public.url_cod(hash)
       || '&type=' || public.url_cod(tipo)
       || '&redirect_to=' || public.url_cod(volta);

  if tipo = 'signup' then
    assunto := 'Confirme o seu e-mail | Diretriz';
    html := replace($tpl$<!doctype html>
<html lang="pt-BR">
<body style="margin:0;padding:0;background:#f4f0e8;font-family:Arial,Helvetica,sans-serif;color:#36443e;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f0e8;padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fbf9f4;border:1px solid #d9d1c1;border-radius:10px;">
        <tr><td style="padding:28px 32px 8px;">
          <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:26px;color:#14241e;">Diretriz</p>
          <p style="margin:2px 0 0;font-size:12px;color:#67716b;">Consultoria Química e Representações</p>
        </td></tr>
        <tr><td style="padding:16px 32px 8px;">
          <h1 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:24px;color:#14241e;">Confirme o seu e-mail</h1>
          <p style="margin:0 0 16px;font-size:16px;line-height:1.5;">Recebemos o seu cadastro na área do cliente da Diretriz. Para continuar, confirme que este e-mail é seu:</p>
          <p style="margin:0 0 20px;">
            <a href="__LINK__" style="display:inline-block;padding:13px 22px;background:#1d4a3b;color:#f4f0e8;text-decoration:none;border-radius:6px;font-size:16px;">Confirmar meu e-mail</a>
          </p>
          <p style="margin:0 0 16px;font-size:15px;line-height:1.5;">Depois disso, a Diretriz analisa o seu cadastro e libera o acesso à biblioteca de legislações.</p>
          <p style="margin:0 0 8px;font-size:13px;line-height:1.5;color:#67716b;">Se você não fez este cadastro, é só ignorar esta mensagem.</p>
        </td></tr>
        <tr><td style="padding:16px 32px 24px;border-top:1px solid #d9d1c1;font-size:12px;color:#67716b;">
          Diretriz Consultoria Química e Representações Ltda · Lauro de Freitas - BA<br>
          (71) 3374-7541 · diretriz.quimica@uol.com.br
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>$tpl$, '__LINK__', public.html_esc(link));

  elsif tipo = 'recovery' then
    assunto := 'Criar uma senha nova | Diretriz';
    html := replace($tpl$<!doctype html>
<html lang="pt-BR">
<body style="margin:0;padding:0;background:#f4f0e8;font-family:Arial,Helvetica,sans-serif;color:#36443e;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f0e8;padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fbf9f4;border:1px solid #d9d1c1;border-radius:10px;">
        <tr><td style="padding:28px 32px 8px;">
          <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:26px;color:#14241e;">Diretriz</p>
          <p style="margin:2px 0 0;font-size:12px;color:#67716b;">Consultoria Química e Representações</p>
        </td></tr>
        <tr><td style="padding:16px 32px 8px;">
          <h1 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:24px;color:#14241e;">Criar uma senha nova</h1>
          <p style="margin:0 0 16px;font-size:16px;line-height:1.5;">Recebemos um pedido para criar uma senha nova para a sua conta na área do cliente da Diretriz.</p>
          <p style="margin:0 0 20px;">
            <a href="__LINK__" style="display:inline-block;padding:13px 22px;background:#1d4a3b;color:#f4f0e8;text-decoration:none;border-radius:6px;font-size:16px;">Criar senha nova</a>
          </p>
          <p style="margin:0 0 8px;font-size:13px;line-height:1.5;color:#67716b;">Se você não pediu isso, é só ignorar esta mensagem: a sua senha atual continua valendo.</p>
        </td></tr>
        <tr><td style="padding:16px 32px 24px;border-top:1px solid #d9d1c1;font-size:12px;color:#67716b;">
          Diretriz Consultoria Química e Representações Ltda · Lauro de Freitas - BA<br>
          (71) 3374-7541 · diretriz.quimica@uol.com.br
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>$tpl$, '__LINK__', public.html_esc(link));

  elsif tipo in ('magiclink', 'invite', 'email') then
    assunto := 'Acesso à área do cliente | Diretriz';
    html := replace($tpl$<!doctype html>
<html lang="pt-BR">
<body style="margin:0;padding:0;background:#f4f0e8;font-family:Arial,Helvetica,sans-serif;color:#36443e;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f0e8;padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fbf9f4;border:1px solid #d9d1c1;border-radius:10px;">
        <tr><td style="padding:28px 32px 8px;">
          <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:26px;color:#14241e;">Diretriz</p>
          <p style="margin:2px 0 0;font-size:12px;color:#67716b;">Consultoria Química e Representações</p>
        </td></tr>
        <tr><td style="padding:16px 32px 8px;">
          <h1 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:24px;color:#14241e;">Acesso à área do cliente</h1>
          <p style="margin:0 0 16px;font-size:16px;line-height:1.5;">Use o botão abaixo para entrar na área do cliente da Diretriz.</p>
          <p style="margin:0 0 20px;">
            <a href="__LINK__" style="display:inline-block;padding:13px 22px;background:#1d4a3b;color:#f4f0e8;text-decoration:none;border-radius:6px;font-size:16px;">Entrar na área do cliente</a>
          </p>
          <p style="margin:0 0 8px;font-size:13px;line-height:1.5;color:#67716b;">Se você não pediu este acesso, é só ignorar esta mensagem.</p>
        </td></tr>
        <tr><td style="padding:16px 32px 24px;border-top:1px solid #d9d1c1;font-size:12px;color:#67716b;">
          Diretriz Consultoria Química e Representações Ltda · Lauro de Freitas - BA<br>
          (71) 3374-7541 · diretriz.quimica@uol.com.br
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>$tpl$, '__LINK__', public.html_esc(link));

  elsif tipo = 'reauthentication' then
    assunto := 'Código de confirmação | Diretriz';
    html := replace($tpl$<!doctype html>
<html lang="pt-BR">
<body style="margin:0;padding:0;background:#f4f0e8;font-family:Arial,Helvetica,sans-serif;color:#36443e;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f0e8;padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fbf9f4;border:1px solid #d9d1c1;border-radius:10px;">
        <tr><td style="padding:28px 32px 8px;">
          <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:26px;color:#14241e;">Diretriz</p>
          <p style="margin:2px 0 0;font-size:12px;color:#67716b;">Consultoria Química e Representações</p>
        </td></tr>
        <tr><td style="padding:16px 32px 8px;">
          <h1 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:24px;color:#14241e;">Código de confirmação</h1>
          <p style="margin:0 0 16px;font-size:16px;line-height:1.5;">Use este código para confirmar a operação na área do cliente da Diretriz:</p>
          <p style="margin:0 0 20px;font-size:28px;letter-spacing:6px;font-weight:bold;color:#14241e;">__CODIGO__</p>
          <p style="margin:0 0 8px;font-size:13px;line-height:1.5;color:#67716b;">Se você não pediu este código, é só ignorar esta mensagem.</p>
        </td></tr>
        <tr><td style="padding:16px 32px 24px;border-top:1px solid #d9d1c1;font-size:12px;color:#67716b;">
          Diretriz Consultoria Química e Representações Ltda · Lauro de Freitas - BA<br>
          (71) 3374-7541 · diretriz.quimica@uol.com.br
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>$tpl$, '__CODIGO__', public.html_esc(codigo));

  elsif tipo = 'email_change' then
    return jsonb_build_object('error', jsonb_build_object('http_code', 400,
      'message', 'A troca de e-mail não está disponível. Fale com a Diretriz.'));

  else
    -- Avisos de segurança do Supabase (desligados neste projeto): nada a enviar
    return '{}'::jsonb;
  end if;

  perform public.enviar_email(para, assunto, html);
  return '{}'::jsonb;

exception when others then
  return jsonb_build_object('error', jsonb_build_object('http_code', 500,
    'message', 'Não foi possível enviar o e-mail: ' || sqlerrm));
end;
$$;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.enviar_email_auth(jsonb) to supabase_auth_admin;
revoke execute on function public.enviar_email_auth(jsonb) from public, anon, authenticated;


-- 3. Resumo do mês para a Diretriz
create or replace function public.enviar_resumo_mensal()
returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  destino      text := public.config_aviso('aviso_destino');
  painel       text := public.config_aviso('aviso_link_painel');
  meses        text[] := array['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
                               'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  agora        timestamp := now() at time zone 'America/Bahia';
  ini          timestamp := date_trunc('month', agora) - interval '1 month';
  fim          timestamp := date_trunc('month', agora);
  mes          text := meses[extract(month from ini)::int] || ' de ' || extract(year from ini)::int;
  n_aguardando int;
  n_novos      int;
  n_aprovados  int;
  n_info       int;
  n_docs       int;
  n_notas      int;
  ultima_nota  timestamptz;
  lista        text;
  linha        text := '<tr><td style="padding:7px 14px 7px 0;color:#67716b">%s</td><td style="padding:7px 0;font-size:17px"><strong>%s</strong></td></tr>';
  assunto      text;
  html         text;
begin
  if destino is null then
    raise warning 'Resumo mensal não configurado (aviso_destino).';
    return null;
  end if;

  select count(*) into n_aguardando
    from public.perfis p join auth.users u on u.id = p.id
   where p.status = 'pendente' and p.papel = 'cliente' and u.email_confirmed_at is not null;

  select string_agg('<li style="margin:0 0 4px">' || public.html_esc(x.nome) || ' (' || public.html_esc(x.empresa) || ')</li>', '' order by x.criado_em)
    into lista
    from (select p.nome, p.empresa, p.criado_em
            from public.perfis p join auth.users u on u.id = p.id
           where p.status = 'pendente' and p.papel = 'cliente' and u.email_confirmed_at is not null
           order by p.criado_em limit 10) x;

  select count(*) into n_novos
    from public.perfis p
   where p.papel = 'cliente'
     and (p.criado_em at time zone 'America/Bahia') >= ini
     and (p.criado_em at time zone 'America/Bahia') <  fim;

  select count(*), count(*) filter (where aceita_informativos) into n_aprovados, n_info
    from public.perfis where status = 'aprovado' and papel = 'cliente';

  select count(*) into n_docs from public.documentos;
  select count(*), max(publicada_em) into n_notas, ultima_nota from public.notas where publicada;

  assunto := 'Resumo de ' || mes
          || case when n_aguardando = 1 then ': 1 cadastro aguardando'
                  when n_aguardando > 1 then ': ' || n_aguardando || ' cadastros aguardando'
                  else '' end
          || ' | Site da Diretriz';

  html := '<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f4f0e8;font-family:Arial,Helvetica,sans-serif;color:#36443e">'
    || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f0e8;padding:28px 12px"><tr><td align="center">'
    || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fbf9f4;border:1px solid #d9d1c1;border-radius:10px"><tr><td style="padding:28px 32px">'
    || '<p style="margin:0 0 4px;font-size:13px;color:#b0502a">Site da Diretriz · Resumo do mês</p>'
    || '<h1 style="margin:0 0 16px;font-family:Georgia,serif;font-weight:normal;font-size:24px;color:#14241e">Como foi ' || mes || '</h1>'
    || case when n_aguardando > 0 then
         '<div style="margin:0 0 20px;padding:14px 16px;background:#f7e9e1;border-radius:8px;font-size:15px;line-height:1.5">'
         || '<strong>' || n_aguardando || case when n_aguardando = 1 then ' cadastro está' else ' cadastros estão' end
         || ' aguardando a sua aprovação:</strong><ul style="margin:8px 0 0;padding-left:20px">' || coalesce(lista, '') || '</ul>'
         || case when n_aguardando > 10 then '<p style="margin:6px 0 0">e mais ' || (n_aguardando - 10) || '.</p>' else '' end
         || '</div>'
       else '<p style="margin:0 0 20px;font-size:15px">Nenhum cadastro aguardando aprovação.</p>' end
    || '<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:15px;margin:0 0 22px">'
    || format(linha, 'Cadastros novos em ' || mes, n_novos)
    || format(linha, 'Clientes aprovados (total)', n_aprovados)
    || format(linha, 'Aceitam receber informativos', n_info)
    || format(linha, 'Legislações na biblioteca', n_docs)
    || format(linha, 'Notas publicadas', n_notas
         || case when ultima_nota is not null then ' <span style="font-size:13px;font-weight:normal;color:#67716b">(última em '
              || to_char(ultima_nota at time zone 'America/Bahia', 'DD/MM/YYYY') || ')</span>' else '' end)
    || '</table>'
    || case when painel is not null then
         '<p style="margin:0 0 22px"><a href="' || public.html_esc(painel) || '" style="display:inline-block;padding:13px 22px;background:#1d4a3b;color:#f4f0e8;text-decoration:none;border-radius:6px;font-size:16px">Abrir o painel da Diretriz</a></p>'
       else '' end
    || '<p style="margin:0;font-size:12px;line-height:1.5;color:#67716b">Este resumo chega sozinho todo dia 1º. Ele também mantém ativo o envio de e-mails do site '
    || '(o Brevo desativa chaves que ficam 90 dias sem uso), então não precisa fazer nada com ele.</p>'
    || '</td></tr></table></td></tr></table></body></html>';

  return public.enviar_email(destino, assunto, html, 'Site da Diretriz');
end;
$$;
revoke execute on function public.enviar_resumo_mensal() from public, anon, authenticated;


-- Todo dia 1º às 12h UTC (9h na Bahia)
select cron.schedule('resumo-mensal-diretriz', '0 12 1 * *', 'select public.enviar_resumo_mensal()');


-- Configuração da produção: endereço da API do projeto (usado nos links dos e-mails)
select vault.create_secret('https://gztosvxurglpvwlxsfez.supabase.co', 'supabase_url');

-- Teste: manda já um resumo para a Diretriz (o resultado mostra o número do pedido)
select public.enviar_resumo_mensal() as resumo_de_teste;
