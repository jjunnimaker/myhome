-- Supabase 대시보드의 SQL Editor에 전체를 붙여넣고 Run 합니다. 여러 번 실행해도 됩니다.

create table if not exists public.places (
  content_id      text primary key,
  content_type_id text not null,
  ldong_regn_cd   text not null,
  title           text not null,
  addr1           text not null default '',
  tel             text not null default '',
  first_image     text not null default '',
  cpyrht_div_cd   text not null default '',
  overview        text,
  is_popular      boolean not null default false,
  is_active       boolean not null default true,
  synced_at       timestamptz not null default now()
);

create table if not exists public.reviews (
  id            bigint generated always as identity primary key,
  content_id    text not null references public.places (content_id),
  content       varchar(100) not null check (char_length(btrim(content)) >= 1),
  password_hash text not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz
);

create index if not exists reviews_place_latest on public.reviews (content_id, id desc);

-- RLS를 켜고 정책은 만들지 않습니다. Supabase 공개 API로는 읽기·쓰기가 모두 막힙니다.
alter table public.places enable row level security;
alter table public.reviews enable row level security;
