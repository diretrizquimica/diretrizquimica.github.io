# Cria (ou recria) os usuários FICTÍCIOS de teste no Supabase LOCAL.
# As senhas são geradas na hora e gravadas em TESTE-LOCAL.md (que não vai para o GitHub).
# Uso: powershell -File ferramentas\criar-usuarios-teste.ps1

$ErrorActionPreference = 'Stop'
$raiz = Split-Path $PSScriptRoot -Parent
Push-Location $raiz
try {
  # Endereço e chave de serviço do Supabase local
  # (via cmd, para os avisos do Supabase não virarem erro no PowerShell)
  $status = cmd /c "npx --yes supabase@2.122.1 status -o env 2>nul"
  $vars = @{}
  foreach ($l in $status) { if ($l -match '^([A-Z_]+)="?(.*?)"?$') { $vars[$Matches[1]] = $Matches[2] } }
  $api = $vars['API_URL']
  $chave = if ($vars['SECRET_KEY']) { $vars['SECRET_KEY'] } else { $vars['SERVICE_ROLE_KEY'] }
  if (-not $api -or -not $chave) { throw 'O Supabase local não está rodando. Rode: npx supabase@2.122.1 start' }
  if ($api -notmatch '^http://(127\.0\.0\.1|localhost)(:\d+)?$') { throw "Recusado: este script só roda no Supabase LOCAL (recebi $api)." }

  $cab = @{ apikey = $chave; Authorization = "Bearer $chave" }
  function Enviar($metodo, $caminho, $corpo) {
    $p = @{ Method = $metodo; Uri = "$api/auth/v1$caminho"; Headers = $cab; ContentType = 'application/json; charset=utf-8' }
    if ($corpo) { $p.Body = [System.Text.Encoding]::UTF8.GetBytes(($corpo | ConvertTo-Json -Depth 6)) }
    Invoke-RestMethod @p
  }
  function NovaSenha { 'Teste-' + (-join ((48..57) + (65..90) + (97..122) | Get-Random -Count 8 | ForEach-Object { [char]$_ })) }

  $usuarios = @(
    @{ email = 'admin.diretriz@example.com'; papel = 'admin'; status = 'aprovado'; titulo = 'Administrador da Diretriz'
       dados = @{ nome = 'Admin Diretriz (teste)'; empresa = 'Diretriz (teste)'; telefone = '(71) 99999-0001'; segmentos = @('cosmeticos', 'saneantes'); aceita_informativos = $false } },
    @{ email = 'cliente.aprovado@example.com'; papel = 'cliente'; status = 'aprovado'; titulo = 'Cliente aprovado'
       dados = @{ nome = 'Cliente Aprovado (teste)'; empresa = 'Indústria Exemplo Ltda'; cnpj = '00.000.000/0001-00'; telefone = '(71) 99999-0002'; segmentos = @('cosmeticos'); aceita_informativos = $true } },
    @{ email = 'cliente.pendente@example.com'; papel = 'cliente'; status = 'pendente'; titulo = 'Cliente aguardando aprovação'
       dados = @{ nome = 'Cliente Pendente (teste)'; empresa = 'Distribuidora Exemplo'; telefone = '(71) 99999-0003'; segmentos = @('saneantes', 'produtos-saude'); aceita_informativos = $false } }
  )

  # Apaga os de teste que já existirem (o perfil some junto)
  $existentes = (Enviar 'GET' '/admin/users?per_page=1000').users
  foreach ($u in $usuarios) {
    $velho = $existentes | Where-Object { $_.email -eq $u.email }
    if ($velho) { Enviar 'DELETE' "/admin/users/$($velho.id)" | Out-Null }
  }

  $linhas = @()
  foreach ($u in $usuarios) {
    $senha = NovaSenha
    Enviar 'POST' '/admin/users' @{ email = $u.email; password = $senha; email_confirm = $true; user_metadata = $u.dados } | Out-Null
    $linhas += "| $($u.titulo) | ``$($u.email)`` | ``$senha`` |"
  }

  # Papel e situação (o cadastro sempre nasce "pendente"/"cliente")
  $sql = ($usuarios | ForEach-Object { "update public.perfis set papel = '$($_.papel)', status = '$($_.status)' where email = '$($_.email)';" }) -join ' '
  docker exec supabase_db_diretriz-site psql -U postgres -d postgres -q -c $sql | Out-Null

  $md = @"
# Ambiente local da área do cliente (NÃO vai para o GitHub)

Tudo aqui é **fictício** e só funciona no seu computador.

- Site local: http://127.0.0.1:5500/
- Caixa de e-mails de teste (confirmação de cadastro, esqueci a senha): http://127.0.0.1:54324/

| Quem | E-mail | Senha |
|---|---|---|
$($linhas -join "`n")

Para recriar estes usuários (gera senhas novas): ``powershell -File ferramentas\criar-usuarios-teste.ps1``
"@
  [System.IO.File]::WriteAllText((Join-Path $raiz 'TESTE-LOCAL.md'), $md, (New-Object System.Text.UTF8Encoding $false))
  Write-Host "Usuários de teste criados. Logins em TESTE-LOCAL.md"
}
finally { Pop-Location }
