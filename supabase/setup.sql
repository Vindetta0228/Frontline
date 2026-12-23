-- FRONTLINE — schéma initial Supabase
-- À exécuter une seule fois dans Supabase > SQL Editor.
-- Authentification anonyme à activer dans Authentication > Sign In / Providers.

create extension if not exists pgcrypto;

create table if not exists public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  code char(6) not null unique,
  host_user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'waiting' check (status in ('waiting','active','finished')),
  max_players int not null default 8 check (max_players between 2 and 10),
  duration_seconds int not null default 3600,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

create table if not exists public.game_players (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.game_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 18),
  is_host boolean not null default false,
  cash numeric(14,2) not null default 12000 check (cash >= 0),
  resources jsonb not null default '{"Nourriture":300,"Bois":150,"Fer":120,"Charbon":100,"Pétrole":60}'::jsonb,
  soldiers int not null default 120 check (soldiers >= 0),
  joined_at timestamptz not null default now(),
  unique(session_id,user_id)
);

create table if not exists public.market_orders (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.game_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  resource text not null check (resource in ('Nourriture','Bois','Fer','Charbon','Pétrole')),
  side text not null check (side in ('buy','sell')),
  original_quantity int not null check (original_quantity > 0),
  remaining_quantity int not null check (remaining_quantity >= 0),
  limit_price numeric(14,2) not null check (limit_price > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.market_trades (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.game_sessions(id) on delete cascade,
  resource text not null,
  buyer_user_id uuid not null references auth.users(id),
  seller_user_id uuid not null references auth.users(id),
  quantity int not null check (quantity > 0),
  unit_price numeric(14,2) not null,
  created_at timestamptz not null default now()
);

create index if not exists game_players_session_idx on public.game_players(session_id);
create index if not exists market_orders_book_idx on public.market_orders(session_id,resource,side,remaining_quantity,limit_price);
create index if not exists market_trades_session_idx on public.market_trades(session_id,created_at desc);

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;
create or replace function private.is_session_member(p_session_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.game_players gp where gp.session_id=p_session_id and gp.user_id=(select auth.uid()));
$$;
revoke all on function private.is_session_member(uuid) from public, anon;
grant execute on function private.is_session_member(uuid) to authenticated;

alter table public.game_sessions enable row level security;
alter table public.game_players enable row level security;
alter table public.market_orders enable row level security;
alter table public.market_trades enable row level security;

drop policy if exists "Members read their sessions" on public.game_sessions;
create policy "Members read their sessions" on public.game_sessions for select to authenticated using (private.is_session_member(id));
drop policy if exists "Members read players" on public.game_players;
create policy "Members read players" on public.game_players for select to authenticated using (private.is_session_member(session_id));
drop policy if exists "Members read market orders" on public.market_orders;
create policy "Members read market orders" on public.market_orders for select to authenticated using (private.is_session_member(session_id));
drop policy if exists "Members read market trades" on public.market_trades;
create policy "Members read market trades" on public.market_trades for select to authenticated using (private.is_session_member(session_id));

grant select on public.game_sessions, public.game_players, public.market_orders, public.market_trades to authenticated;
revoke insert, update, delete on public.game_sessions, public.game_players, public.market_orders, public.market_trades from anon, authenticated;

create or replace function public.create_game_session(p_nickname text,p_max_players int default 8)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_code text; v_session public.game_sessions;
begin
 if v_uid is null then raise exception 'Connexion anonyme requise.'; end if;
 if char_length(trim(p_nickname)) not between 1 and 18 then raise exception 'Pseudonyme invalide.'; end if;
 if p_max_players not between 2 and 10 then raise exception 'Nombre de joueurs invalide.'; end if;
 loop
  v_code:=lpad((floor(random()*1000000))::int::text,6,'0');
  exit when not exists(select 1 from public.game_sessions s where s.code=v_code and s.status<>'finished');
 end loop;
 insert into public.game_sessions(code,host_user_id,max_players) values(v_code,v_uid,p_max_players) returning * into v_session;
 insert into public.game_players(session_id,user_id,nickname,is_host) values(v_session.id,v_uid,trim(p_nickname),true);
 return jsonb_build_object('session_id',v_session.id,'code',v_session.code);
end; $$;

create or replace function public.join_game_session(p_code text,p_nickname text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid:=auth.uid(); v_session public.game_sessions;
begin
 if v_uid is null then raise exception 'Connexion anonyme requise.'; end if;
 if char_length(trim(p_nickname)) not between 1 and 18 then raise exception 'Pseudonyme invalide.'; end if;
 select * into v_session from public.game_sessions where code=right('000000'||regexp_replace(p_code,'\D','','g'),6) for update;
 if not found or v_session.status<>'waiting' then raise exception 'Code invalide ou partie déjà commencée.'; end if;
 if exists(select 1 from public.game_players where session_id=v_session.id and user_id=v_uid) then return jsonb_build_object('session_id',v_session.id,'code',v_session.code); end if;
 if (select count(*) from public.game_players where session_id=v_session.id)>=v_session.max_players then raise exception 'Cette session est complète.'; end if;
 insert into public.game_players(session_id,user_id,nickname) values(v_session.id,v_uid,trim(p_nickname));
 return jsonb_build_object('session_id',v_session.id,'code',v_session.code);
end; $$;

create or replace function public.start_game_session(p_session_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_session public.game_sessions;
begin
 select * into v_session from public.game_sessions where id=p_session_id for update;
 if not found then raise exception 'Session introuvable.'; end if;
 if v_session.host_user_id<>auth.uid() then raise exception 'Seul l’organisateur peut lancer la partie.'; end if;
 if v_session.status<>'waiting' then raise exception 'La partie n’est plus en attente.'; end if;
 update public.game_sessions set status='active',started_at=now() where id=p_session_id;
 return jsonb_build_object('status','active','started_at',now());
end; $$;

create or replace function public.place_market_order(p_session_id uuid,p_resource text,p_side text,p_quantity int,p_limit_price numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid:=auth.uid(); v_player public.game_players; v_order public.market_orders; v_rest public.market_orders; v_fill int; v_price numeric(14,2); v_filled int:=0; v_cash_cost numeric(14,2); v_stock int;
begin
 if v_uid is null then raise exception 'Connexion requise.'; end if;
 if p_resource not in ('Nourriture','Bois','Fer','Charbon','Pétrole') then raise exception 'Ressource invalide.'; end if;
 if p_side not in ('buy','sell') or p_quantity not between 1 and 100000 or p_limit_price<=0 then raise exception 'Ordre invalide.'; end if;
 if not private.is_session_member(p_session_id) then raise exception 'Vous ne participez pas à cette session.'; end if;
 if not exists(select 1 from public.game_sessions where id=p_session_id and status='active') then raise exception 'Le marché est fermé.'; end if;
 select * into v_player from public.game_players where session_id=p_session_id and user_id=v_uid for update;
 if p_side='buy' then
  v_cash_cost:=p_quantity*p_limit_price;
  if v_player.cash<v_cash_cost then raise exception 'Trésorerie insuffisante.'; end if;
  update public.game_players set cash=cash-v_cash_cost where id=v_player.id;
 else
  v_stock:=coalesce((v_player.resources->>p_resource)::int,0);
  if v_stock<p_quantity then raise exception 'Stock insuffisant.'; end if;
  update public.game_players set resources=jsonb_set(resources,array[p_resource],to_jsonb(v_stock-p_quantity),true) where id=v_player.id;
 end if;
 insert into public.market_orders(session_id,user_id,resource,side,original_quantity,remaining_quantity,limit_price) values(p_session_id,v_uid,p_resource,p_side,p_quantity,p_quantity,p_limit_price) returning * into v_order;
 if p_side='buy' then
  for v_rest in select * from public.market_orders where session_id=p_session_id and resource=p_resource and side='sell' and remaining_quantity>0 and limit_price<=p_limit_price and user_id<>v_uid order by limit_price asc,created_at asc for update loop
   exit when v_order.remaining_quantity=0;
   v_fill:=least(v_order.remaining_quantity,v_rest.remaining_quantity); v_price:=v_rest.limit_price;
   update public.game_players set resources=jsonb_set(resources,array[p_resource],to_jsonb(coalesce((resources->>p_resource)::int,0)+v_fill),true),cash=cash+((p_limit_price-v_price)*v_fill) where session_id=p_session_id and user_id=v_uid;
   update public.game_players set cash=cash+(v_price*v_fill) where session_id=p_session_id and user_id=v_rest.user_id;
   update public.market_orders set remaining_quantity=remaining_quantity-v_fill where id=v_rest.id;
   update public.market_orders set remaining_quantity=remaining_quantity-v_fill where id=v_order.id returning * into v_order;
   insert into public.market_trades(session_id,resource,buyer_user_id,seller_user_id,quantity,unit_price) values(p_session_id,p_resource,v_uid,v_rest.user_id,v_fill,v_price);
   v_filled:=v_filled+v_fill;
  end loop;
 else
  for v_rest in select * from public.market_orders where session_id=p_session_id and resource=p_resource and side='buy' and remaining_quantity>0 and limit_price>=p_limit_price and user_id<>v_uid order by limit_price desc,created_at asc for update loop
   exit when v_order.remaining_quantity=0;
   v_fill:=least(v_order.remaining_quantity,v_rest.remaining_quantity); v_price:=v_rest.limit_price;
   update public.game_players set resources=jsonb_set(resources,array[p_resource],to_jsonb(coalesce((resources->>p_resource)::int,0)+v_fill),true) where session_id=p_session_id and user_id=v_rest.user_id;
   update public.game_players set cash=cash+(v_price*v_fill) where session_id=p_session_id and user_id=v_uid;
   update public.market_orders set remaining_quantity=remaining_quantity-v_fill where id=v_rest.id;
   update public.market_orders set remaining_quantity=remaining_quantity-v_fill where id=v_order.id returning * into v_order;
   insert into public.market_trades(session_id,resource,buyer_user_id,seller_user_id,quantity,unit_price) values(p_session_id,p_resource,v_rest.user_id,v_uid,v_fill,v_price);
   v_filled:=v_filled+v_fill;
  end loop;
 end if;
 return jsonb_build_object('order_id',v_order.id,'filled_quantity',v_filled,'remaining_quantity',v_order.remaining_quantity);
end; $$;

revoke all on function public.create_game_session(text,int) from public,anon;
revoke all on function public.join_game_session(text,text) from public,anon;
revoke all on function public.start_game_session(uuid) from public,anon;
revoke all on function public.place_market_order(uuid,text,text,int,numeric) from public,anon;
grant execute on function public.create_game_session(text,int),public.join_game_session(text,text),public.start_game_session(uuid),public.place_market_order(uuid,text,text,int,numeric) to authenticated;

do $$ begin alter publication supabase_realtime add table public.game_sessions; exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.game_players; exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.market_orders; exception when duplicate_object then null; when undefined_object then null; end $$;
