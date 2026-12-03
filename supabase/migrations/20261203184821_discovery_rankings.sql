-- Keep derived schedules and prepared rankings out of the public Data API.
create schema discovery_private;
revoke all on schema discovery_private from public;
grant usage on schema discovery_private to authenticated;

create sequence discovery_private.schedule_version;

create table discovery_private.schedules (
    student_id uuid primary key references public.profiles(id) on delete cascade,
    availability bit(7200) not null,
    courses text[] not null,
    version bigint not null default nextval('discovery_private.schedule_version')
);
create table discovery_private.snapshots (
    id uuid primary key default gen_random_uuid(),
    viewer_id uuid not null references public.profiles(id) on delete cascade,
    schedule_version bigint not null,
    created_at timestamptz not null default clock_timestamp(),
    profile_ids uuid[] not null,
    scores integer[] not null,
    has_more boolean not null
);
create index discovery_snapshots_viewer_recent on discovery_private.snapshots (viewer_id, created_at desc);
create index discovery_snapshots_expiry on discovery_private.snapshots (created_at);

create table discovery_private.refresh_queue (
    viewer_id uuid primary key references public.profiles(id) on delete cascade,
    requested_at timestamptz not null,
    due_at timestamptz not null,
    priority boolean not null default false
);
create index discovery_refresh_due on discovery_private.refresh_queue (due_at);
create table discovery_private.worker_config (enabled boolean not null);
insert into discovery_private.worker_config values (false);

alter table discovery_private.schedules enable row level security;
alter table discovery_private.snapshots enable row level security;
alter table discovery_private.refresh_queue enable row level security;
alter table discovery_private.worker_config enable row level security;

-- Schedule visibility follows student_sections. Snapshot and queue data are per viewer.
create policy read_discovery_schedules on discovery_private.schedules for select to authenticated using (
    exists (select 1 from public.student_sections s where s.student_id = schedules.student_id)
);
create policy read_own_discovery_snapshot on discovery_private.snapshots for select to authenticated
    using (viewer_id = (select auth.uid()));
create policy manage_own_discovery_queue on discovery_private.refresh_queue for all to authenticated
    using (viewer_id = (select auth.uid())) with check (viewer_id = (select auth.uid()));
grant select on discovery_private.schedules, discovery_private.snapshots to authenticated;
grant select, insert, update on discovery_private.refresh_queue to authenticated;

create index discovery_section_students on public.student_sections (term_code, crn, student_id);
create index discovery_club_students on public.student_clubs (club_id, student_id);
create index discovery_friend_receiver on public.friend_requests (receiver_id, sender_id) where status = 'accepted';

-- Cheap enough to update on a write. Perform all minute operations as ranges of bits.
create function discovery_private.refresh_schedule(target_id uuid)
returns void language plpgsql set search_path = '' as $$
begin
    perform 1 from public.profiles where id = target_id for no key update;
    if not found then return; end if;
    if not exists (select 1 from public.student_sections where student_id = target_id) then
        delete from discovery_private.schedules where student_id = target_id;
        return;
    end if;

    with saved as materialized (
        select s.term_code, s.crn, s.course_code
        from public.student_sections ss
        join public.sections s using (term_code, crn)
        where ss.student_id = target_id
    ), weekdays as (
        select day, ordinal from unnest(array['Mon','Tue','Wed','Thu','Fri']) with ordinality as d(day, ordinal)
    ), slots as (
        select d.ordinal, floor(extract(epoch from m.start_time) / 60)::integer as start_minute,
            floor(extract(epoch from m.end_time) / 60)::integer as end_minute
        from saved s join public.meetings m using (term_code, crn)
        join weekdays d on d.day = any(m.days)
        where m.start_time is not null and m.end_time is not null
    ), bounds as (
        select ordinal, min(start_minute) as first_minute, least(max(end_minute) + 60, 1440) as after_last,
            bit_or((repeat('0', start_minute) || repeat('1', end_minute - start_minute) ||
                repeat('0', 1440 - end_minute))::bit(1440)) as busy
        from slots
        where start_minute >= 0 and start_minute < end_minute and end_minute <= 1440
        group by ordinal
    )
    insert into discovery_private.schedules as summary (student_id, availability, courses)
    select target_id,
        (select string_agg(coalesce(((repeat('0', b.first_minute) ||
            repeat('1', b.after_last - b.first_minute) ||
            repeat('0', 1440 - b.after_last))::bit(1440) & ~b.busy)::text, repeat('0', 1440)),
            '' order by d.ordinal)::bit(7200)
            from weekdays d left join bounds b using (ordinal)),
        array(select distinct course_code from saved order by course_code)
    on conflict (student_id) do update
    set availability = excluded.availability, courses = excluded.courses, version = excluded.version
    where (summary.availability, summary.courses) is distinct from (excluded.availability, excluded.courses);
end;
$$;

create function discovery_private.queue_refresh(target_id uuid, own_edit boolean)
returns void language sql set search_path = '' as $$
    insert into discovery_private.refresh_queue as q (viewer_id, requested_at, due_at, priority)
    values (target_id, clock_timestamp(), clock_timestamp(), own_edit)
    on conflict (viewer_id) do update
    set requested_at = excluded.requested_at,
        due_at = case when own_edit then excluded.due_at else q.due_at end,
        priority = q.priority or own_edit
    where own_edit or q.requested_at < clock_timestamp() - interval '1 minute';
$$;

-- Statement triggers refresh each affected student once, including a lecture/lab bundle.
create function discovery_private.saved_schedule_changed()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
    affected uuid[];
    student uuid;
begin
    if tg_op = 'INSERT' then
        select array_agg(distinct student_id order by student_id) into affected from new_rows;
    elsif tg_op = 'DELETE' then
        select array_agg(distinct student_id order by student_id) into affected from old_rows;
    else
        select array_agg(student_id order by student_id) into affected
        from (select student_id from old_rows union select student_id from new_rows) ids;
    end if;

    foreach student in array coalesce(affected, array[]::uuid[]) loop
        perform discovery_private.refresh_schedule(student);
        if exists (select 1 from public.profiles where id = student) then
            perform discovery_private.queue_refresh(student, true);
        end if;
    end loop;
    return null;
end;
$$;

create trigger discovery_saved_sections_added after insert on public.student_sections
    referencing new table as new_rows for each statement execute function discovery_private.saved_schedule_changed();
create trigger discovery_saved_sections_removed after delete on public.student_sections
    referencing old table as old_rows for each statement execute function discovery_private.saved_schedule_changed();
create trigger discovery_saved_sections_updated after update on public.student_sections
    referencing old table as old_rows new table as new_rows for each statement execute function discovery_private.saved_schedule_changed();

create function discovery_private.catalog_schedule_changed()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
    changed_sections jsonb;
    student uuid;
begin
    if tg_op = 'INSERT' then
        select jsonb_agg(row_to_json(keys)) into changed_sections
        from (select distinct term_code, crn from new_rows) keys;
    elsif tg_op = 'DELETE' then
        select jsonb_agg(row_to_json(keys)) into changed_sections
        from (select distinct term_code, crn from old_rows) keys;
    elsif tg_table_name = 'sections' then
        select jsonb_agg(row_to_json(keys)) into changed_sections
        from (select term_code, crn from new_rows n join old_rows o using (term_code, crn)
              where n.course_code is distinct from o.course_code) keys;
    else
        select jsonb_agg(row_to_json(keys)) into changed_sections
        from (select term_code, crn from old_rows union select term_code, crn from new_rows) keys;
    end if;

    for student in
        select distinct ss.student_id from jsonb_to_recordset(changed_sections) as k(term_code text, crn text)
        join public.student_sections ss using (term_code, crn)
        order by ss.student_id
    loop
        perform discovery_private.refresh_schedule(student);
    end loop;
    return null;
end;
$$;

create trigger discovery_meetings_added after insert on public.meetings
    referencing new table as new_rows for each statement execute function discovery_private.catalog_schedule_changed();
create trigger discovery_meetings_removed after delete on public.meetings
    referencing old table as old_rows for each statement execute function discovery_private.catalog_schedule_changed();
create trigger discovery_meetings_updated after update on public.meetings
    referencing old table as old_rows new table as new_rows for each statement execute function discovery_private.catalog_schedule_changed();
create trigger discovery_course_changed after update on public.sections
    referencing old table as old_rows new table as new_rows for each statement execute function discovery_private.catalog_schedule_changed();

-- Call in separate transactions to backfill larger databases before switching feed modes.
create function discovery_private.backfill_schedules(after_id uuid default null, batch_size integer default 500)
returns uuid language plpgsql set search_path = '' as $$
declare
    student uuid;
    last_id uuid;
begin
    for student in
        select id from public.profiles
        where (after_id is null or id > after_id)
          and exists (select 1 from public.student_sections where student_id = id)
        order by id limit greatest(1, least(batch_size, 1000))
    loop
        perform discovery_private.refresh_schedule(student);
        last_id := student;
    end loop;
    return last_id;
end;
$$;

create function discovery_private.rank_candidates(viewer uuid, feed_view text, filter_kind text, filter_value text)
returns table (person_id uuid, minutes integer)
language sql stable set search_path = '' as $$
    with mine as (
        select availability from discovery_private.schedules where student_id = viewer
    ), eligible as (
        select s.student_id from discovery_private.schedules s
        where feed_view = 'forYou' and exists (select 1 from mine)
        union all
        select f.receiver_id from public.friend_requests f
        where feed_view = 'friends' and f.sender_id = viewer and f.status = 'accepted'
        union
        select f.sender_id from public.friend_requests f
        where feed_view = 'friends' and f.receiver_id = viewer and f.status = 'accepted'
    )
    select p.id, coalesce(bit_count(m.availability & other.availability), 0)::integer
    from eligible e join public.profiles p on p.id = e.student_id
    left join discovery_private.schedules other on other.student_id = p.id
    left join mine m on true
    where p.id <> viewer and case filter_kind
        when 'person' then p.id = filter_value::uuid
        when 'name' then strpos(lower(p.full_name), lower(filter_value)) > 0
        when 'class' then other.courses @> array[filter_value]
        when 'club' then exists (select 1 from public.student_clubs c
            where c.student_id = p.id and c.club_id = filter_value::integer)
        else filter_kind is null
    end;
$$;

create function discovery_private.card(viewer uuid, person uuid, minutes integer)
returns jsonb language sql stable set search_path = '' as $$
    select jsonb_build_object(
        'id', p.id, 'full_name', p.full_name, 'avatar_url', p.avatar_url, 'banner_url', p.banner_url,
        'sharedFreeHours', minutes / 60.0,
        'sharedCourses', array(
            select course from unnest(me.courses) as listed(course)
            where course = any(other.courses) order by course
        )
    )
    from public.profiles p
    left join discovery_private.schedules me on me.student_id = viewer
    left join discovery_private.schedules other on other.student_id = person
    where p.id = person;
$$;

create function public.read_discovery_feed(
    feed_view text, filter_kind text, filter_value text, page_cursor text, use_prepared boolean
) returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
    viewer uuid := auth.uid();
    current_version bigint;
    snapshot discovery_private.snapshots%rowtype;
    cursor_data jsonb;
    snapshot_id uuid;
    cursor_offset integer;
    cursor_score integer;
    cursor_id uuid;
    tail boolean;
    result jsonb;
    empty_page constant jsonb := '{"cards":[],"nextCursor":null,"count":null}';
begin
    if viewer is null then return empty_page; end if;
    if feed_view is null or feed_view not in ('forYou', 'friends')
        or (filter_kind is not null and filter_kind not in ('class', 'club', 'person')) then
        raise exception 'Invalid Discovery query' using errcode = '22023';
    end if;
    begin
        cursor_data := page_cursor::jsonb;
        snapshot_id := (cursor_data ->> 'snapshot')::uuid;
        cursor_offset := coalesce((cursor_data ->> 'offset')::integer, 0);
        cursor_score := (cursor_data ->> 'score')::integer;
        cursor_id := (cursor_data ->> 'id')::uuid;
        tail := coalesce((cursor_data ->> 'tail')::boolean, false);
    exception when invalid_text_representation or numeric_value_out_of_range then
        return empty_page || '{"restart":true}'::jsonb;
    end;

    if feed_view = 'forYou' and filter_kind is null and (snapshot_id is not null or (use_prepared and page_cursor is null)) then
        select coalesce((select version from discovery_private.schedules where student_id = viewer), 0)
            into current_version;
        select * into snapshot from discovery_private.snapshots s
        where s.viewer_id = viewer and s.schedule_version = current_version and (
            (snapshot_id is not null and s.id = snapshot_id and s.created_at > now() - interval '20 minutes')
            or (snapshot_id is null and s.created_at > now() - interval '5 minutes')
        )
        order by s.created_at desc limit 1;
    end if;

    if snapshot_id is not null and snapshot.id is null then
        return empty_page || '{"restart":true}'::jsonb;
    end if;

    if snapshot.id is not null and not tail then
        with candidates as materialized (
            select p.id, x.score, x.position
            from unnest(snapshot.profile_ids, snapshot.scores) with ordinality as x(person_id, score, position)
            join public.profiles p on p.id = x.person_id
            join discovery_private.schedules s on s.student_id = x.person_id
            where x.position > cursor_offset
            order by x.position limit 25
        ), page as (
            select * from candidates order by position limit 24
        )
        select jsonb_build_object(
            'cards', coalesce(jsonb_agg(discovery_private.card(viewer, id, score) order by position), '[]'::jsonb),
            'nextCursor', case
                when (select count(*) from candidates) > 24 then
                    jsonb_build_object('snapshot', snapshot.id, 'offset', max(position))::text
                when snapshot.has_more then
                    jsonb_build_object('snapshot', snapshot.id, 'tail', true)::text
                else null end,
            'count', null
        ) into result from page;
        if jsonb_array_length(result -> 'cards') > 0 or not snapshot.has_more then
            return result || jsonb_build_object(
                'source', 'prepared', 'snapshotAgeSeconds', extract(epoch from now() - snapshot.created_at)
            );
        end if;
    end if;

    with ranked as (
        select * from discovery_private.rank_candidates(viewer, feed_view, filter_kind, filter_value)
    ), candidates as materialized (
        select * from ranked r
        where (snapshot.id is null or r.person_id <> all(snapshot.profile_ids))
            and (cursor_score is null or r.minutes < cursor_score or (r.minutes = cursor_score and r.person_id > cursor_id))
        order by minutes desc, person_id limit 25
    ), page as (
        select * from candidates order by minutes desc, person_id limit 24
    )
    select jsonb_build_object(
        'cards', coalesce(jsonb_agg(discovery_private.card(viewer, person_id, minutes)
            order by minutes desc, person_id), '[]'::jsonb),
        'nextCursor', case when (select count(*) from candidates) > 24 then
            (select jsonb_build_object('score', minutes, 'id', person_id, 'snapshot', snapshot.id, 'tail', true)::text
             from page order by minutes, person_id desc limit 1)
            else null end,
        'count', case when filter_kind is not null then (select count(*) from ranked) else null end,
        'source', 'compact'
    ) into result from page;

    return result;
end;
$$;

create function public.search_discovery_people(feed_view text, name_query text)
returns table (id uuid, full_name text)
language sql stable security invoker set search_path = '' as $$
    select p.id, p.full_name
    from discovery_private.rank_candidates((select auth.uid()), feed_view, 'name', left(trim(name_query), 100)) r
    join public.profiles p on p.id = r.person_id
    where (select auth.uid()) is not null and length(trim(name_query)) > 0
    order by r.minutes desc, p.id limit 6;
$$;

create function public.touch_discovery_feed()
returns void language plpgsql security invoker set search_path = '' as $$
declare
    viewer uuid := auth.uid();
begin
    if viewer is not null then perform discovery_private.queue_refresh(viewer, false); end if;
end;
$$;

create function discovery_private.refresh_feeds(batch_size integer default 40)
returns integer language plpgsql set search_path = '' as $$
declare
    job discovery_private.refresh_queue%rowtype;
    schedule_version bigint;
    refreshed integer := 0;
    completed_viewers uuid[] := array[]::uuid[];
    completed_due timestamptz[] := array[]::timestamptz[];
    deadline timestamptz := clock_timestamp() + interval '3 seconds';
begin
    if not exists (select 1 from discovery_private.worker_config where enabled) then return 0; end if;
    if not pg_try_advisory_xact_lock(76129, 1) then return 0; end if;
    delete from discovery_private.snapshots where created_at < now() - interval '20 minutes';
    delete from discovery_private.refresh_queue where requested_at < now() - interval '15 minutes';

    for job in
        select q.* from discovery_private.refresh_queue q where q.due_at <= clock_timestamp()
        order by q.priority desc, q.due_at, q.viewer_id limit greatest(1, least(batch_size, 100))
    loop
        select coalesce((select version from discovery_private.schedules where student_id = job.viewer_id), 0)
            into schedule_version;

        insert into discovery_private.snapshots (viewer_id, schedule_version, profile_ids, scores, has_more)
        select job.viewer_id, schedule_version,
            coalesce((array_agg(person_id order by minutes desc, person_id))[1:120], array[]::uuid[]),
            coalesce((array_agg(minutes order by minutes desc, person_id))[1:120], array[]::integer[]),
            count(*) > 120
        from (
            select * from discovery_private.rank_candidates(job.viewer_id, 'forYou', null, null)
            order by minutes desc, person_id limit 121
        ) ranked;

        completed_viewers := array_append(completed_viewers, job.viewer_id);
        completed_due := array_append(completed_due, job.due_at);
        refreshed := refreshed + 1;
        exit when clock_timestamp() >= deadline;
    end loop;

    -- Update the queue at the end so ranking a batch doesn't hold up schedule saves.
    -- A schedule write can enqueue a newer job while an older ranking is being prepared.
    update discovery_private.refresh_queue q
    set due_at = clock_timestamp() + interval '4 minutes', priority = false
    from unnest(completed_viewers, completed_due) as completed(viewer_id, due_at)
    where q.viewer_id = completed.viewer_id and q.due_at = completed.due_at;
    return refreshed;
end;
$$;

revoke execute on all functions in schema discovery_private from public, anon, authenticated;
grant execute on function discovery_private.rank_candidates(uuid, text, text, text),
    discovery_private.card(uuid, uuid, integer), discovery_private.queue_refresh(uuid, boolean) to authenticated;

revoke execute on function public.read_discovery_feed(text, text, text, text, boolean),
    public.search_discovery_people(text, text), public.touch_discovery_feed() from public, anon;
grant execute on function public.read_discovery_feed(text, text, text, text, boolean),
    public.search_discovery_people(text, text), public.touch_discovery_feed() to authenticated;

create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('discovery-refresh', '* * * * *', 'select discovery_private.refresh_feeds()');
