import { expect, test } from "@playwright/test";

import { sqlLocal } from "./ayudas/base";
import { conCerrojo } from "./ayudas/cerrojo";
import { entrarComo } from "./ayudas/sesion";
import { apartarLasDemas, dia, ponerDiaMes } from "./ayudas/tematicas";
import { borrarUsuario } from "./ayudas/usuarios";

/**
 * Una pestaña del sitio que ya estaba abierta se entera de la temática.
 *
 * La temática vive en la cáscara (el layout), y al navegar Next no la vuelve a
 * pedir: el 29/11/2026 Dan encendió Halloween desde el panel y en sus otros
 * dispositivos, con el sitio abierto, no aparecía aunque pasara de una página a
 * otra (un navegador recién abierto sí la veía). `VigiaTematica` refresca la
 * cáscara al volver a la pestaña o al navegar, si hace más de un minuto.
 *
 * El minuto se adelanta con el reloj de Playwright, solo en la pestaña abierta.
 * Corre en el proyecto `tematicas`, con su cerrojo: viste el sitio entero.
 */
test("una pestaña ya abierta ve la temática al volver a ella y al navegar", async ({
  page,
  browser,
}) => {
  test.setTimeout(600_000);
  await conCerrojo("tematicas", async () => {
    const [inicio, fin, evento, estilo] = sqlLocal(
      `select concat_ws('|', inicio, fin, coalesce(fecha_evento, ''), estilo) from public.tematicas where slug = 'halloween'`,
    )
      .trim()
      .split("|");
    const restaurarLasDemas = apartarLasDemas("halloween");
    const otro = await browser.newContext({ viewport: { width: 375, height: 667 } });
    let usuario: Awaited<ReturnType<typeof entrarComo>> | null = null;
    try {
      // El «otro dispositivo»: el sitio abierto, sin temática.
      const abierta = await otro.newPage();
      await abierta.clock.install();
      await abierta.goto("/");
      await expect(abierta.locator("[data-tematica]")).toHaveCount(0);

      usuario = await entrarComo(page, "administrador");
      await page.goto("/admin/contenido/tematicas/halloween");
      const cuando = page.getByRole("tabpanel", { name: "Cuándo" });
      await ponerDiaMes(cuando, "Empieza el", dia(1));
      await ponerDiaMes(cuando, "Termina el", dia(6));
      await cuando.getByRole("radio", { name: /Encendida ya/ }).check();
      await page.getByRole("button", { name: "Guardar" }).click();
      await page.waitForURL("/admin/contenido/tematicas");

      // Vuelve a la pestaña pasado más de un minuto: la cáscara se refresca sola.
      await abierta.clock.fastForward(61_000);
      await abierta.evaluate(() => window.dispatchEvent(new Event("focus")));
      await expect(abierta.locator('[data-tematica="halloween"]')).toHaveCount(1);
      await expect(abierta).toHaveURL(/\/$/);

      // Apagada desde el panel: al navegar, pasado el minuto, desaparece.
      await page.goto("/admin/contenido/tematicas/halloween");
      await page
        .getByRole("tabpanel", { name: "Cuándo" })
        .getByRole("radio", { name: /^Apagada/ })
        .check();
      await page.getByRole("button", { name: "Guardar" }).click();
      await page.waitForURL("/admin/contenido/tematicas");

      await abierta.clock.fastForward(61_000);
      await abierta.getByRole("link", { name: "Productos" }).first().click();
      await abierta.waitForURL("**/productos");
      await expect(abierta.locator("[data-tematica]")).toHaveCount(0);
    } finally {
      await otro.close();
      sqlLocal(`
        update public.tematicas
           set encendido = 'fechas', inicio = '${inicio}', fin = '${fin}',
               fecha_evento = nullif('${evento}', ''), estilo = '${estilo}'
         where slug = 'halloween';
      `);
      restaurarLasDemas();
      if (usuario) await borrarUsuario(usuario.id);
    }
  });
});
