# Design

<!-- Documentado desde el código construido (src/index.css, components/ui.tsx). -->

## World: chicha en azul

El cartel chicha peruano traducido al azul de la marca. Su fondo negro se vuelve una carcasa cobalto profundo, y
sus tintas fluorescentes se mantienen como colores de estado. El layout, la navegación y los controles son los
estándar de un POS web.

## Color

| Token | Valor | Uso |
|---|---|---|
| abyss | #061a45 | Riel de navegación, franjas de cifras, cabecera de comanda |
| cobalt | #1a47c8 | Acción primaria, selección, barras de reportes |
| ground | #f1f4fa | Fondo (sal marina) |
| surface | #ffffff | Superficies de trabajo |
| ink / ink-2 / ink-3 | #0b1838 / #3d4c70 / #66759a | Texto (gris teñido de azul) |
| limon | #c9f23e | Listo, ok, acción "señal" y cifra destacada |
| aji | #ff8a1f | En espera, por cobrar |
| cian | #35c8ff | En cola, en proceso |
| chicha | #ff3d8b | Demorado, crítico, anulado |

Los estados siempre van con un texto (insignia con etiqueta), nunca solo con color. El violeta está prohibido.

## Tipografía

- **Big Shoulders Display** (700–900, condensada): títulos de página, cifras y números de pedido.
- **Figtree Variable**: todo el texto de interfaz. Las cifras usan `tabular-nums` (clase `.num`).

## Firma

La **banda chicha** (`OrderTag`, `.chicha-band`): el número de pedido en condensada gruesa sobre una franja
fluorescente cuyo color indica el estado. En Cocina se muestra a 60 px, para leerla desde el pase.

## Forma y profundidad

Radios de 6, 10 y 14 px. Las tarjetas usan borde de 1 px (`line`) y no llevan sombra. Las capas flotantes
(menús, diálogos y hojas) usan `shadow-pop`.

## Movimiento (estándar Emil Kowalski)

- Curvas `--ease-out` cubic-bezier(.23,1,.32,1) y `--ease-drawer` (.32,.72,0,1).
- Presión `scale(.97)` en 140 ms. Menús en 160 ms desde su origen (arriba a la derecha). Diálogos en 200 ms desde `scale(.96)`. Hojas laterales en 320 ms.
- Solo se animan `transform` y `opacity`. Se respeta `prefers-reduced-motion` (con MotionConfig y CSS).
- La acción de pago no tiene animación decorativa. El único momento de entrada es la pila de comandas en el login.
