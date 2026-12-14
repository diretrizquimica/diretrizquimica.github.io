-- =====================================================================
-- Aviso por e-mail para a Diretriz quando chega um cadastro novo
--
-- Dispara quando a pessoa CONFIRMA o e-mail (evita aviso de cadastro
-- falso/robô). O envio é feito pelo banco (pg_net), sem atrasar o cadastro.
--
-- Configuração (guardada no cofre do Supabase - Vault, fora do alcance do site):
--   aviso_provedor    'brevo' na produção | 'mailpit' no computador
--   aviso_chave       chave da API do Brevo (só na produção)
--   aviso_destino     e-mail que recebe o aviso
--   aviso_remetente   e-mail que aparece como remetente
--   aviso_link_painel endereço do painel da Diretriz
-- =====================================================================

create extension if not exists pg_net with schema extensions;


-- Lê um item da configuração do aviso
create or replace function public.config_aviso(p_nome text)
returns text
language sql stable security definer set search_path = ''
as $$
  select decrypted_secret from vault.decrypted_secrets where name = p_nome limit 1;
$$;
revoke execute on function public.config_aviso(text) from public, anon, authenticated;


-- Protege o e-mail contra textos com HTML digitados no cadastro
create or replace function public.html_esc(t text)
returns text
language sql immutable set search_path = ''
as $$
  select replace(replace(replace(replace(replace(coalesce(t, ''),
    '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;'), '''', '&#39;');
$$;


-- Monta e envia o e-mail de aviso para um perfil
create or replace function public.enviar_aviso_cadastro(p_id uuid)
returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  p          public.perfis;
  provedor   text := public.config_aviso('aviso_provedor');
  destino    text := public.config_aviso('aviso_destino');
  remetente  text := coalesce(public.config_aviso('aviso_remetente'), destino);
  painel     text := public.config_aviso('aviso_link_painel');
  segs       text;
  linhas     text;
  assunto    text;
  html       text;
  pedido     bigint;
begin
  if provedor is null or destino is null then
    raise warning 'Aviso de cadastro não configurado (aviso_provedor/aviso_destino).';
    return null;
  end if;

  select * into p from public.perfis where id = p_id;
  if not found then return null; end if;

  select string_agg(s.nome, ', ' order by s.ordem) into segs
    from public.segmentos s where s.slug = any (p.segmentos);

  linhas :=
       '<tr><td style="padding:6px 12px 6px 0;color:#67716b">Nome</td><td style="padding:6px 0"><strong>' || public.html_esc(p.nome) || '</strong></td></tr>'
    || '<tr><td style="padding:6px 12px 6px 0;color:#67716b">Empresa</td><td style="padding:6px 0">' || public.html_esc(p.empresa) || '</td></tr>'
    || case when p.cnpj is not null then
       '<tr><td style="padding:6px 12px 6px 0;color:#67716b">CNPJ</td><td style="padding:6px 0">' || public.html_esc(p.cnpj) || '</td></tr>' else '' end
    || '<tr><td style="padding:6px 12px 6px 0;color:#67716b">E-mail</td><td style="padding:6px 0">' || public.html_esc(p.email) || '</td></tr>'
    || '<tr><td style="padding:6px 12px 6px 0;color:#67716b">Telefone</td><td style="padding:6px 0">' || public.html_esc(coalesce(p.telefone, '-')) || '</td></tr>'
    || '<tr><td style="padding:6px 12px 6px 0;color:#67716b">Segmentos</td><td style="padding:6px 0">' || public.html_esc(coalesce(segs, '-')) || '</td></tr>'
    || '<tr><td style="padding:6px 12px 6px 0;color:#67716b">Informativos</td><td style="padding:6px 0">' || case when p.aceita_informativos then 'Aceitou receber' else 'Não quer receber' end || '</td></tr>'
    || '<tr><td style="padding:6px 12px 6px 0;color:#67716b">Cadastro</td><td style="padding:6px 0">' || to_char(p.criado_em at time zone 'America/Bahia', 'DD/MM/YYYY "às" HH24:MI') || '</td></tr>';

  assunto := 'Novo cadastro no site: ' || p.nome || ' (' || p.empresa || ')';

  html := '<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f4f0e8;font-family:Arial,Helvetica,sans-serif;color:#36443e">'
    || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f0e8;padding:28px 12px"><tr><td align="center">'
    || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fbf9f4;border:1px solid #d9d1c1;border-radius:10px"><tr><td style="padding:28px 32px">'
    || '<p style="margin:0 0 4px;font-size:13px;color:#b0502a">Site da Diretriz · Área do cliente</p>'
    || '<h1 style="margin:0 0 12px;font-family:Georgia,serif;font-weight:normal;font-size:24px;color:#14241e">Novo cadastro aguardando aprovação</h1>'
    || '<p style="margin:0 0 16px;font-size:15px;line-height:1.5">Esta pessoa confirmou o e-mail e está esperando a liberação da biblioteca de legislações:</p>'
    || '<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:15px;margin:0 0 22px">' || linhas || '</table>'
    || case when painel is not null then
         '<p style="margin:0 0 18px"><a href="' || public.html_esc(painel) || '" style="display:inline-block;padding:13px 22px;background:#1d4a3b;color:#f4f0e8;text-decoration:none;border-radius:6px;font-size:16px">Abrir o painel para aprovar</a></p>'
       else '' end
    || '<p style="margin:0;font-size:13px;color:#67716b">Dica: é só clicar em "Responder" para escrever direto para quem se cadastrou.</p>'
    || '</td></tr></table></td></tr></table></body></html>';

  if provedor = 'brevo' then
    select net.http_post(
      url     := 'https://api.brevo.com/v3/smtp/email',
      headers := jsonb_build_object(
                   'api-key', public.config_aviso('aviso_chave'),
                   'Content-Type', 'application/json',
                   'accept', 'application/json'),
      body    := jsonb_build_object(
                   'sender',      jsonb_build_object('name', 'Site da Diretriz', 'email', remetente),
                   'to',          jsonb_build_array(jsonb_build_object('email', destino)),
                   'replyTo',     jsonb_build_object('email', p.email, 'name', p.nome),
                   'subject',     assunto,
                   'htmlContent', html)
    ) into pedido;
  elsif provedor = 'mailpit' then
    -- Ambiente local: cai na caixa de e-mails de teste (nada sai do computador)
    select net.http_post(
      url     := 'http://supabase_inbucket_diretriz-site:8025/api/v1/send',
      headers := jsonb_build_object('Content-Type', 'application/json'),
      body    := jsonb_build_object(
                   'From',    jsonb_build_object('Email', remetente, 'Name', 'Site da Diretriz'),
                   'To',      jsonb_build_array(jsonb_build_object('Email', destino)),
                   'ReplyTo', jsonb_build_array(jsonb_build_object('Email', p.email, 'Name', p.nome)),
                   'Subject', assunto,
                   'HTML',    html)
    ) into pedido;
  else
    raise warning 'Provedor de aviso desconhecido: %', provedor;
  end if;

  return pedido;
end;
$$;
revoke execute on function public.enviar_aviso_cadastro(uuid) from public, anon, authenticated;


-- Gatilho: e-mail confirmado agora -> manda o aviso
create or replace function public.avisar_novo_cadastro()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if old.email_confirmed_at is null and new.email_confirmed_at is not null then
    perform public.enviar_aviso_cadastro(new.id);
  end if;
  return new;
exception when others then
  -- Um problema no aviso NUNCA pode impedir a pessoa de confirmar o cadastro
  raise warning 'Aviso de novo cadastro não enviado: %', sqlerrm;
  return new;
end;
$$;

create trigger ao_confirmar_email
  after update of email_confirmed_at on auth.users
  for each row execute function public.avisar_novo_cadastro();
