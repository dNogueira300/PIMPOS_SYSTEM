"use client";

import { useId } from "react";

import { MESES, partirDiaMes } from "@/lib/tematicas/dias";

import { CLASE_CONTROL } from "./campo";
import { useFormularioPanel } from "./formulario-panel";

const DIAS = Array.from({ length: 31 }, (_, i) => String(i + 1));

/**
 * Un día y un mes, sin año (temáticas, 0051): dos desplegables nativos, «Día»
 * y «Mes», que llegan como `<nombre>_dia` y `<nombre>_mes` y se juntan en
 * «12-25» al leer el formulario (`leerTematica`). Sin calendario: quien usa el
 * panel no tiene que pensar en qué año cae nada. Nativos, así la copia local
 * del formulario los restaura.
 */
export function CampoDiaMes({
  nombre,
  etiqueta,
  valor,
  ayuda,
  opcional,
}: {
  nombre: string;
  etiqueta: string;
  /** «12-25», o vacío. */
  valor: string | null;
  ayuda?: string;
  opcional?: boolean;
}) {
  const id = useId();
  const { errores } = useFormularioPanel();
  const error = errores[nombre]?.[0];
  const idAyuda = ayuda ? `${id}-ayuda` : undefined;
  const idError = error ? `${id}-error` : undefined;
  const descrito = [idAyuda, idError].filter(Boolean).join(" ") || undefined;
  const { dia, mes } = partirDiaMes(valor);

  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5" data-campo={nombre}>
      <legend className="mb-1.5 text-sm font-semibold">
        {etiqueta}
        {opcional ? <span className="text-muted-foreground font-normal"> (opcional)</span> : null}
      </legend>
      <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-2">
        <select
          name={`${nombre}_dia`}
          aria-label="Día"
          aria-invalid={Boolean(error)}
          aria-describedby={descrito}
          defaultValue={dia}
          className={CLASE_CONTROL}
        >
          <option value="">{opcional ? "—" : "Día"}</option>
          {DIAS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <select
          name={`${nombre}_mes`}
          aria-label="Mes"
          aria-invalid={Boolean(error)}
          aria-describedby={descrito}
          defaultValue={mes}
          className={CLASE_CONTROL}
        >
          <option value="">{opcional ? "—" : "Mes"}</option>
          {MESES.map((m, i) => (
            <option key={m} value={String(i + 1)}>
              {m}
            </option>
          ))}
        </select>
      </div>
      {ayuda ? (
        <p id={idAyuda} className="text-muted-foreground text-sm">
          {ayuda}
        </p>
      ) : null}
      {error ? (
        <p id={idError} className="text-destructive text-sm font-semibold">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
