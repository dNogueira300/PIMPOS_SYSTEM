"use client";

import { BarraGuardar } from "@/components/panel/barra-guardar";
import { Campo } from "@/components/panel/campo";
import { CampoDiaMes } from "@/components/panel/campo-dia-mes";
import {
  EditorProductosTemporada,
  type ProductoDeTemporada,
} from "@/components/panel/editor-productos-temporada";
import { FormularioPanel } from "@/components/panel/formulario-panel";
import { PestanasFormulario } from "@/components/panel/pestanas-formulario";
import { guardarTematica } from "@/lib/acciones/tematicas";
import { claveDeBorrador } from "@/lib/panel/borrador";
import { alternativaDe } from "@/lib/tematicas/disenos";
import { vuelveASegunFechas } from "@/lib/tematicas/estado";
import { opcionesDeEstilo, type Estilo } from "@/lib/tematicas/estilos";
import { nombreConDe } from "@/lib/tematicas/nombre";
import { validarTematica } from "@/lib/validaciones/tematica";

export type TematicaEditable = {
  id: string;
  slug: string;
  nombre: string;
  /** Día y mes, «12-01»: valen para todos los años (0051). */
  inicio: string;
  fin: string;
  fecha_evento: string | null;
  encendido_vigente: "fechas" | "encendida" | "apagada";
  estilo: Estilo;
  texto_aviso: string | null;
  mensajes_cinta: string[];
  titulo: string | null;
  entradilla: string | null;
};

const VOLVER = "/admin/contenido/tematicas";

const OPCIONES_ENCENDIDO = [
  {
    valor: "fechas",
    nombre: "Según fechas",
    ayuda:
      "Se enciende sola cada año el día que empieza y se apaga sola el día después de que termina.",
  },
  {
    valor: "encendida",
    nombre: "Encendida ya",
    ayuda: "Se enciende ahora y se apaga sola el día que termina.",
  },
  {
    valor: "apagada",
    nombre: "Apagada",
    ayuda:
      "No se enciende este año, aunque esté dentro de sus fechas. El año que viene vuelve sola.",
  },
] as const;

export function FormularioTematica({
  tematica,
  productos,
  catalogo,
  avisoAlternativa = null,
}: {
  tematica: TematicaEditable;
  productos: ProductoDeTemporada[];
  catalogo: readonly { id: string; nombre: string }[];
  /** Si tiene otra fiesta para la misma fecha (plan 08.2), qué decir de ella. */
  avisoAlternativa?: string | null;
}) {
  // La «Apagada» de una temática con alternativa no vuelve a «Según fechas» al
  // cambiar las fechas (0050): ahí la frase de siempre mentiría. Lo dice el
  // catálogo, no el nombre leído de la otra: si esa lectura falla, no miente.
  const manual = vuelveASegunFechas(tematica.slug, tematica.encendido_vigente);
  // La «Apagada» de una alternativa no caduca (0051): es la fiesta que no se celebra.
  const opciones = OPCIONES_ENCENDIDO.map((o) =>
    o.valor === "apagada" && alternativaDe(tematica.slug)
      ? { ...o, ayuda: "No se enciende ningún año, hasta que la cambies." }
      : o,
  );
  return (
    <FormularioPanel
      clave={claveDeBorrador("tematica", tematica.id)}
      accion={guardarTematica}
      validar={validarTematica}
      destino={() => VOLVER}
    >
      <input type="hidden" name="id" value={tematica.id} />
      <input type="hidden" name="slug" value={tematica.slug} />
      <PestanasFormulario
        pestanas={[
          {
            valor: "cuando",
            titulo: "Cuándo",
            campos: ["inicio", "fin", "fecha_evento", "encendido"],
            contenido: (
              <>
                <p className="text-muted-foreground text-sm">
                  Solo el día y el mes: valen para todos los años, no hay que volver a ponerlos.
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <CampoDiaMes nombre="inicio" etiqueta="Empieza el" valor={tematica.inicio} />
                  <CampoDiaMes nombre="fin" etiqueta="Termina el" valor={tematica.fin} />
                </div>
                <CampoDiaMes
                  nombre="fecha_evento"
                  etiqueta={`Fecha ${nombreConDe(tematica.slug, tematica.nombre)}`}
                  valor={tematica.fecha_evento}
                  opcional
                  ayuda="Para la cuenta regresiva de la portada: «Faltan 12 días»."
                />
                <fieldset className="flex flex-col gap-2" data-campo="encendido">
                  <legend className="mb-1 text-sm font-semibold">Cómo se enciende</legend>
                  {opciones.map((o) => (
                    <label
                      key={o.valor}
                      className="bg-card flex min-h-11 items-center gap-3 rounded-md border p-3"
                    >
                      <input
                        type="radio"
                        name="encendido"
                        value={o.valor}
                        defaultChecked={tematica.encendido_vigente === o.valor}
                        className="accent-primary size-11 shrink-0"
                      />
                      <span>
                        <span className="font-semibold">{o.nombre}</span>
                        <span className="text-muted-foreground block text-sm">{o.ayuda}</span>
                      </span>
                    </label>
                  ))}
                  {manual ? (
                    <p className="text-muted-foreground text-sm">
                      Si cambias las fechas, la temática vuelve a «Según fechas».
                    </p>
                  ) : null}
                  {avisoAlternativa ? (
                    <p className="text-muted-foreground text-sm">{avisoAlternativa}</p>
                  ) : null}
                </fieldset>
              </>
            ),
          },
          {
            valor: "estilo",
            titulo: "Estilo",
            campos: ["estilo"],
            contenido: (
              <fieldset className="flex flex-col gap-2" data-campo="estilo">
                <legend className="mb-1 text-sm font-semibold">Cómo se viste el sitio</legend>
                {opcionesDeEstilo(tematica.slug).map((o) => (
                  <label
                    key={o.valor}
                    className="bg-card flex min-h-11 items-center gap-3 rounded-md border p-3"
                  >
                    <input
                      type="radio"
                      name="estilo"
                      value={o.valor}
                      defaultChecked={tematica.estilo === o.valor}
                      className="accent-primary size-11 shrink-0"
                    />
                    <span>
                      <span className="font-semibold">{o.nombre}</span>
                      <span className="text-muted-foreground block text-sm">{o.ayuda}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            ),
          },
          {
            valor: "textos",
            titulo: "Textos",
            campos: ["texto_aviso", "mensajes_cinta", "titulo", "entradilla"],
            contenido: (
              <>
                <Campo
                  nombre="texto_aviso"
                  etiqueta="Texto de la barra de arriba"
                  opcional
                  ayuda="Reemplaza al horario mientras la temática está encendida. Hasta 120 letras."
                >
                  {(p) => <input {...p} defaultValue={tematica.texto_aviso ?? ""} />}
                </Campo>
                <Campo
                  nombre="mensajes_cinta"
                  etiqueta="Mensajes de la cinta"
                  opcional
                  ayuda="Un mensaje por línea. Hasta 6 mensajes de 60 letras."
                >
                  {(p) => (
                    <textarea {...p} rows={5} defaultValue={tematica.mensajes_cinta.join("\n")} />
                  )}
                </Campo>
                <Campo
                  nombre="titulo"
                  etiqueta="Título de la sección de temporada"
                  opcional
                  ayuda="Hasta 80 letras."
                >
                  {(p) => <input {...p} defaultValue={tematica.titulo ?? ""} />}
                </Campo>
                <Campo
                  nombre="entradilla"
                  etiqueta="Entradilla de la sección"
                  opcional
                  ayuda="Una frase debajo del título. Hasta 240 letras."
                >
                  {(p) => <textarea {...p} rows={3} defaultValue={tematica.entradilla ?? ""} />}
                </Campo>
              </>
            ),
          },
          {
            valor: "productos",
            titulo: "Productos",
            campos: ["productos"],
            contenido: <EditorProductosTemporada iniciales={productos} catalogo={catalogo} />,
          },
        ]}
      />
      <BarraGuardar volver={VOLVER} />
    </FormularioPanel>
  );
}
