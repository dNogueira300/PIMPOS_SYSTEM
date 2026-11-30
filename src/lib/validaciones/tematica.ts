import * as z from "zod";

import { json, texto, textoOpcional } from "@/lib/panel/formulario";
import { componerDiaMes, esDiaMes } from "@/lib/tematicas/dias";
import { ESTILOS, esEstiloDe } from "@/lib/tematicas/estilos";

/**
 * El formulario de una temática (plan 08, T2). Los límites son los de la base
 * (0047): seis mensajes de cinta de hasta 60 letras, barra de 120, título de
 * 80 y entradilla de 240. Si llegan mal hasta la base, ella los rechaza igual.
 *
 * Las fechas son día y mes, sin año (0051): «12-25» vale para todos los años, y
 * una campaña puede cruzar el año (del 20/12 al 02/01), así que el fin puede
 * ir antes que el inicio.
 */
const diaMes = (error: string) =>
  z.string({ error }).refine(esDiaMes, {
    // «02-30» tiene forma pero no existe; lo que falta o va a medias pide elegir.
    error: (i) =>
      typeof i.input === "string" && /^\d{2}-\d{2}$/.test(i.input)
        ? "Ese día no existe en ese mes."
        : error,
  });

export const ENCENDIDOS = ["fechas", "encendida", "apagada"] as const;

export const esquemaTematica = z
  .object({
    id: z.uuid(),
    slug: z.string(),
    inicio: diaMes("Elige el día y el mes en que empieza."),
    fin: diaMes("Elige el día y el mes en que termina."),
    fecha_evento: diaMes("Elige el día y el mes de la fiesta.").nullable(),
    encendido: z.enum(ENCENDIDOS, { error: "Elige cómo se enciende." }),
    estilo: z.enum(ESTILOS, { error: "Elige cómo se viste el sitio." }),
    texto_aviso: z.string().max(120, { error: "Máximo 120 letras." }).nullable(),
    mensajes_cinta: z
      .array(z.string().max(60, { error: "Cada mensaje, como mucho 60 letras." }))
      .max(6, { error: "Como mucho seis mensajes." }),
    titulo: z.string().max(80, { error: "Máximo 80 letras." }).nullable(),
    entradilla: z.string().max(240, { error: "Máximo 240 letras." }).nullable(),
    productos: z
      .array(z.object({ producto_id: z.uuid(), solo_temporada: z.boolean() }))
      .max(30, { error: "Como mucho 30 productos." }),
  })
  // Cada temática tiene sus estilos (0049); la base rechazaría otro igual, pero
  // así la persona lee una frase y no un error de la base.
  .refine((d) => esEstiloDe(d.slug, d.estilo), {
    path: ["estilo"],
    error: "Elige uno de los estilos de esta temática.",
  });

export type DatosTematica = z.infer<typeof esquemaTematica>;

/** La lista oculta de productos; si llega rota, cuenta como vacía. */
function leerProductos(fd: FormData): unknown[] {
  const valor = json(fd, "productos");
  return Array.isArray(valor) ? valor : [];
}

/**
 * Un día y mes: llega ya como «12-25» o, desde el formulario, en dos
 * desplegables (`inicio_dia` e `inicio_mes`).
 */
function leerDiaMes(fd: FormData, campo: string): string {
  return texto(fd, campo) || componerDiaMes(texto(fd, `${campo}_dia`), texto(fd, `${campo}_mes`));
}

export function leerTematica(fd: FormData) {
  const evento = leerDiaMes(fd, "fecha_evento");
  return {
    id: texto(fd, "id"),
    slug: texto(fd, "slug"),
    inicio: leerDiaMes(fd, "inicio"),
    fin: leerDiaMes(fd, "fin"),
    // Opcional: si no se eligió ni día ni mes, no hay fiesta; si falta uno de
    // los dos, llega a medias y el esquema lo dice.
    fecha_evento:
      evento ||
      (texto(fd, "fecha_evento_dia") || texto(fd, "fecha_evento_mes")
        ? `${texto(fd, "fecha_evento_mes")}-${texto(fd, "fecha_evento_dia")}`
        : null),
    encendido: texto(fd, "encendido"),
    estilo: texto(fd, "estilo"),
    texto_aviso: textoOpcional(fd, "texto_aviso"),
    // Un mensaje por línea; las vacías no cuentan.
    mensajes_cinta: texto(fd, "mensajes_cinta")
      .split("\n")
      .map((m) => m.trim())
      .filter(Boolean),
    titulo: textoOpcional(fd, "titulo"),
    entradilla: textoOpcional(fd, "entradilla"),
    productos: leerProductos(fd),
  };
}

/** Para la validación en el navegador: los errores por campo, o vacío. */
export function validarTematica(fd: FormData) {
  const r = esquemaTematica.safeParse(leerTematica(fd));
  return r.success
    ? {}
    : (z.flattenError(r.error).fieldErrors as Record<string, string[] | undefined>);
}
