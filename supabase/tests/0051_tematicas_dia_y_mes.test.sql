-- Verifica las temáticas por día y mes (0051).
--
-- Lo que se defiende:
--   · las fechas se guardan como «MM-DD», solo si existen, y valen todos los años;
--   · una campaña puede cruzar el año;
--   · la campaña de hoy (o la próxima) sale con fechas de verdad en el panel y
--     la fiesta, en la vista del sitio;
--   · lo puesto a mano caduca al terminar la campaña, y la «Apagada» de una
--     alternativa no caduca nunca;
--   · el panel guarda «MM-DD» y la base rechaza otra forma.
begin;
create function pg_temp.md(n int) returns text language sql as
  $f$ select to_char((now() at time zone 'America/Lima')::date + n, 'MM-DD') $f$;
select plan(27);

insert into auth.users (id, email, created_at, updated_at) values
  ('66666666-6666-6666-6666-666666666666', 'admin0051@pimpos.test', now(), now());
update public.perfiles set rol = 'administrador', activo = true
 where id = '66666666-6666-6666-6666-666666666666';

create temp table ref as
select (now() at time zone 'America/Lima')::date as hoy,
       (select id from public.tematicas where slug = 'navidad') as navidad;
grant select on ref to anon, authenticated;

-- Las demás, lejos de todo lo que esta prueba mueve (Halloween y la Canción
-- Criolla juntas, la Canción Criolla apagada).
alter table public.tematicas disable trigger tematicas_reglas;
update public.tematicas
   set inicio = pg_temp.md(320), fin = pg_temp.md(330), fecha_evento = null,
       encendido = case slug when 'cancion-criolla' then 'apagada' else 'fechas' end,
       encendido_desde = case slug when 'cancion-criolla' then (select hoy from ref) end,
       encendido_hasta = null
 where slug in ('cancion-criolla', 'halloween');
update public.tematicas
   set inicio = pg_temp.md(250), fin = pg_temp.md(260), fecha_evento = null,
       encendido = 'fechas', encendido_desde = null, encendido_hasta = null
 where slug = 'dia-de-la-madre';
alter table public.tematicas enable trigger tematicas_reglas;

-- ---------------------------------------------------------------------------
-- Día y mes
-- ---------------------------------------------------------------------------
select col_type_is('public', 'tematicas', 'inicio', 'text', 'el inicio es día y mes, sin año');
select is(
  (select concat_ws('|', inicio, fin, fecha_evento) from public.tematicas where slug = 'navidad'),
  '12-01|12-26|12-25', 'Navidad conserva sus días de fábrica');
select throws_ok($$ update public.tematicas set inicio = '13-01' where slug = 'navidad' $$,
  '23514', null, 'un mes que no existe no entra');
select throws_ok($$ update public.tematicas set fin = '02-30' where slug = 'navidad' $$,
  '23514', null, 'ni un día que no existe');
select throws_ok($$ update public.tematicas set inicio = '2026-12-01' where slug = 'navidad' $$,
  '23514', null, 'ni una fecha con año');
select is(app.dia_en_anio('02-29', 2027), '2027-02-28'::date, 'el 29/02 cuenta como 28/02 en un año sin él');

-- ---------------------------------------------------------------------------
-- La campaña de cada año
-- ---------------------------------------------------------------------------
select is(app.tematica_campana('12-01', '12-25', '2026-11-29'), daterange('2026-12-01', '2026-12-25', '[]'),
  'antes de sus fechas, la campaña es la de este año');
select is(app.tematica_campana('12-01', '12-25', '2026-12-26'), daterange('2027-12-01', '2027-12-25', '[]'),
  'pasadas, la del año siguiente: no hay que volver a ponerlas');
select is(app.tematica_campana('12-20', '01-02', '2027-01-01'), daterange('2026-12-20', '2027-01-02', '[]'),
  'una campaña puede cruzar el año: el 01/01 sigue en la que empezó en diciembre');
select is(app.tematica_campana('12-20', '01-02', '2027-01-03'), daterange('2027-12-20', '2028-01-02', '[]'),
  'y al día siguiente de terminar, la próxima');
select ok(app.dias_se_cruzan('12-20', '01-05', '01-01', '01-03'), 'unos días de enero se cruzan con una campaña que cruza el año');
select ok(not app.dias_se_cruzan('12-20', '01-05', '01-06', '01-10'), 'los días pegados no se cruzan');

-- Navidad alrededor de hoy, con la fiesta dentro de 3 días.
update public.tematicas set inicio = pg_temp.md(-1), fin = pg_temp.md(5), fecha_evento = pg_temp.md(3)
 where slug = 'navidad';
select is(app.tematica_activa_id(), (select navidad from ref), 'en sus días, está activa');
set local role anon;
select is((select fecha_evento from public.tematica_publica), (select hoy + 3 from ref),
  'el sitio recibe la fecha de verdad de la fiesta, para la cuenta regresiva');
reset role;
select is(
  (select concat_ws('|', campana_inicio, campana_fin, campana_evento) from public.tematicas_panel where slug = 'navidad'),
  concat_ws('|', (select hoy - 1 from ref), (select hoy + 5 from ref), (select hoy + 3 from ref)),
  'el panel ve la campaña de hoy con fechas de verdad');

-- Una campaña que terminó ayer: la próxima es dentro de casi un año.
update public.tematicas set inicio = pg_temp.md(-10), fin = pg_temp.md(-1), fecha_evento = null
 where slug = 'navidad';
select is(app.tematica_activa_id(), null::uuid, 'terminada la campaña, no está activa');
select ok((select campana_inicio > (select hoy + 300 from ref) from public.tematicas_panel where slug = 'navidad'),
  'y el panel ya dice cuándo vuelve, el año siguiente');

-- ---------------------------------------------------------------------------
-- Lo manual
-- ---------------------------------------------------------------------------
update public.tematicas set inicio = pg_temp.md(10), fin = pg_temp.md(20) where slug = 'navidad';
update public.tematicas set encendido = 'encendida' where slug = 'navidad';
select is(app.tematica_activa_id(), (select navidad from ref), 'encendida antes de sus días, está activa');
select is((select encendido_hasta from public.tematicas where slug = 'navidad'), (select hoy + 20 from ref),
  'hasta el fin de su próxima campaña');
update public.tematicas set encendido = 'apagada' where slug = 'navidad';
select is((select encendido_hasta from public.tematicas where slug = 'navidad'), (select hoy + 20 from ref),
  'apagada a mano también caduca al terminar la campaña');
update public.tematicas set encendido = 'fechas' where slug = 'navidad';

-- La «Apagada» de una alternativa no caduca: ni años después.
alter table public.tematicas disable trigger tematicas_reglas;
update public.tematicas set encendido_desde = (select hoy - 1000 from ref) where slug = 'cancion-criolla';
alter table public.tematicas enable trigger tematicas_reglas;
select is((select encendido_vigente from public.tematicas_panel where slug = 'cancion-criolla'), 'apagada',
  'la Canción Criolla apagada sigue apagada años después');
update public.tematicas set titulo = 'Otro título' where slug = 'cancion-criolla';
select is(
  (select concat_ws('|', encendido, coalesce(encendido_hasta::text, 'sin fin')) from public.tematicas
    where slug = 'cancion-criolla'),
  'apagada|sin fin', 'y guardar otra cosa no la enciende');
update public.tematicas set inicio = pg_temp.md(321), fin = pg_temp.md(331) where slug = 'cancion-criolla';
select is(
  (select concat_ws('|', encendido, coalesce(encendido_hasta::text, 'sin fin')) from public.tematicas
    where slug = 'cancion-criolla'),
  'apagada|sin fin', 'ni cambiarle los días');

-- ---------------------------------------------------------------------------
-- Por el panel
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "66666666-6666-6666-6666-666666666666", "rol": "administrador"}';
select lives_ok(
  $$ select public.guardar_tematica((select navidad from ref),
       jsonb_build_object('inicio', '12-20', 'fin', '01-02', 'fecha_evento', '12-25', 'encendido', 'fechas'),
       '[]'::jsonb) $$,
  'el panel guarda días y mes, también una campaña que cruza el año');
select is(
  (select concat_ws('|', inicio, fin, fecha_evento) from public.tematicas where slug = 'navidad'),
  '12-20|01-02|12-25', 'y quedan guardados así');
select throws_ok(
  $$ select public.guardar_tematica((select navidad from ref),
       jsonb_build_object('inicio', '2026-12-20', 'fin', '01-02', 'encendido', 'fechas'), '[]'::jsonb) $$,
  '23514', null, 'una fecha con año no entra por el panel');
select is((select count(*)::int from public.tematicas_panel), 4, 'el panel ve las cuatro temáticas');
reset role;

select * from finish();
rollback;
