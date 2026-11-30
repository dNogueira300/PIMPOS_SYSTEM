import { describe, expect, it } from "vitest";

import {
  avisoSoloTemporada,
  describirEstado,
  vuelveASegunFechas,
  type EstadoTematica,
} from "./estado";

const navidad = (cambios: Partial<EstadoTematica> = {}): EstadoTematica => ({
  activa: false,
  encendido_vigente: "fechas",
  inicio: "2026-12-01",
  fin: "2026-12-26",
  encendido_hasta: null,
  ...cambios,
});

describe("describirEstado", () => {
  it("activa por fechas dice hasta cuándo", () => {
    expect(describirEstado(navidad({ activa: true }))).toBe(
      "Activa ahora, hasta el 26 de diciembre",
    );
  });

  it("encendida o apagada a mano dice hasta cuándo vale lo manual", () => {
    expect(
      describirEstado(
        navidad({ activa: true, encendido_vigente: "encendida", encendido_hasta: "2026-12-26" }),
      ),
    ).toBe("Encendida a mano hasta el 26 de diciembre");
    expect(
      describirEstado(navidad({ encendido_vigente: "apagada", encendido_hasta: "2026-12-26" })),
    ).toBe("Apagada a mano hasta el 26 de diciembre");
  });

  it("la «Apagada» de una alternativa no caduca, y lo dice", () => {
    expect(describirEstado(navidad({ encendido_vigente: "apagada", encendido_hasta: null }))).toBe(
      "Apagada: no se enciende hasta que la cambies",
    );
  });

  it("fuera de su campaña dice cuándo se enciende sola (la de este año o la próxima)", () => {
    expect(describirEstado(navidad())).toBe("Se enciende sola el 1 de diciembre");
    // Sin año, nunca pide «poner las del próximo año» (0051).
    expect(describirEstado(navidad({ inicio: "2027-12-01", fin: "2027-12-26" }))).toBe(
      "Se enciende sola el 1 de diciembre",
    );
  });
});

describe("avisoSoloTemporada", () => {
  it("sin temáticas que lo vendan en exclusiva, no hay aviso", () => {
    expect(avisoSoloTemporada([])).toBeNull();
  });

  it("dice en qué temporada se vende y si hoy se ve", () => {
    expect(avisoSoloTemporada([{ nombre: "Navidad", activa: false }])).toBe(
      "Solo se vende en Navidad · ahora no se ve en el sitio",
    );
    expect(avisoSoloTemporada([{ nombre: "Navidad", activa: true }])).toBe(
      "Solo se vende en Navidad · hoy se ve en el sitio",
    );
  });

  it("con dos temáticas, basta una activa para que se vea", () => {
    expect(
      avisoSoloTemporada([
        { nombre: "Navidad", activa: false },
        { nombre: "Año Nuevo", activa: true },
      ]),
    ).toBe("Solo se vende en Navidad y Año Nuevo · hoy se ve en el sitio");
  });

  it("con el nombre ya en frase, dice bien una fiesta con artículo", () => {
    expect(
      avisoSoloTemporada([
        { nombre: "Navidad", activa: false },
        { nombre: "el Día de la Madre", activa: true },
      ]),
    ).toBe("Solo se vende en Navidad y el Día de la Madre · hoy se ve en el sitio");
  });
});

describe("vuelveASegunFechas", () => {
  it("lo puesto a mano vuelve a «Según fechas» al cambiar las fechas", () => {
    expect(vuelveASegunFechas("navidad", "apagada")).toBe(true);
    expect(vuelveASegunFechas("navidad", "encendida")).toBe(true);
    expect(vuelveASegunFechas("halloween", "encendida")).toBe(true);
  });

  it("salvo la «Apagada» de una temática con alternativa, que sigue apagada (0050)", () => {
    expect(vuelveASegunFechas("halloween", "apagada")).toBe(false);
    expect(vuelveASegunFechas("cancion-criolla", "apagada")).toBe(false);
  });

  it("según fechas no hay nada a mano que perder", () => {
    expect(vuelveASegunFechas("navidad", "fechas")).toBe(false);
    expect(vuelveASegunFechas("cancion-criolla", "fechas")).toBe(false);
  });
});
