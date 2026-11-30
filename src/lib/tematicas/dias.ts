/**
 * Día y mes de una temática, sin año (0051): «12-25» vale para todos los años.
 * Una campaña puede cruzar el año («12-20» a «01-02»). Sin dependencias: lo
 * usan el panel y sus pruebas.
 */

export const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
] as const;

const DIA_MES = /^(\d{2})-(\d{2})$/;

/** «12-25» que existe en algún año (el 29/02 vale), como `app.dia_mes_valido`. */
export function esDiaMes(valor: string): boolean {
  const m = DIA_MES.exec(valor);
  if (!m) return false;
  const mes = Number(m[1]);
  const dia = Number(m[2]);
  // 2000 es bisiesto: así el 29/02 existe.
  const fecha = new Date(Date.UTC(2000, mes - 1, dia));
  return fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}

/** Del día y el mes elegidos («25», «12») a «12-25»; vacío si falta alguno. */
export function componerDiaMes(dia: string, mes: string): string {
  if (!/^\d{1,2}$/.test(dia) || !/^\d{1,2}$/.test(mes)) return "";
  return `${mes.padStart(2, "0")}-${dia.padStart(2, "0")}`;
}

/** De «12-25» a día y mes sin ceros («25», «12»), para los desplegables. */
export function partirDiaMes(valor: string | null | undefined): { dia: string; mes: string } {
  const m = DIA_MES.exec(valor ?? "");
  return m ? { dia: String(Number(m[2])), mes: String(Number(m[1])) } : { dia: "", mes: "" };
}

/**
 * «25 de diciembre». Acepta «12-25» y también una fecha entera («2026-12-25»):
 * de la fecha solo se dice el día y el mes.
 */
export function diaMesEnPalabras(valor: string): string {
  const corto = /^\d{4}-\d{2}-\d{2}$/.test(valor) ? valor.slice(5) : valor;
  const m = DIA_MES.exec(corto);
  if (!m) return valor;
  const nombre = MESES[Number(m[1]) - 1];
  return nombre ? `${Number(m[2])} de ${nombre}` : valor;
}
