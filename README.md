# Cevichavo · Frontend

Aplicación web que consume la API de [cevicheria-plataforma](https://github.com/m4riotaku/cevicheria-plataforma)
(Lenguaje de Programación III, UNSM). Cubre el proceso principal de una cevichería: pedido → cocina → cobro →
boleta → reportes, con acceso por rol y varias empresas.

## Requisitos

- Node.js 20 o superior

## Cómo correrlo

```bash
npm install
npm run dev
```

Abre http://localhost:5173. En desarrollo, Vite redirige `/api` al backend de la VPS
(`https://cevicherias.spring.informaticapp.com`), así que no hay problemas de CORS.

Para apuntar a un backend local, crea un archivo `.env.local`:

```
API_PROXY_TARGET=http://localhost:2250
```

## Producción

```bash
npm run build      # genera dist/
```

El backend **no tiene CORS configurado**. Hay dos opciones:

1. Servir `dist/` en el mismo dominio que la API (por ejemplo, Nginx sirviendo `dist/` y redirigiendo `/api` a Spring Boot en el puerto 2250). Es la opción recomendada.
2. Agregar CORS en Spring Security para el dominio del frontend y compilar con `VITE_API_URL=https://cevicherias.spring.informaticapp.com/api`.

Como es una SPA, el servidor debe devolver `index.html` en cualquier ruta.

## Qué ve cada rol

El menú se arma con los permisos reales del backend (`GET /auth/access`), por negocio y local:

| Rol | Permisos | Pantallas |
|---|---|---|
| Superadministrador | plataforma | Consola de plataforma: alta, edición y suspensión de cevicherías; locales; dueños; facturación electrónica (ambiente y proveedor); directorio de cuentas (activar, desactivar, restablecer contraseña, rol de plataforma); catálogo de permisos. **No opera ni ve ventas ni datos de clientes.** |
| Administrador o dueño | todos | Resumen, operación completa, reportes y gestión |
| Mozo | PEDIDOS, MESAS | Salón, Pedidos, Delivery |
| Cajero | COBRAR, FACTURAR, CAJA | Pedidos, Caja, Comprobantes |
| Cocina | COMANDAS, PREPARACION | Cocina |

En **Gestión → Personal y accesos**:

- "Crear roles Mozo, Cajero y Cocina" deja los roles base listos.
- "Crear cuenta de acceso" crea usuarios con su rol. La contraseña debe tener 15 caracteres como mínimo.

## Flujo para la exposición

1. **Salón:** toca una mesa libre, abre el pedido y agrega platos.
2. **Enviar a cocina.** El backend confirma el pedido y descuenta el inventario.
3. **Cocina:** marca *Empezar* y luego *Listo*.
4. **Pedido:** marca *Entregar* los platos listos.
5. **Caja:** abre el turno y entra a *Cobrar*. Ahí se genera la cuenta, se registra el pago (efectivo con vuelto, Yape, Plin, tarjeta o transferencia), se verifica, se registra el movimiento y se aplica el pago.
6. **Emitir boleta o factura.** Se cierra el pedido y se muestra la boleta imprimible.
7. **Reportes:** ventas, medios de pago, platos más vendidos, arqueos y comparativo de empresas.

## Varias empresas

El superadministrador registra cada cevichería y su dueño (cuenta nueva o un usuario existente; un mismo dueño puede
tener varias, y así ve el comparativo de empresas en Reportes). Después, **el dueño** entra con su cuenta y usa
"Mi negocio → Preparar este local" y "Carta y precios → Cargar carta base". Con eso el local queda listo para vender:

- un empleado responsable;
- almacén, áreas de preparación y mesas;
- cuentas de cobro, caja y series de comprobantes;
- 10 platos con receta y stock inicial (registrado como compra confirmada, que es como el backend crea los saldos).

## Legal

- `/terminos` y `/privacidad`: documentos base, con referencia a la Ley N.° 29733 y su Reglamento (D.S. 016-2024-JUS) y a la Ley N.° 30096. Cada usuario los acepta en su primer ingreso.
- Hay avisos de datos personales donde se piden datos de clientes (delivery y comprobante).

## Notas del backend que afectan al frontend

- Las vistas de pedidos, pagos y comprobantes no traen fecha, así que los reportes son acumulados por local.
- Para confirmar un pedido, cada plato necesita receta activa y stock en lotes. Además, el usuario necesita un empleado vinculado, o el pedido debe tener mozo.
- La emisión es local. El envío a SUNAT depende del proveedor que configure el backend.

## Estructura

```
src/
  lib/          api, sesión y permisos, consultas, tipos, formato, preparación de locales
  layout/       riel de navegación por rol, barra superior, avisos y perfil
  components/   UI base, banda de número de pedido, nuevo pedido, barras de reportes
  pages/        login, selector de local, resumen, salón, pedidos, cocina, caja, cobro,
                comprobantes, boleta, delivery, reportes y gestión/*
```

Diseño: ver `DESIGN.md`. Despliegue y CORS: ver `docs/DESPLIEGUE.md`.
