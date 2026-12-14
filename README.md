# Site da Diretriz Consultoria Química e Representações

Site da Diretriz Consultoria Química e Representações Ltda, de Lauro de Freitas - BA.
No ar em https://diretrizquimica.github.io/ (GitHub Pages).

## Página pública

- `index.html`: página inicial
- `estilo.css`: cores, fontes e layout (as cores principais ficam no começo do arquivo)
- `script.js`: menu do celular e ano do rodapé
- `notas.html` / `nota.html`: Notas da Diretriz (abertas a todos)
- `privacidade.html`: Política de Privacidade
- `favicon.svg`, `img/`: ícone e logo

## Área do cliente (Supabase)

- `entrar.html`, `cadastro.html`, `nova-senha.html`: login e cadastro (com confirmação por e-mail)
- `biblioteca.html`: biblioteca de legislações, só para cadastros aprovados
- `painel.html`: painel da Diretriz (aprovar cadastros, biblioteca e notas), só para administradores
- `area.css` e `js/`: visual e código dessas páginas; `js/config.js` tem o endereço e a chave PÚBLICA do Supabase
- `supabase/`: estrutura do banco (migrations), e-mails em português (templates) e o ambiente local
- `ferramentas/`: scripts de apoio (banco de produção, aviso de cadastro novo, usuários de teste locais)

As regras de acesso ficam no banco (RLS): a chave pública não libera nada além do que as regras permitem.
Senhas e chaves secretas (Brevo, Supabase) NUNCA vão para este repositório.

`supabase/` e `ferramentas/` não são publicados no site (ver `_config.yml`).
