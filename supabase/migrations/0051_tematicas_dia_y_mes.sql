-- =============================================================================
-- 0051 · Las temáticas, por día y mes (sin año)
--
-- Pedido de Dan del 29/11/2026: quien maneja el panel no tiene por qué pensar
-- en años. «Del 1 de diciembre al 25 de diciembre» vale para siempre: cada año
-- la temática se enciende sola en esas fechas, sin volver a ponerlas.
--
--   · `inicio`, `fin` y `fecha_evento` pasan de `date` a texto «MM-DD». Una
--     campaña puede cruzar el año («20/12 al 02/01»): si el fin es anterior al
--     inicio, termina al año siguiente.
--   · La campaña «de hoy» es la que contiene hoy o, si no, la próxima
--     (`app.tematica_campana`). Las vistas siguen dando fechas de verdad
--     (`campana_*` en el panel, `fecha_evento` en la del sitio), así que la
--     cuenta regresiva y los textos del panel no cambian de forma.
--   · Lo puesto a mano sigue caducando al terminar la campaña (la de hoy o la
--     próxima): al año siguiente, la temática vuelve sola a «según fechas».
--   · Entre dos alternativas (Halloween y la Canción Criolla, 0050), la
--     «Apagada» ya no caduca: es la fiesta que el negocio no celebra, y lo sigue
--     siendo cada año hasta que alguien la cambie. Antes había que volver a
--     elegirla cada año.
--   · Desaparece «Las fechas de esta campaña ya pasaron»: sin año, nunca pasan.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Día y mes
-- -----------------------------------------------------------------------------

-- «MM-DD» que existe en algún año (el 29/02 vale: en un año sin él, cuenta el
-- 28). Para un `check`: inmutable y sin subconsultas.
create function app.dia_mes_valido(p_dia text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_dia is null or p_dia !~ '^\d{2}-\d{2}$' then
    return false;
  end if;
  perform make_date(2000, split_part(p_dia, '-', 1)::int, split_part(p_dia, '-', 2)::int);
  return true;
exception when others then
  return false;
end;
$$;

-- El día «MM-DD» en un año concreto. El 29/02 de un año sin él es el 28/02.
create function app.dia_en_anio(p_dia text, p_anio int)
returns date
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_mes int := split_part(p_dia, '-', 1)::int;
  v_dia int := split_part(p_dia, '-', 2)::int;
begin
  if v_mes = 2 and v_dia = 29
     and not (p_anio % 4 = 0 and (p_anio % 100 <> 0 or p_anio % 400 = 0)) then
    v_dia := 28;
  end if;
  return make_date(p_anio, v_mes, v_dia);
end;
$$;

-- La campaña que contiene `p_hoy` o, si no, la próxima: [inicio, fin], los dos
-- incluidos. Si el fin es anterior al inicio, la campaña cruza el año.
create function app.tematica_campana(p_inicio text, p_fin text, p_hoy date)
returns daterange
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_anio int := extract(year from p_hoy)::int;
  v_cruza boolean := p_fin < p_inicio;
  v_ini date;
  v_fin date;
begin
  -- Las campañas no se pisan entre años (duran menos de uno): la primera que
  -- todavía no ha terminado es la de hoy o la próxima.
  for a in v_anio - 1 .. v_anio + 1 loop
    v_ini := app.dia_en_anio(p_inicio, a);
    v_fin := app.dia_en_anio(p_fin, case when v_cruza then a + 1 else a end);
    if v_fin >= p_hoy then
      return daterange(v_ini, v_fin, '[]');
    end if;
  end loop;
  return null;
end;
$$;
comment on function app.tematica_campana(text, text, date) is
  'La campaña (fechas de verdad) que contiene el día, o la próxima. Inicio y fin son «MM-DD».';

-- El día «MM-DD» dentro de una campaña (la primera vez que cae desde su
-- inicio), o NULL si cae fuera.
create function app.dia_en_campana(p_campana daterange, p_dia text)
returns date
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_fecha date;
begin
  if p_campana is null or p_dia is null then
    return null;
  end if;
  v_fecha := app.dia_en_anio(p_dia, extract(year from lower(p_campana))::int);
  if v_fecha < lower(p_campana) then
    v_fecha := app.dia_en_anio(p_dia, extract(year from lower(p_campana))::int + 1);
  end if;
  return case when v_fecha <@ p_campana then v_fecha end;
end;
$$;

-- Si dos campañas «MM-DD» comparten algún día, en cualquier año. Basta mirar
-- dos años seguidos: una campaña dura menos de uno.
create function app.dias_se_cruzan(p_ini1 text, p_fin1 text, p_ini2 text, p_fin2 text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select exists (
    select 1
      from generate_series(2001, 2002) a1, generate_series(2001, 2002) a2
     where daterange(app.dia_en_anio(p_ini1, a1),
                     app.dia_en_anio(p_fin1, case when p_fin1 < p_ini1 then a1 + 1 else a1 end), '[]')
        && daterange(app.dia_en_anio(p_ini2, a2),
                     app.dia_en_anio(p_fin2, case when p_fin2 < p_ini2 then a2 + 1 else a2 end), '[]')
  );
$$;

revoke execute on function app.dia_mes_valido(text), app.dia_en_anio(text, int),
  app.tematica_campana(text, text, date), app.dia_en_campana(daterange, text),
  app.dias_se_cruzan(text, text, text, text) from public;
grant execute on function app.dia_mes_valido(text), app.dia_en_anio(text, int),
  app.tematica_campana(text, text, date), app.dia_en_campana(daterange, text),
  app.dias_se_cruzan(text, text, text, text) to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Las columnas
--
-- Las vistas dependen de ellas: se borran aquí y se recrean abajo, con sus
-- permisos (`productos_de_temporada` no las lee).
-- -----------------------------------------------------------------------------
drop view public.tematicas_panel;
drop view public.tematica_publica;

alter table public.tematicas drop constraint tematicas_fechas_en_orden;
alter table public.tematicas drop constraint tematicas_encendido_completo;

-- El trigger de reglas no corre con un `alter`: los datos se convierten tal cual.
alter table public.tematicas
  alter column inicio type text using to_char(inicio, 'MM-DD'),
  alter column fin type text using to_char(fin, 'MM-DD'),
  alter column fecha_evento type text using to_char(fecha_evento, 'MM-DD');

alter table public.tematicas
  add constraint tematicas_dias_validos check (
    app.dia_mes_valido(inicio) and app.dia_mes_valido(fin)
    and (fecha_evento is null or app.dia_mes_valido(fecha_evento))
  ),
  -- «Según fechas» no lleva nada; «Encendida», desde y hasta; la «Apagada» de
  -- una alternativa no caduca (sin hasta), las demás sí.
  add constraint tematicas_encendido_completo check (
    (encendido = 'fechas' and encendido_desde is null and encendido_hasta is null)
    or (encendido = 'encendida' and encendido_desde is not null and encendido_hasta is not null)
    or (encendido = 'apagada' and encendido_desde is not null)
  );

comment on column public.tematicas.inicio is 'Día y mes en que empieza, «MM-DD». Vale para todos los años.';
comment on column public.tematicas.fin is
  'Día y mes en que termina, «MM-DD», incluido. Si es anterior al inicio, termina al año siguiente.';
comment on column public.tematicas.fecha_evento is 'Día y mes de la fiesta, «MM-DD», para la cuenta regresiva.';
comment on column public.tematicas.encendido is
  '«fechas»: activa en su campaña de cada año. «encendida»/«apagada»: a mano, hasta encendido_hasta '
  '(la «apagada» de una alternativa, sin fin); después mandan las fechas.';

-- La «Apagada» de una alternativa ya no caduca (la Canción Criolla de fábrica).
-- Sin auditar: es el estado de partida de la regla nueva, no un cambio de una
-- persona (trampa de 0024).
alter table public.tematicas disable trigger tematicas_reglas;
alter table public.tematicas disable trigger tematicas_sellar_autoria;
alter table public.tematicas disable trigger auditar_tematicas;
alter table public.tematicas disable trigger tematicas_set_updated_at;
update public.tematicas
   set encendido_hasta = null
 where encendido = 'apagada' and app.tematica_alternativa(slug) is not null;
alter table public.tematicas enable trigger tematicas_set_updated_at;
alter table public.tematicas enable trigger auditar_tematicas;
alter table public.tematicas enable trigger tematicas_sellar_autoria;
alter table public.tematicas enable trigger tematicas_reglas;

-- -----------------------------------------------------------------------------
-- ¿Cuál está activa hoy? (0047, con la campaña de cada año)
-- -----------------------------------------------------------------------------
create or replace function app.tematica_activa_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select t.id
    from public.tematicas t,
         lateral (select (now() at time zone 'America/Lima')::date as hoy) h,
         lateral (select app.tematica_campana(t.inicio, t.fin, h.hoy) as c) w
   where case
           when t.encendido <> 'fechas' and (t.encendido_hasta is null or h.hoy <= t.encendido_hasta)
             then t.encendido = 'encendida'
           else h.hoy <@ w.c
         end
   order by lower(w.c)
   limit 1;
$$;

-- -----------------------------------------------------------------------------
-- Las reglas de fechas y modo (0047 y 0050), por día y mes
-- -----------------------------------------------------------------------------
create or replace function app.tematicas_reglas()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_hoy         date := (now() at time zone 'America/Lima')::date;
  v_alternativa text := app.tematica_alternativa(new.slug);
  v_campana     daterange;
  v_ventana     daterange;
  v_otra        text;
  v_es_alterna  boolean;
begin
  -- Lo de abajo calcula con los días: antes, que existan (el `check` corre
  -- después de este trigger, y sin esto el error sería de fechas, sin frase).
  if not (app.dia_mes_valido(new.inicio) and app.dia_mes_valido(new.fin)
          and (new.fecha_evento is null or app.dia_mes_valido(new.fecha_evento))) then
    raise exception 'Elige un día y un mes que existan.' using errcode = '23514';
  end if;

  -- Un encendido a mano que ya caducó cuenta como «según fechas»: guardar
  -- cualquier otra cosa (un texto, un producto) no puede chocar con él.
  if tg_op = 'UPDATE' and old.encendido <> 'fechas' and old.encendido_hasta is not null
     and v_hoy > old.encendido_hasta and new.encendido = old.encendido then
    new.encendido := 'fechas';
  end if;

  -- Cambiar las fechas devuelve la temática a «según fechas», salvo que el
  -- mismo cambio ponga un modo nuevo, o que sea la «Apagada» de una
  -- alternativa: esa es la fiesta que el negocio no celebra (0050).
  if tg_op = 'UPDATE'
     and (new.inicio is distinct from old.inicio or new.fin is distinct from old.fin)
     and new.encendido = old.encendido
     and not (new.encendido = 'apagada' and v_alternativa is not null) then
    new.encendido := 'fechas';
  end if;

  v_campana := app.tematica_campana(new.inicio, new.fin, v_hoy);

  -- Desde y hasta cuándo vale lo manual los pone siempre este trigger: lo que
  -- llegue de la aplicación se ignora (la RLS decide qué fila, no qué valor).
  -- Vale hasta el fin de la campaña de hoy o de la próxima; la «Apagada» de una
  -- alternativa, sin fin.
  if new.encendido = 'fechas' then
    new.encendido_desde := null;
    new.encendido_hasta := null;
  else
    if tg_op = 'INSERT' or new.encendido is distinct from old.encendido
       or new.inicio is distinct from old.inicio or new.fin is distinct from old.fin then
      new.encendido_desde := case
                               when tg_op = 'UPDATE' and new.encendido = old.encendido then old.encendido_desde
                               else v_hoy
                             end;
      new.encendido_hasta := upper(v_campana) - 1;
    else
      new.encendido_desde := old.encendido_desde;
      new.encendido_hasta := old.encendido_hasta;
    end if;
    if new.encendido = 'apagada' and v_alternativa is not null then
      new.encendido_hasta := null;
    end if;
  end if;

  -- Una sola activa a la vez. Dos temáticas chocan si sus días se cruzan en
  -- algún año, o si lo encendido a mano (desde el día en que se encendió hasta
  -- el fin de su campaña) pisa la campaña de la otra. El cerrojo evita que dos
  -- guardados a la vez se crucen sin verse (ver 0047).
  --
  -- Entre alternativas (0050) el cruce se perdona si una de las dos está
  -- «Apagada»: no puede encenderse.
  v_ventana := daterange(
                 least(lower(v_campana), case when new.encendido = 'encendida' then new.encendido_desde
                                              else lower(v_campana) end),
                 upper(v_campana), '[)');
  perform pg_advisory_xact_lock(hashtext('public.tematicas'));
  select t.nombre, coalesce(t.slug = v_alternativa, false)
    into v_otra, v_es_alterna
    from public.tematicas t,
         lateral (select app.tematica_campana(t.inicio, t.fin, v_hoy) as c) w
   where t.id <> new.id
     and (
           app.dias_se_cruzan(t.inicio, t.fin, new.inicio, new.fin)
           or daterange(
                least(lower(w.c), case when t.encendido = 'encendida' and v_hoy <= t.encendido_hasta
                                       then t.encendido_desde else lower(w.c) end),
                upper(w.c), '[)') && v_ventana
         )
     and not (
           coalesce(t.slug = v_alternativa, false)
           and (
             (t.encendido = 'apagada' and (t.encendido_hasta is null or v_hoy <= t.encendido_hasta))
             or new.encendido = 'apagada'
           )
         )
   limit 1;
  if v_otra is not null and v_es_alterna then
    raise exception 'Las fechas se cruzan con «%». Las dos son para la misma fiesta: deja una de las dos «Apagada».',
      v_otra
      using errcode = 'P0001';
  elsif v_otra is not null then
    raise exception 'Las fechas se cruzan con «%». Cambia las fechas de una de las dos.', v_otra
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Vistas
-- -----------------------------------------------------------------------------

-- Para el panel: los días y mes guardados, la campaña de hoy o la próxima con
-- fechas de verdad, si está activa y qué modo manda de verdad.
create view public.tematicas_panel
with (security_invoker = true) as
select
  t.*,
  (t.id = app.tematica_activa_id()) as activa,
  case
    when t.encendido <> 'fechas'
         and (t.encendido_hasta is null or (now() at time zone 'America/Lima')::date <= t.encendido_hasta)
      then t.encendido
    else 'fechas'
  end as encendido_vigente,
  lower(c.campana)     as campana_inicio,
  upper(c.campana) - 1 as campana_fin,
  app.dia_en_campana(c.campana, t.fecha_evento) as campana_evento
from public.tematicas t,
     lateral (select app.tematica_campana(t.inicio, t.fin, (now() at time zone 'America/Lima')::date) as campana) c;
comment on view public.tematicas_panel is
  'Las temáticas con su estado de hoy y su campaña (la de hoy o la próxima), para el panel.';
revoke all on public.tematicas_panel from anon;
grant select on public.tematicas_panel to authenticated;

-- Para el sitio: la temática activa, una fila o ninguna. `fecha_evento` es la
-- fecha de verdad de la fiesta en esta campaña, como antes.
create view public.tematica_publica
with (security_invoker = true) as
select t.slug, t.nombre,
       app.dia_en_campana(
         app.tematica_campana(t.inicio, t.fin, (now() at time zone 'America/Lima')::date),
         t.fecha_evento) as fecha_evento,
       t.texto_aviso, t.mensajes_cinta, t.titulo, t.entradilla, t.estilo
  from public.tematicas t
 where t.id = app.tematica_activa_id();
comment on view public.tematica_publica is
  'La temática activa hoy, con sus textos, su estilo y la fecha de su fiesta. Vacía si no hay ninguna.';
grant select on public.tematica_publica to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Guardar desde el panel (0048), con los días como «MM-DD»
-- -----------------------------------------------------------------------------
create or replace function public.guardar_tematica(p_tematica uuid, p_datos jsonb, p_productos jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not (select app.es_rol('superadmin', 'administrador')) then
    raise exception 'Solo la administración puede cambiar las temáticas.' using errcode = '42501';
  end if;

  -- Un encendido a mano caducado se lleva antes a «según fechas»: así, pedir
  -- «encendida» otra vez cuenta como encenderla, con sus reglas.
  update public.tematicas
     set encendido = 'fechas'
   where id = p_tematica
     and encendido <> 'fechas'
     and encendido_hasta is not null
     and (now() at time zone 'America/Lima')::date > encendido_hasta;

  update public.tematicas
     set inicio         = p_datos ->> 'inicio',
         fin            = p_datos ->> 'fin',
         fecha_evento   = nullif(p_datos ->> 'fecha_evento', ''),
         encendido      = coalesce(p_datos ->> 'encendido', 'fechas'),
         estilo         = coalesce(nullif(p_datos ->> 'estilo', ''), estilo),
         texto_aviso    = nullif(btrim(p_datos ->> 'texto_aviso'), ''),
         mensajes_cinta = coalesce(
                            array(select btrim(m)
                                    from jsonb_array_elements_text(coalesce(p_datos -> 'mensajes_cinta', '[]'::jsonb)) as m
                                   where btrim(m) <> ''),
                            '{}'),
         titulo         = nullif(btrim(p_datos ->> 'titulo'), ''),
         entradilla     = nullif(btrim(p_datos ->> 'entradilla'), '')
   where id = p_tematica;
  if not found then
    raise exception 'Esa temática ya no existe. Recarga la página.' using errcode = 'P0001';
  end if;

  delete from public.tematica_productos tp
   where tp.tematica_id = p_tematica
     and tp.producto_id not in (
           select (e ->> 'producto_id')::uuid
             from jsonb_array_elements(coalesce(p_productos, '[]'::jsonb)) as e);

  insert into public.tematica_productos (tematica_id, producto_id, solo_temporada, orden)
  select distinct on ((x.e ->> 'producto_id')::uuid)
         p_tematica, (x.e ->> 'producto_id')::uuid,
         coalesce((x.e ->> 'solo_temporada')::boolean, false), (x.o - 1)::integer
    from jsonb_array_elements(coalesce(p_productos, '[]'::jsonb)) with ordinality as x(e, o)
   order by (x.e ->> 'producto_id')::uuid, x.o
  on conflict (tematica_id, producto_id) do update
     set solo_temporada = excluded.solo_temporada,
         orden          = excluded.orden
   where (public.tematica_productos.solo_temporada, public.tematica_productos.orden)
         is distinct from (excluded.solo_temporada, excluded.orden);
end;
$$;
