import { describe, expect, it } from "vitest";

import { componerDiaMes, diaMesEnPalabras, esDiaMes, partirDiaMes } from "./dias";

describe("esDiaMes", () => {
  it("acepta días que existen, también el 29 de febrero", () => {
    expect(esDiaMes("12-25")).toBe(true);
    expect(esDiaMes("01-01")).toBe(true);
    expect(esDiaMes("02-29")).toBe(true);
  });

  it("rechaza días que no existen y fechas con año", () => {
    expect(esDiaMes("02-30")).toBe(false);
    expect(esDiaMes("04-31")).toBe(false);
    expect(esDiaMes("13-01")).toBe(false);
    expect(esDiaMes("00-10")).toBe(false);
    expect(esDiaMes("2026-12-25")).toBe(false);
    expect(esDiaMes("")).toBe(false);
  });
});

describe("componerDiaMes y partirDiaMes", () => {
  it("van y vuelven entre los desplegables y «MM-DD»", () => {
    expect(componerDiaMes("5", "1")).toBe("01-05");
    expect(componerDiaMes("25", "12")).toBe("12-25");
    expect(partirDiaMes("01-05")).toEqual({ dia: "5", mes: "1" });
  });

  it("con uno de los dos vacío no compone nada", () => {
    expect(componerDiaMes("", "12")).toBe("");
    expect(componerDiaMes("25", "")).toBe("");
    expect(partirDiaMes(null)).toEqual({ dia: "", mes: "" });
  });
});

describe("diaMesEnPalabras", () => {
  it("dice el día y el nombre del mes, de un día y mes o de una fecha", () => {
    expect(diaMesEnPalabras("12-01")).toBe("1 de diciembre");
    expect(diaMesEnPalabras("2027-05-09")).toBe("9 de mayo");
  });

  it("lo que no entiende lo deja como está", () => {
    expect(diaMesEnPalabras("mañana")).toBe("mañana");
  });
});
