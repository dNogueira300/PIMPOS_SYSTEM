import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Clock, MapPin, MessageCircle, Truck } from "lucide-react";

import { CarruselPortada } from "@/components/publico/carrusel-portada";
import { Horario } from "@/components/publico/horario";
import { MotoDelivery } from "@/components/publico/moto-delivery";
import { PortadaMovil } from "@/components/publico/portada-movil";
import { PizarraPrecios } from "@/components/publico/pizarra-precios";
import { TarjetaProducto } from "@/components/publico/tarjeta-producto";
import { TituloSeccion } from "@/components/publico/titulo-seccion";
import { CintaTematica } from "@/components/publico/tematica/cinta-tematica";
import { SeccionTemporada } from "@/components/publico/tematica/seccion-temporada";
import { DatosEstructurados } from "@/components/seo/datos-estructurados";
import { formatearPrecio, listarDestacados, listarProductos } from "@/lib/datos/catalogo";
import {
  anioActual,
  anosDeOficio,
  direccionCompleta,
  enLetra,
  enlaceWhatsApp,
  obtenerConfiguracion,
} from "@/lib/datos/configuracion";
import {
  listarGaleria,
  listarNovedades,
  listarSlides,
  listarTestimonios,
} from "@/lib/datos/contenido";
import { repartirPorFoto } from "@/lib/datos/destacados";
import { primeraAperturaEscrita } from "@/lib/datos/horario";
import { condicionesDelPedido, mensajeDePedido, unirConY } from "@/lib/datos/pedido";
import {
  cuentaRegresivaDeHoy,
  listarProductosDeTemporada,
  obtenerTematicaActiva,
} from "@/lib/datos/tematica";
import { panaderiaSchema } from "@/lib/seo/datos-estructurados";
import { urlAbsoluta, urlDelSitio } from "@/lib/sitio";
import { urlDeImagen } from "@/lib/supabase/publico";
import { iniciales } from "@/lib/utilidades/iniciales";
import { nombreEnFrase } from "@/lib/tematicas/nombre";

export const metadata: Metadata = {
  title: { absolute: "Panadería Pimpo's en Iquitos | Pan fresco y delivery" },
  alternates: { canonical: urlAbsoluta("/") },
};

/**
 * Portada (doc 03 §4.2).
 *
 * El orden de bloques sale del plan y no es arbitrario: primero lo que el
 * cliente vino a ver (que hay y a cuanto), luego el diferencial (delivery
 * propio), y solo despues el relato de marca. Copiar el orden de una panaderia
 * de gama alta de Lima, que abre con "nuestra esencia", seria hablarle a otro
 * cliente.
 *
 * El mapa NO va aqui aunque el plan lo mencione en el bloque 9. Leaflet pesa
 * mas que el presupuesto entero de JS de la portada (§4.5: menos de 150 KB), y
 * la portada es la pagina que mas se abre desde un celular con 4G irregular.
 * Aqui van la direccion y los horarios; el mapa vive en /ubicacion, cargado en
 * diferido.
 */

/**
 * Los tres datos de la franja de confianza. Es una funcion y no una constante
 * porque sus datos vienen de la base: las zonas de reparto y el anio de
 * apertura estaban escritos aqui a mano, y los dos envejecen igual de mal —el
 * reparto, en cuanto cambie; los anios, el 1 de enero siguiente, sin que nada
 * falle ni avise.
 */
function hechos(zonas: string, anos: number | null) {
  return [
    {
      icono: Clock,
      titulo: "Del día",
      detalle: "Se hornea y se vende el mismo día. Nada de un día para otro.",
    },
    {
      icono: Truck,
      titulo: "A toda Iquitos",
      detalle: zonas ? `Reparto con movilidad propia a ${zonas}.` : "Reparto con movilidad propia.",
    },
    {
      icono: MapPin,
      // El año de apertura ya no va aqui sino en el sello del bloque de
      // nosotros, como en el prototipo (plan 03.1, tarea 5): dicho dos veces en
      // la misma pagina sobraba en una de las dos.
      titulo: "En el barrio",
      // Sin la cuenta de anios, la frase se escribe sin ella: "en el mismo
      // barrio" se lee bien, y "0 anios en el mismo barrio" no.
      detalle: anos
        ? `${anos} años en el mismo barrio, atendiendo a los mismos vecinos.`
        : "Siempre en el mismo barrio, atendiendo a los mismos vecinos.",
    },
  ] as const;
}

export default async function Inicio() {
  const [config, slides, destacados, novedades, testimonios, galeria, tematica] = await Promise.all(
    [
      obtenerConfiguracion(),
      listarSlides(),
      listarDestacados(8),
      listarNovedades(3),
      listarTestimonios(),
      listarGaleria(),
      obtenerTematicaActiva(),
    ],
  );
  // La temática de temporada (plan 08): sus productos y su cuenta regresiva.
  // Sin temática activa no se consulta nada más y la portada queda como antes.
  const [productosDeTemporada, cuenta] = tematica
    ? await Promise.all([
        listarProductosDeTemporada(),
        tematica.fechaEvento
          ? cuentaRegresivaDeHoy(
              tematica.fechaEvento,
              nombreEnFrase(tematica.slug, tematica.nombre),
            )
          : Promise.resolve(null),
      ])
    : [[], null];

  // Cacheada con la misma etiqueta que el resto del catálogo: no es una
  // consulta más, es la misma lectura que ya hace listarDestacados.
  const productos = await listarProductos();
  const whatsapp = enlaceWhatsApp(config, mensajeDePedido());
  const fachada = galeria.find((foto) => foto.categoria === "fachada") ?? galeria[0];
  const direccion = direccionCompleta(config);
  const zonas = unirConY(config.delivery_zonas);
  // Las zonas ya van dichas en la frase del bloque; repetirlas debajo como un
  // dato mas seria leer lo mismo dos veces.
  const condiciones = condicionesDelPedido(config).filter(({ clave }) => clave !== "zonas");
  // La cuenta de años se calcula, no se escribe: ver `anosDeOficio`.
  const anos = anosDeOficio(await anioActual(), config.anio_fundacion);
  const abreALas = primeraAperturaEscrita(config.horario_semanal);
  const { conFoto, sinFoto } = repartirPorFoto(destacados);
  // «Empieza en S/ 0.10» estaba escrito a mano: el día que el pan suba desde el
  // panel, la entradilla mentiría. Sale del catálogo, como el número de precios,
  // y dice «desde» y no «el pan»: el más barato no tiene por qué ser un pan.
  const precios = productos
    .map((producto) => producto.precioDesde)
    .filter((precio): precio is number => precio !== null);
  const precioMinimo = precios.length > 0 ? Math.min(...precios) : null;

  return (
    <>
      {/* Datos estructurados: nombre, dirección, horario de dos turnos,
          teléfono y rango de precios, para que el buscador los muestre junto
          al nombre sin que haya que entrar. Van en la portada y no en el
          layout: es lo que recomienda Google para un negocio local, y en cada
          página repetirían lo mismo. */}
      <DatosEstructurados
        datos={panaderiaSchema({
          config,
          urlSitio: urlDelSitio(),
          urlLogo: urlAbsoluta(urlDeImagen("marca", config.logo_url) ?? "/marca/logo.webp"),
          urlFoto: fachada?.imagen ? urlAbsoluta(fachada.imagen) : undefined,
          precios: productos.map((producto) => producto.precioDesde),
        })}
      />

      {/* 1. Carrusel.

          El h1 va oculto a la vista y no es un truco de SEO: el hero es una
          foto con el titular del slide, y ese titular cambia cada seis
          segundos. Un h1 que cambia solo no le sirve a nadie, y dejar la pagina
          sin h1 deja a quien navega con lector de pantalla sin saber donde
          esta. Los titulares de los slides son h2.

          Si el negocio todavia no cargo slides, la portada empieza por lo que
          vende, con su h1 a la vista, que es mejor que un hueco gris. */}
      {slides.length > 0 ? (
        <>
          <h1 className="sr-only">
            {config.nombre_comercial}: {config.eslogan || "pan fresco todos los días"} en Iquitos
          </h1>

          {/* Dos presentaciones de la misma portada, no una que se encoge: en
              el celular, foto quieta y lo que se vino a saber; desde `sm`, el
              carrusel como estaba (decision de Dan, 12/09).

              El `h1` sigue siendo uno solo y va aqui arriba, fuera de los dos:
              dentro de cualquiera de ellos quedaria en un bloque oculto para la
              otra pantalla, y esa se quedaria sin encabezado. */}
          <PortadaMovil
            slide={slides[0]}
            nombre={config.nombre_comercial}
            eslogan={config.eslogan}
            horario={config.horario_semanal}
            whatsapp={whatsapp}
          />
          <div className="hidden sm:block">
            <CarruselPortada slides={slides} />
          </div>
        </>
      ) : (
        <section className="bg-primary text-primary-foreground">
          <div className="mx-auto max-w-(--container-contenido) px-4 py-20 sm:px-6">
            <h1 className="font-heading max-w-2xl text-4xl leading-tight text-balance sm:text-6xl">
              {config.eslogan || "Pan fresco, tradición de siempre"}
            </h1>
          </div>
        </section>
      )}

      {/* 2. Franja de confianza. Tres datos verificables de la ficha, no
          promesas de marketing.

          Sin animacion de aparicion, a proposito: en el celular esta en el
          primer pliegue, justo bajo el carrusel. Animarla dejaba "Desde 2004"
          casi invisible para quien entra y no toca nada. */}
      <section aria-label="Por qué comprar aquí" className="bg-franja text-franja-foreground">
        <ul className="mx-auto grid max-w-(--container-contenido) gap-6 px-4 py-8 sm:grid-cols-3 sm:gap-8 sm:px-6">
          {hechos(zonas, anos).map(({ icono: Icono, titulo, detalle }) => (
            <li key={titulo} className="flex gap-3">
              <Icono aria-hidden className="mt-1 size-5 shrink-0" />
              <div>
                <p className="font-heading text-lg font-semibold">{titulo}</p>
                <p className="text-franja-foreground/80 text-sm text-pretty">{detalle}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* La temática de temporada, si hay una activa: la cinta de mensajes y
          lo de la temporada, antes de lo de todos los días (plan 08). */}
      {tematica ? (
        <>
          <CintaTematica
            mensajes={tematica.mensajes}
            nombre={tematica.nombre}
            slug={tematica.slug}
          />
          <SeccionTemporada
            tematica={tematica}
            productos={productosDeTemporada}
            cuenta={cuenta}
            config={config}
          />
        </>
      ) : null}

      {/* 3. Lo que vende, con su precio. Híbrido (decisión de Dan, 13/09):
          tarjeta del prototipo para los destacados con foto real y la pizarra
          para el resto, que hoy son casi todos.

          Con una o dos tarjetas van AL LADO de la pizarra y no encima: una
          tarjeta sola en una fila de cuatro dejaba tres cuartos de fila vacíos,
          que se lee como contenido que no cargó. Desde tres, la rejilla del
          prototipo: hasta ocho tarjetas, dos filas de cuatro en escritorio
          (pedido de Dan, 19/11/2026). */}
      <section
        aria-labelledby="titulo-horneamos"
        className="mx-auto max-w-(--container-contenido) px-4 pt-16 sm:px-6"
      >
        <div className="aparece flex flex-wrap items-end justify-between gap-4">
          <TituloSeccion
            id="titulo-horneamos"
            sello="Del horno a tu mesa"
            titulo="Lo que horneamos hoy"
            entradilla={
              precioMinimo !== null
                ? `Todos los precios están a la vista, desde ${formatearPrecio(precioMinimo)}.`
                : "Todos los precios están a la vista."
            }
          />
          <Link href="/productos" className="boton-linea">
            {productos.length > 0 ? `Ver los ${productos.length} precios` : "Ver el catálogo"}
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        </div>

        {conFoto.length === 0 ? (
          <PizarraPrecios productos={sinFoto} className="mt-8" />
        ) : conFoto.length <= 2 && sinFoto.length > 0 ? (
          // Sin pizarra al lado, la columna estrecha apilaría las tarjetas
          // también en escritorio: entonces van en fila (abajo).
          <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,20rem)_1fr] lg:gap-12">
            <ul className="aparece-grupo grid gap-6 sm:grid-cols-2 lg:grid-cols-1">
              {conFoto.map((producto, indice) => (
                <li key={producto.id} style={{ "--i": indice } as CSSProperties}>
                  <TarjetaProducto
                    producto={producto}
                    whatsapp={enlaceWhatsApp(config, mensajeDePedido(producto))}
                  />
                </li>
              ))}
            </ul>
            <PizarraPrecios productos={sinFoto} />
          </div>
        ) : (
          <>
            <ul className="aparece-grupo mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {conFoto.map((producto, indice) => (
                <li key={producto.id} style={{ "--i": indice } as CSSProperties}>
                  <TarjetaProducto
                    producto={producto}
                    whatsapp={enlaceWhatsApp(config, mensajeDePedido(producto))}
                  />
                </li>
              ))}
            </ul>
            {sinFoto.length > 0 ? <PizarraPrecios productos={sinFoto} className="mt-10" /> : null}
          </>
        )}
      </section>

      {/* La hora dinámica se conserva; se retira la ilustración aprobada por Dan. */}
      <section
        aria-labelledby="titulo-madrugada"
        className="mx-auto mt-16 max-w-(--container-contenido) px-4 sm:px-6"
      >
        <div className="max-w-3xl border-y py-8">
          <h2
            id="titulo-madrugada"
            className="font-heading text-primary text-3xl font-semibold text-balance sm:text-4xl"
          >
            {abreALas
              ? `Aquí el día empieza a las ${abreALas}`
              : "Aquí el día empieza de madrugada"}
          </h2>
          <p className="text-muted-foreground mt-5 max-w-prose text-lg text-pretty">
            A esa hora abrimos, con el horno todavía caliente y el pan del día recién salido. Lo que
            horneamos hoy se vende hoy: por eso a media mañana ya huele distinto.
          </p>
        </div>
      </section>

      {/* 4. El delivery, que es el diferencial real del negocio (ficha 2.5) y
          por eso va con su propio bloque, no como nota al pie.

          Con sus condiciones a la vista y en grande: "te lo llevamos a tu casa"
          sin decir cuanto cuesta obligaba a escribir para preguntarlo, y el
          precio del envio es tan argumento de venta como el del pan. */}
      <section
        aria-labelledby="titulo-delivery"
        className="mx-auto mt-20 max-w-(--container-contenido) px-4 sm:px-6"
      >
        <div className="aparece bg-primary text-primary-foreground rounded-md px-6 py-12 sm:px-12">
          <div className="max-w-2xl">
            <h2
              id="titulo-delivery"
              className="texto-caligrafico text-[2.25rem] leading-tight text-balance sm:text-[2.625rem]"
            >
              Te lo llevamos a tu casa
            </h2>
            <p className="text-primary-foreground/85 mt-3 text-lg text-pretty">
              Tenemos movilidad propia{zonas ? ` y repartimos en ${zonas}` : ""}. Nos dices qué
              quieres y a dónde, y te confirmamos el total.
            </p>
          </div>

          {/* En el celular, una fila por dato: el concepto a la izquierda y la
              cifra a la derecha. En dos columnas de 135 px, "30 a 45 minutos"
              se partia en "30 a" y "45 minutos". Desde `sm` caben columnas. */}
          <MotoDelivery />
          {condiciones.length > 0 ? (
            <dl className="mt-8 grid gap-x-6 gap-y-3 sm:grid-cols-2 sm:gap-y-6 lg:grid-cols-4">
              {condiciones.map(({ clave, etiqueta, valor }) => (
                <div
                  key={clave}
                  className="border-primary-foreground/25 flex items-baseline justify-between gap-4 border-t pt-3 sm:block"
                >
                  <dt className="text-primary-foreground/80 shrink-0 text-sm">{etiqueta}</dt>
                  <dd className="text-right text-xl sm:mt-1 sm:text-left sm:text-2xl">{valor}</dd>
                </div>
              ))}
            </dl>
          ) : null}

          {whatsapp ? (
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="boton-whatsapp mt-8"
            >
              <MessageCircle aria-hidden className="size-5" />
              Pedir por WhatsApp
            </a>
          ) : null}
        </div>
      </section>

      {/* 5. La historia, con la foto de la fachada y los valores de la ficha,
          en la composición del bloque «nosotros» del prototipo de Stitch.
          Asimétrico a propósito: es el único bloque de relato y no debe leerse
          como otra rejilla más. */}
      {config.historia ? (
        <section
          aria-labelledby="titulo-historia"
          className="mx-auto mt-24 grid max-w-(--container-contenido) items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16"
        >
          {fachada?.imagen ? (
            <div className="relative">
              <div className="acercarse shadow-elevada relative aspect-[4/3] overflow-hidden rounded-2xl">
                <Image
                  src={fachada.imagen}
                  alt={fachada.alt}
                  fill
                  sizes="(max-width: 1024px) 100vw, 45vw"
                  className="foto-interactiva object-cover"
                />
              </div>

              {/* El sello flotante del prototipo decía «24+ Años horneando en la
                  Amazonía»: una cuenta inventada y además equivocada. Aquí dice
                  el año de apertura, que sale de la base y no caduca (0024,
                  0025). */}
              {config.anio_fundacion > 0 ? (
                <div
                  data-sello-apertura
                  className="tarjeta shadow-elevada absolute right-4 -bottom-7 flex flex-col items-center px-6 py-4 text-center sm:right-8"
                >
                  <p className="font-heading text-primary text-2xl font-bold sm:text-3xl">
                    Desde {config.anio_fundacion}
                  </p>
                  <p className="texto-caligrafico text-acento mt-1 text-[1.625rem] leading-tight">
                    Horneando en Iquitos
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="aparece-lateral">
            {/* El número va en letra porque es un titular, pero no escrito a
                mano: se genera desde el año de apertura. Sin cuenta creíble, el
                titular se queda sin cifra en vez de decir una falsa. */}
            <TituloSeccion
              id="titulo-historia"
              sello="Nuestra historia"
              titulo={anos ? `${enLetra(anos)} años en el barrio` : "Toda una vida en el barrio"}
              entradilla={config.historia.split("\n\n")[0]}
            />

            {/* Los valores de la ficha, en las tarjetas de «nosotros» del
                prototipo. Los del prototipo («fermentación lenta», «insumos
                locales») eran inventados; estos son los del negocio. */}
            {config.valores.length > 0 ? (
              <ul className="aparece-grupo mt-8 grid gap-3 sm:grid-cols-2">
                {config.valores.slice(0, 4).map((valor, indice) => (
                  <li
                    key={valor.nombre}
                    className="tarjeta bg-muted p-4"
                    style={{ "--i": indice } as CSSProperties}
                  >
                    <p className="font-heading text-primary text-lg font-semibold">
                      {valor.nombre}
                    </p>
                    <p className="text-muted-foreground mt-1 text-sm text-pretty">
                      {valor.descripcion}
                    </p>
                  </li>
                ))}
              </ul>
            ) : null}

            <Link href="/nosotros" className="boton-linea mt-8">
              Conocer la panadería
              <ArrowRight aria-hidden className="size-4" />
            </Link>
          </div>
        </section>
      ) : null}

      {/* 6. Novedades vigentes, en tarjetas. Se omite el bloque entero si no hay
          ninguna: un "no hay novedades" no le sirve a nadie. */}
      {novedades.length > 0 ? (
        <section
          aria-labelledby="titulo-novedades"
          className="mx-auto mt-20 max-w-(--container-contenido) px-4 sm:px-6"
        >
          <div className="aparece flex flex-wrap items-end justify-between gap-4">
            <TituloSeccion id="titulo-novedades" titulo="Novedades" />
            <Link href="/novedades" className="boton-linea">
              Ver todas
              <ArrowRight aria-hidden className="size-4" />
            </Link>
          </div>
          <ul className="aparece-grupo mt-8 grid gap-6 md:grid-cols-3">
            {novedades.map((novedad, indice) => (
              <li key={novedad.id} style={{ "--i": indice } as CSSProperties}>
                <Link
                  href={`/novedades/${novedad.slug}`}
                  className="tarjeta tarjeta--elevable bg-secondary group focus-visible:outline-ring flex h-full flex-col overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  {novedad.imagen ? (
                    <div className="bg-secondary relative aspect-[4/3] w-full overflow-hidden">
                      <Image
                        src={novedad.imagen}
                        alt=""
                        fill
                        sizes="(max-width: 767px) 100vw, (max-width: 1200px) 33vw, 380px"
                        className="foto-interactiva object-contain"
                      />
                    </div>
                  ) : null}
                  <div className="border-primary flex flex-1 flex-col gap-3 border-t-2 p-6">
                    <h3 className="font-heading text-primary text-xl leading-tight font-semibold text-balance decoration-1 underline-offset-4 group-hover:underline">
                      {novedad.titulo}
                    </h3>
                    {novedad.resumen ? (
                      <p className="text-muted-foreground text-sm text-pretty">{novedad.resumen}</p>
                    ) : null}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* 7. Testimonios, en las tarjetas del prototipo. Sin estrellas: la tabla
          no guarda puntuación, y cinco estrellas puestas a mano serían una
          valoración inventada. El bloque no sale si no hay testimonios reales
          (0021): los de ejemplo no se publican. */}
      {testimonios.length > 0 ? (
        <section
          aria-labelledby="titulo-testimonios"
          className="mx-auto mt-20 max-w-(--container-contenido) px-4 sm:px-6"
        >
          <TituloSeccion id="titulo-testimonios" titulo="Lo que dicen los vecinos" />
          <ul className="aparece-grupo mt-8 grid gap-6 md:grid-cols-3">
            {testimonios.slice(0, 3).map((testimonio, indice) => (
              <li key={testimonio.id} style={{ "--i": indice } as CSSProperties}>
                <figure className="tarjeta bg-muted flex h-full flex-col gap-5 p-6">
                  <blockquote className="text-foreground text-pretty italic">
                    “{testimonio.texto}”
                  </blockquote>
                  <figcaption className="border-border mt-auto flex items-center gap-3 border-t pt-4">
                    {/* Las iniciales, no una foto: la tabla no guarda
                        retratos, y un avatar de stock sería otra persona. */}
                    <span
                      aria-hidden
                      className="bg-franja text-franja-foreground grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold"
                    >
                      {iniciales(testimonio.nombre)}
                    </span>
                    <span className="text-sm">
                      <span className="block font-semibold">{testimonio.nombre}</span>
                      {testimonio.procedencia ? (
                        <span className="text-muted-foreground block">
                          {testimonio.procedencia}
                        </span>
                      ) : null}
                    </span>
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* 8. Dónde y cuándo. Ninguna tarea del plan 03.1 lo nombraba y se quedó
          con el estilo de F3 hasta el cierre: se vio al comparar la portada
          entera con el prototipo, no leyendo el plan. */}
      <section className="mx-auto mt-20 max-w-(--container-contenido) px-4 pb-4 sm:px-6">
        <div className="aparece tarjeta grid gap-6 p-6 sm:p-10 lg:grid-cols-2 lg:gap-10">
          <div>
            <h2 className="font-heading text-primary text-3xl font-semibold">Dónde estamos</h2>
            {direccion ? <p className="mt-3 text-lg text-pretty">{direccion}</p> : null}
            {config.referencia ? (
              <p className="text-muted-foreground mt-1">{config.referencia}</p>
            ) : null}
            <Link
              href="/ubicacion"
              className="text-acento focus-visible:outline-ring min-h-tactil mt-6 inline-flex items-center gap-1.5 font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              Ver el mapa
              <ArrowRight aria-hidden className="size-4" />
            </Link>
          </div>

          <div className="tarjeta bg-muted p-5 sm:p-6">
            <h2 className="font-heading text-primary text-3xl font-semibold">Horario</h2>
            <div className="mt-3">
              <Horario config={config} />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
