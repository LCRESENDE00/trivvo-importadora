# Ano Novo das Imolas

Site da festa de Ano Novo: os convidados confirmam presença, dizem o que vão levar, montam a lista de bebidas, mandam fotos e sugestões. Segue o padrão do repositório: site estático (HTML, CSS e JavaScript puro), sem etapa de build, publicado com GitHub Pages na pasta `ano-novo/`.

## Seções

- **Bebidas** — duas lojas para consultar e uma lista que cada pessoa monta e envia. Só o organizador vê a lista consolidada. Nada é comprado pelo site.
- **Presença e convidados** — nome, se vai ou não, e os convidados. O telefone do convidado é opcional e só é aceito com a caixa de autorização marcada.
- **Comidas** — o que cada um leva, em lista pública e em ordem alfabética, com aviso quando o prato já está na lista.
- **Fotos** — JPG, PNG ou WebP, com prévia e remoção antes do envio. A foto só entra na galeria depois que o organizador aprova.
- **Sugestões** — mensagem com nome opcional.
- **Premiação das 3 Pessoas do Ano** — texto e campeões vêm de `config.js`.
- **Área do organizador** (`admin.html`) — bebidas, presenças, convidados, comidas, sugestões e fotos, com pesquisa, filtros e exportação em CSV.

## Arquivos

| Arquivo | Para que serve |
| --- | --- |
| `config.js` | Tudo o que o organizador preenche |
| `index.html`, `script.js` | Página dos convidados |
| `admin.html`, `admin.js` | Área do organizador |
| `dados.js` | Conversa com o banco (ou guarda no aparelho, no modo demonstração) |
| `styles.css` | Visual das duas páginas |
| `supabase/schema.sql` | Tabelas e regras de acesso do banco |

## Personalizar

Edite `config.js`:

1. **Festa** — `festa.data`, `festa.horario`, `festa.local` e `festa.recado`. Campo vazio aparece como "A confirmar".
2. **Lojas** — `lojas`, com nome e endereço de cada uma.
3. **Premiação** — `premiacao.comoFunciona` (como a escolha será feita) e `premiacao.vencedores` (três nomes; vazio aparece como "A revelar").
4. **Cores** — variáveis no início de `styles.css` (`--amarelo`, `--rosa` etc.).

## Banco de dados e acesso do organizador

O site é estático, então os envios precisam de um banco. A solução usada é o [Supabase](https://supabase.com) (Postgres, login e armazenamento de fotos), chamado direto do navegador com `fetch`, sem biblioteca extra.

1. Crie um projeto no Supabase.
2. No **SQL Editor**, cole e rode o arquivo `supabase/schema.sql` inteiro.
3. Em **Authentication > Users**, crie o usuário do organizador (e-mail e senha). Aproveite e desative o cadastro de novos usuários nas configurações de login.
4. De volta ao SQL Editor, libere o painel para esse usuário:
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'seu-email@exemplo.com';
   ```
5. Nas configurações de API do projeto, copie a **URL do projeto** e a **chave pública** (publishable, ou anon nas contas antigas) para `config.js`:
   ```js
   supabase: {
     url: "https://xxxxxxxx.supabase.co",
     chavePublica: "sb_publishable_...",
     bucketFotos: "fotos-ano-novo",
   },
   ```

A chave pública pode ficar no código: ela só identifica o projeto. Quem protege os dados são as regras do `schema.sql`. **Nunca** coloque no repositório a chave secreta (secret / service_role) nem a senha do organizador.

### Quem enxerga o quê

| Dado | Convidado (sem login) | Organizador (com login) |
| --- | --- | --- |
| Bebidas, presenças, convidados, telefones, sugestões | só envia | lê |
| Comidas | envia e lê | lê |
| Fotos | envia; vê as aprovadas | lê, aprova e remove |

Os telefones nunca aparecem na página pública. O site não adiciona ninguém a grupos nem envia mensagens: o organizador usa a lista de convidados do painel e faz isso manualmente.

### Modo demonstração

Com `supabase.url` e `supabase.chavePublica` vazios, o site mostra um aviso e guarda os envios só no navegador de quem preencheu, e o painel abre sem senha. Serve para ver o site funcionando antes de configurar o banco. Não publique para os convidados nesse modo.

## Rodar localmente

```bash
python3 -m http.server 8000
```

Abra `http://localhost:8000/ano-novo/`.
