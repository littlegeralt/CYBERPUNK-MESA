-- =========================================================
-- ETAPA 6 (base): armas, armaduras, ferimentos e log de combate
-- Aditiva. Regras de dano, ablação e salvação de morte ficam para a próxima migração,
-- depois que as perguntas de regras forem confirmadas no livro.
-- =========================================================

-- ---------- 1. Colunas extras (sem mexer no que já existe) ----------
alter table public.weapons
  add column if not exists municao_max int check (municao_max is null or municao_max >= 0);

alter table public.armors
  add column if not exists equipada boolean not null default false;

-- ---------- 2. Log de combate (mesma lógica do log de rolagens) ----------
create table if not exists public.eventos_combate (
  id            uuid primary key default gen_random_uuid(),
  character_id  uuid not null references public.characters(id) on delete cascade,
  autor_id      uuid not null references public.profiles(id) on delete cascade,
  tipo          text not null check (tipo in ('dano','cura','lesao_critica','salvacao_morte','estado','outro')),
  descricao     text not null,
  valor         int,
  created_at    timestamptz not null default now()
);
create index if not exists eventos_combate_char_idx
  on public.eventos_combate(character_id, created_at desc);

alter table public.eventos_combate enable row level security;

drop policy if exists eventos_combate_select on public.eventos_combate;
drop policy if exists eventos_combate_insert on public.eventos_combate;
drop policy if exists eventos_combate_delete on public.eventos_combate;

-- A mesa inteira lê o log; só o dono da ficha ou o Mestre registra; só o Mestre apaga
create policy eventos_combate_select on public.eventos_combate for select to authenticated
  using (true);
create policy eventos_combate_insert on public.eventos_combate for insert to authenticated
  with check (autor_id = auth.uid() and public.pode_acessar_ficha(character_id));
create policy eventos_combate_delete on public.eventos_combate for delete to authenticated
  using (public.is_mestre());

-- ---------- 3. GRANTs explícitos (evita "permission denied") ----------
grant select, insert, update, delete on public.weapons         to authenticated;
grant select, insert, update, delete on public.armors          to authenticated;
grant select, insert, update, delete on public.wounds          to authenticated;
grant select, insert, update, delete on public.eventos_combate to authenticated;

-- ---------- 4. Realtime ----------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'eventos_combate'
  ) then
    alter publication supabase_realtime add table public.eventos_combate;
  end if;
end $$;
