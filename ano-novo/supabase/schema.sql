-- =========================================================
-- Ano Novo das Imolas — banco de dados (Supabase / Postgres)
-- Rode este arquivo inteiro uma vez em: Supabase > SQL Editor.
-- Pode rodar de novo sem medo: ele não apaga dados.
--
-- Quem pode o quê:
--   convidado (sem login): envia bebidas, presença, comida, foto e sugestão;
--                          lê só a lista de comidas e as fotos aprovadas.
--   administrador (login): lê tudo, aprova e remove fotos.
-- Telefones, presenças, bebidas e sugestões nunca ficam legíveis sem login.
-- =========================================================

-- ---------- Administradores ----------
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.admins enable row level security;  -- sem políticas: ninguém lê pela API

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------- Tabelas ----------
create table if not exists public.bebidas (
  id uuid primary key,
  envio_id uuid not null,
  nome_pessoa text not null check (char_length(nome_pessoa) between 1 and 80),
  produto text not null check (char_length(produto) between 1 and 120),
  quantidade integer not null check (quantidade between 1 and 999),
  observacao text check (char_length(observacao) <= 300),
  link text check (char_length(link) <= 500),
  criado_em timestamptz not null default now()
);

create table if not exists public.presencas (
  id uuid primary key,
  nome text not null check (char_length(nome) between 1 and 80),
  vai boolean not null,
  -- lista de { nome, telefone, consentimento }
  convidados jsonb not null default '[]'::jsonb
    check (jsonb_typeof(convidados) = 'array' and pg_column_size(convidados) <= 8000),
  criado_em timestamptz not null default now()
);

create table if not exists public.comidas (
  id uuid primary key,
  nome_pessoa text not null check (char_length(nome_pessoa) between 1 and 80),
  comida text not null check (char_length(comida) between 1 and 120),
  detalhe text check (char_length(detalhe) <= 200),
  criado_em timestamptz not null default now()
);

create table if not exists public.sugestoes (
  id uuid primary key,
  nome text check (char_length(nome) <= 80),
  mensagem text not null check (char_length(mensagem) between 1 and 1000),
  criado_em timestamptz not null default now()
);

create table if not exists public.fotos (
  id uuid primary key,
  caminho text not null unique check (char_length(caminho) <= 200),
  nome_pessoa text check (char_length(nome_pessoa) <= 80),
  aprovada boolean not null default false,
  criado_em timestamptz not null default now()
);

alter table public.bebidas   enable row level security;
alter table public.presencas enable row level security;
alter table public.comidas   enable row level security;
alter table public.sugestoes enable row level security;
alter table public.fotos     enable row level security;

-- ---------- Permissões de tabela ----------
revoke all on public.admins, public.bebidas, public.presencas, public.comidas, public.sugestoes, public.fotos
  from anon, authenticated;

grant insert on public.bebidas, public.presencas, public.comidas, public.sugestoes, public.fotos
  to anon, authenticated;
grant select on public.comidas, public.fotos to anon, authenticated;
grant select on public.bebidas, public.presencas, public.sugestoes to authenticated;
grant update (aprovada), delete on public.fotos to authenticated;

-- ---------- Políticas (RLS) ----------
drop policy if exists "convidado envia bebidas" on public.bebidas;
create policy "convidado envia bebidas" on public.bebidas
  for insert to anon, authenticated with check (true);
drop policy if exists "admin le bebidas" on public.bebidas;
create policy "admin le bebidas" on public.bebidas
  for select to authenticated using (public.is_admin());

drop policy if exists "convidado envia presenca" on public.presencas;
create policy "convidado envia presenca" on public.presencas
  for insert to anon, authenticated with check (true);
drop policy if exists "admin le presencas" on public.presencas;
create policy "admin le presencas" on public.presencas
  for select to authenticated using (public.is_admin());

drop policy if exists "convidado envia comida" on public.comidas;
create policy "convidado envia comida" on public.comidas
  for insert to anon, authenticated with check (true);
drop policy if exists "todos leem comidas" on public.comidas;
create policy "todos leem comidas" on public.comidas
  for select to anon, authenticated using (true);

drop policy if exists "convidado envia sugestao" on public.sugestoes;
create policy "convidado envia sugestao" on public.sugestoes
  for insert to anon, authenticated with check (true);
drop policy if exists "admin le sugestoes" on public.sugestoes;
create policy "admin le sugestoes" on public.sugestoes
  for select to authenticated using (public.is_admin());

drop policy if exists "convidado envia foto" on public.fotos;
create policy "convidado envia foto" on public.fotos
  for insert to anon, authenticated with check (aprovada = false);
drop policy if exists "fotos aprovadas sao publicas" on public.fotos;
create policy "fotos aprovadas sao publicas" on public.fotos
  for select to anon, authenticated using (aprovada or public.is_admin());
drop policy if exists "admin aprova foto" on public.fotos;
create policy "admin aprova foto" on public.fotos
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin remove foto" on public.fotos;
create policy "admin remove foto" on public.fotos
  for delete to authenticated using (public.is_admin());

-- ---------- Fotos (Storage) ----------
-- Bucket público: a imagem abre por link direto, mas o nome do arquivo é aleatório
-- e a galeria do site só mostra o que o administrador aprovou.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-ano-novo', 'fotos-ano-novo', true, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "imolas: convidado envia arquivo" on storage.objects;
create policy "imolas: convidado envia arquivo" on storage.objects
  for insert to anon, authenticated with check (bucket_id = 'fotos-ano-novo');
drop policy if exists "imolas: admin ve arquivos" on storage.objects;
create policy "imolas: admin ve arquivos" on storage.objects
  for select to authenticated using (bucket_id = 'fotos-ano-novo' and public.is_admin());
drop policy if exists "imolas: admin remove arquivo" on storage.objects;
create policy "imolas: admin remove arquivo" on storage.objects
  for delete to authenticated using (bucket_id = 'fotos-ano-novo' and public.is_admin());

-- =========================================================
-- Depois de criar o usuário administrador em
-- Supabase > Authentication > Users > Add user,
-- rode (trocando o e-mail) para liberar o painel para ele:
--
--   insert into public.admins (user_id)
--   select id from auth.users where email = 'seu-email@exemplo.com';
-- =========================================================
