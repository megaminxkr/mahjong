-- Full state is available only through service-role RPCs. The only replicated
-- relation contains a recipient's own user id, room id and revision.
create schema shifuso;
revoke all on schema shifuso from public, anon, authenticated;
create table shifuso.rooms (
  id text primary key check (id ~ '^[A-Z2-9]{6}$'),
  version integer not null check (version > 0),
  state jsonb not null,
  updated_at timestamptz not null default now()
);
create table public.shifuso_updates (
  room_id text not null references shifuso.rooms on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  seat smallint check (seat between 0 and 3),
  version integer not null,
  primary key (room_id,user_id),
  unique(room_id,seat)
);
create index on public.shifuso_updates(user_id);
alter table public.shifuso_updates enable row level security;
revoke all on public.shifuso_updates from public, anon, authenticated;
grant select on public.shifuso_updates to authenticated;
create policy own_membership on public.shifuso_updates for select to authenticated
using (seat is not null and user_id = (select auth.uid()));
alter publication supabase_realtime add table public.shifuso_updates;

create table shifuso.commands (
  actor uuid not null, request_id uuid not null,
  room_id text not null references shifuso.rooms on delete cascade,
  version integer not null, command text not null,
  primary key(actor,request_id)
);
create table shifuso.limits (
  actor uuid primary key, bucket bigint not null, used integer not null
);
create function public.shifuso_budget(actor_id uuid, cost integer) returns boolean
language sql security definer set search_path='' as $$
  insert into shifuso.limits as l values (actor_id,floor(extract(epoch from now())/60),cost)
  on conflict(actor) do update set bucket=excluded.bucket,
    used=case when excluded.bucket=l.bucket then l.used+excluded.used else excluded.used end
  returning used<=180
$$;
create function public.shifuso_load(code text) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('version',version,'state',state) from shifuso.rooms where id=code
$$;
create function public.shifuso_receipt(actor_id uuid, nonce uuid) returns text
language sql stable security definer set search_path='' as $$
  select room_id from shifuso.commands where actor=actor_id and request_id=nonce
$$;
create function public.shifuso_save(code text, expected integer, payload jsonb,
  actor_id uuid, nonce uuid, verb text) returns integer
language plpgsql security definer set search_path='' as $$
declare revision integer := expected+1;
begin
  if expected=0 then
    insert into shifuso.rooms values(code,revision,payload,now()) on conflict do nothing;
  else
    update shifuso.rooms set version=revision,state=payload,updated_at=now()
      where id=code and version=expected;
  end if;
  if not found then return 0; end if;
  insert into shifuso.commands values(actor_id,nonce,code,revision,verb);
  update public.shifuso_updates u set seat=null, version=revision where u.room_id=code and u.seat is not null and not exists (
    select 1 from jsonb_array_elements(payload->'seats') p where p->>'uid'=u.user_id::text
  );
  insert into public.shifuso_updates(room_id,user_id,seat,version)
    select code,(p->>'uid')::uuid,n-1,revision
    from jsonb_array_elements(payload->'seats') with ordinality x(p,n) where p->>'uid' is not null
  on conflict(room_id,user_id) do update set version=excluded.version, seat=excluded.seat;
  return revision;
end $$;
revoke all on function public.shifuso_load(text), public.shifuso_receipt(uuid,uuid),
  public.shifuso_save(text,integer,jsonb,uuid,uuid,text), public.shifuso_budget(uuid,integer)
  from public, anon, authenticated;
grant execute on function public.shifuso_load(text), public.shifuso_receipt(uuid,uuid),
  public.shifuso_save(text,integer,jsonb,uuid,uuid,text), public.shifuso_budget(uuid,integer)
  to service_role;
