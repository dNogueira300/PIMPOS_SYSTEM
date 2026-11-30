import { expect, test } from "@playwright/test";

import { sqlLocal } from "./ayudas/base";
import { conCerrojo } from "./ayudas/cerrojo";
import { entrarComo } from "./ayudas/sesion";
import { apartarLasDemas, dia, ponerDiaMes } from "./ayudas/tematicas";
import { borrarUsuario } from "./ayudas/usuarios";

/**
 * Los productos de la sección de temporada, en fila en escritorio.
 *
 * Con una o dos tarjetas, la sección las ponía en una columna estrecha para
 * dejar sitio a la pizarra de precios al lado; sin pizarra (todos con foto),
 * quedaban una encima de otra también en escritorio. Lo vio Dan el 29/11/2026
 * con el Panetón y el Panetoncito. En el celular, una debajo de otra es lo
 * correcto.
 *
 * Corre en el proyecto `tematicas`, con su cerrojo: viste el sitio entero.
 */
test("dos productos con foto y sin pizarra van en fila en escritorio", async ({
  page,
  browser,
}) => {
  test.setTimeout(600_000);
  await conCerrojo("tematicas", async () => {
    const sufijo = Date.now();
    const slugs = [`tarjeta-a-${sufijo}`, `tarjeta-b-${sufijo}`];
    const [inicio, fin, evento, estilo] = sqlLocal(
      `select concat_ws('|', inicio, fin, coalesce(fecha_evento, ''), estilo) from public.tematicas where slug = 'navidad'`,
    )
      .trim()
      .split("|");
    const ids = sqlLocal(
      `select string_agg(producto_id::text, ',') from public.tematica_productos tp
         join public.tematicas t on t.id = tp.tematica_id where t.slug = 'navidad'`,
    ).trim();
    // Solo estos dos en la sección, los dos con foto (la fila basta: la
    // sección mira si hay ruta, no si el archivo existe).
    sqlLocal(`
      delete from public.tematica_productos
       where tematica_id = (select id from public.tematicas where slug = 'navidad');
      ${slugs
        .map(
          (slug, i) => `
      insert into public.productos (categoria_id, nombre, slug, estado)
      select id, 'Tarjeta ${i + 1} ${sufijo}', '${slug}', 'publicado' from public.categorias_producto
       where deleted_at is null order by orden limit 1;
      insert into public.producto_variantes (producto_id, nombre, precio, unidad_venta, es_predeterminada)
      select id, 'Unidad', 10, 'unidad', true from public.productos where slug = '${slug}';
      insert into public.producto_imagenes (producto_id, ruta, alt, es_principal)
      select id, '${slug}.webp', 'Foto de prueba', true from public.productos where slug = '${slug}';
      insert into public.tematica_productos (tematica_id, producto_id, solo_temporada, orden)
      select t.id, p.id, false, ${i} from public.tematicas t, public.productos p
       where t.slug = 'navidad' and p.slug = '${slug}';`,
        )
        .join("\n")}
    `);
    const restaurarLasDemas = apartarLasDemas("navidad");
    const escritorio = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    let usuario: Awaited<ReturnType<typeof entrarComo>> | null = null;
    try {
      usuario = await entrarComo(page, "administrador");
      await page.goto("/admin/contenido/tematicas/navidad");
      const cuando = page.getByRole("tabpanel", { name: "Cuándo" });
      await ponerDiaMes(cuando, "Empieza el", dia(1));
      await ponerDiaMes(cuando, "Termina el", dia(6));
      await cuando.getByRole("radio", { name: /Encendida ya/ }).check();
      await page.getByRole("button", { name: "Guardar" }).click();
      await page.waitForURL("/admin/contenido/tematicas");

      const sitio = await escritorio.newPage();
      await sitio.goto("/");
      const tarjetas = sitio.locator("[data-seccion-temporada] ul > li");
      await expect(tarjetas).toHaveCount(2);
      const [a, b] = await tarjetas.evaluateAll((lis) =>
        lis.map((li) => li.getBoundingClientRect()),
      );
      expect(Math.abs(a!.top - b!.top), "las dos en la misma fila").toBeLessThan(1);
      expect(b!.left).toBeGreaterThan(a!.right);
    } finally {
      await escritorio.close();
      sqlLocal(`
        delete from public.tematica_productos
         where producto_id in (select id from public.productos where slug in ('${slugs.join("','")}'));
        delete from public.producto_imagenes
         where producto_id in (select id from public.productos where slug in ('${slugs.join("','")}'));
        delete from public.producto_variantes
         where producto_id in (select id from public.productos where slug in ('${slugs.join("','")}'));
        delete from public.productos where slug in ('${slugs.join("','")}');
        ${
          ids
            ? `insert into public.tematica_productos (tematica_id, producto_id, solo_temporada, orden)
               select (select id from public.tematicas where slug = 'navidad'), p::uuid, false, 0
                 from unnest(string_to_array('${ids}', ',')) as p
               on conflict do nothing;`
            : ""
        }
        update public.tematicas
           set encendido = 'fechas', inicio = '${inicio}', fin = '${fin}',
               fecha_evento = nullif('${evento}', ''), estilo = '${estilo}'
         where slug = 'navidad';
      `);
      restaurarLasDemas();
      if (usuario) await borrarUsuario(usuario.id);
    }
  });
});
