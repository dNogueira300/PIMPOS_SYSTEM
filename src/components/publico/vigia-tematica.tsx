"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/** Más de esto sin pedir la cáscara al servidor, y se vuelve a pedir. */
const VIGENCIA_MS = 60_000;

/**
 * Que una pestaña que ya estaba abierta se entere de la temática de hoy.
 *
 * La temática (los colores, la barra, los adornos) vive en la cáscara del
 * sitio, que es el layout, y al navegar Next no vuelve a pedir el layout: solo
 * la página nueva. Así, en un celular con el sitio abierto desde ayer, se
 * encendía Halloween desde el panel y esa pestaña seguía sin temática —o con
 * Navidad— aunque se pasara de una página a otra; solo cambiaba al recargar.
 * Un navegador recién abierto sí la veía. (Diagnosticado el 29/11/2026.)
 *
 * Cuando la pestaña vuelve a verse (se cambia de pestaña o de aplicación, el
 * navegador la restaura) o se navega a otra página, si hace más de un minuto
 * que no se pide la cáscara, se refresca la ruta (`router.refresh`): el
 * servidor la manda entera, con la temática de hoy, sin perder el scroll. Son
 * páginas en caché, así que cuesta una petición barata como mucho una vez por
 * minuto. No pinta nada.
 */
export function VigiaTematica() {
  const router = useRouter();
  const ruta = usePathname();
  const ultima = useRef(0);
  const primera = useRef(true);

  useEffect(() => {
    ultima.current = Date.now();
  }, []);

  // Al navegar: la página nueva llega fresca, la cáscara no.
  useEffect(() => {
    if (primera.current) {
      primera.current = false;
      return;
    }
    if (Date.now() - ultima.current > VIGENCIA_MS) {
      ultima.current = Date.now();
      router.refresh();
    }
  }, [ruta, router]);

  useEffect(() => {
    function alVolver() {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - ultima.current <= VIGENCIA_MS) return;
      ultima.current = Date.now();
      router.refresh();
    }
    // `pageshow` con `persisted`: el navegador restauró la página de su caché
    // de atrás/adelante, tal como estaba.
    function alRestaurar(e: PageTransitionEvent) {
      if (e.persisted) alVolver();
    }
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("pageshow", alRestaurar);
    window.addEventListener("focus", alVolver);
    return () => {
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("pageshow", alRestaurar);
      window.removeEventListener("focus", alVolver);
    };
  }, [router]);

  return null;
}
