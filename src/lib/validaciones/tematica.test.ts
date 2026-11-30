import { describe, expect, it } from "vitest";

import { esquemaTematica, leerTematica, validarTematica } from "./tematica";

const ID = "11111111-1111-4111-8111-111111111111";
const PRODUCTO = "22222222-2222-4222-8222-222222222222";

function formulario(cambios: Record<string, string> = {}): FormData {
  const fd = new FormData();
  const base: Record<string, string> = {
    id: ID,
    slug: "navidad",
    inicio: "12-01",
    fin: "12-26",
    fecha_evento: "12-25",
    encendido: "fechas",
    estilo: "noche",
    texto_aviso: "Ya hay panetón",
    mensajes_cinta: "Feliz Navidad\nDelivery a todo Iquitos",
    titulo: "Lo de esta Navidad",
    entradilla: "",
    productos: JSON.stringify([{ producto_id: PRODUCTO, solo_temporada: true }]),
    ...cambios,
  };
  for (const [k, v] of Object.entries(base)) fd.set(k, v);
  return fd;
}

describe("esquemaTematica", () => {
  it("acepta una temática completa y lee la cinta línea a línea", () => {
    const r = esquemaTematica.safeParse(leerTematica(formulario()));
    expect(r.success).toBe(true);
    expect(r.data?.mensajes_cinta).toEqual(["Feliz Navidad", "Delivery a todo Iquitos"]);
    expect(r.data?.productos).toEqual([{ producto_id: PRODUCTO, solo_temporada: true }]);
    expect(r.data?.entradilla).toBeNull();
  });

  it("lee el estilo y rechaza uno sin diseño", () => {
    expect(
      esquemaTematica.safeParse(leerTematica(formulario({ estilo: "crema" }))).data?.estilo,
    ).toBe("crema");
    expect(validarTematica(formulario({ estilo: "neon" })).estilo?.[0]).toBe(
      "Elige cómo se viste el sitio.",
    );
  });

  it("admite solo los estilos de su temática", () => {
    const madre = { slug: "dia-de-la-madre", inicio: "05-03", fin: "05-10" };
    expect(validarTematica(formulario({ ...madre, estilo: "noche" })).estilo?.[0]).toBe(
      "Elige uno de los estilos de esta temática.",
    );
    expect(validarTematica(formulario({ ...madre, estilo: "rosa" }))).toEqual({});
    expect(validarTematica(formulario({ estilo: "rosa" })).estilo?.[0]).toBe(
      "Elige uno de los estilos de esta temática.",
    );
    const halloween = { slug: "halloween", inicio: "10-25", fin: "11-01" };
    expect(validarTematica(formulario({ ...halloween, estilo: "calabaza-crema" }))).toEqual({});
    expect(validarTematica(formulario({ ...halloween, estilo: "balcon" })).estilo?.[0]).toBe(
      "Elige uno de los estilos de esta temática.",
    );
    const criolla = { slug: "cancion-criolla", inicio: "10-25", fin: "11-01" };
    expect(validarTematica(formulario({ ...criolla, estilo: "balcon" }))).toEqual({});
  });

  it("ignora las líneas vacías de la cinta", () => {
    const datos = leerTematica(formulario({ mensajes_cinta: "Feliz Navidad\n\n   \nPanetón\n" }));
    expect(datos.mensajes_cinta).toEqual(["Feliz Navidad", "Panetón"]);
  });

  it("rechaza siete mensajes", () => {
    const errores = validarTematica(formulario({ mensajes_cinta: "1\n2\n3\n4\n5\n6\n7" }));
    expect(errores.mensajes_cinta?.[0]).toBe("Como mucho seis mensajes.");
  });

  it("rechaza un mensaje de 61 letras", () => {
    const errores = validarTematica(formulario({ mensajes_cinta: "a".repeat(61) }));
    expect(errores.mensajes_cinta?.[0]).toBe("Cada mensaje, como mucho 60 letras.");
  });

  it("admite una campaña que cruza el año: el fin puede ir antes que el inicio", () => {
    expect(validarTematica(formulario({ inicio: "12-20", fin: "01-02" }))).toEqual({});
  });

  it("junta el día y el mes de los desplegables en «MM-DD»", () => {
    const fd = formulario({ inicio: "", fin: "", fecha_evento: "" });
    fd.set("inicio_dia", "1");
    fd.set("inicio_mes", "12");
    fd.set("fin_dia", "26");
    fd.set("fin_mes", "12");
    const datos = leerTematica(fd);
    expect([datos.inicio, datos.fin, datos.fecha_evento]).toEqual(["12-01", "12-26", null]);
  });

  it("rechaza un día que no existe, y la fiesta a medias", () => {
    expect(validarTematica(formulario({ fin: "02-30" })).fin?.[0]).toBe(
      "Ese día no existe en ese mes.",
    );
    expect(validarTematica(formulario({ inicio: "" })).inicio?.[0]).toBe(
      "Elige el día y el mes en que empieza.",
    );
    const fd = formulario({ fecha_evento: "" });
    fd.set("fecha_evento_dia", "25");
    expect(validarTematica(fd).fecha_evento?.[0]).toBe("Elige el día y el mes de la fiesta.");
  });

  it("rechaza una fecha con año", () => {
    expect(validarTematica(formulario({ inicio: "2026-12-01" })).inicio?.[0]).toBe(
      "Elige el día y el mes en que empieza.",
    );
  });

  it("una lista de productos rota cuenta como vacía", () => {
    expect(leerTematica(formulario({ productos: "{no es json" })).productos).toEqual([]);
  });
});
