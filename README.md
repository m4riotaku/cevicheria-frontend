# Cevichavo · Aplicación web

Cevichavo es un sistema de gestión para cevicherías peruanas. Su aplicación web conecta la atención en salón y delivery con la preparación de comandas, el control de caja y la emisión de comprobantes. Cada operación se realiza en el contexto de una cevichería y un local.

Proyecto de Lenguaje de Programación III de la Universidad Nacional de San Martín. [API de Cevichavo](https://github.com/m4riotaku/cevicheria-plataforma)

## Alcance funcional

| Área | Responsabilidad |
| --- | --- |
| Atención | Apertura de pedidos, asignación de mesas, registro de platos e indicaciones, seguimiento de delivery y entrega. |
| Cocina | Recepción de comandas confirmadas y actualización del estado de preparación por ítem. |
| Caja y facturación | Apertura y cierre de turnos, cobros con distintos medios de pago, aplicación de pagos y emisión local de boletas y facturas. |
| Gestión del negocio | Administración de locales, personal, roles, carta, precios, recetas, compras y existencias. |
| Reportes | Consulta de ventas, medios de pago, productos vendidos y arqueos. Los filtros de período dependen de las fechas disponibles en la API. |

## Acceso y permisos

La cuenta identifica a la persona que inicia sesión. La membresía determina a qué negocios pertenece y las asignaciones de rol delimitan sus funciones por local. La aplicación adapta la navegación a los permisos que devuelve la API. El backend autoriza cada operación.

La consola de plataforma permite al superadministrador gestionar negocios, titulares y cuentas. El dueño administra sus cevicherías. En la operación del local, el mozo atiende pedidos y mesas, cocina gestiona la preparación y el cajero registra cobros y comprobantes.

## Arquitectura

Aplicación de página única desarrollada con React, TypeScript y Vite. El código se organiza en `src/pages` para las pantallas, `src/layout` para navegación y perfil, `src/components` para componentes compartidos y `src/lib` para sesión, permisos y acceso a la API.

## Desarrollo y distribución

Se requiere Node.js 20.19 o posterior de la serie 20, o Node.js 22.12 o superior.

| Comando | Función |
| --- | --- |
| `npm ci` | Instala las versiones registradas en el archivo de dependencias. |
| `npm run dev` | Inicia el servidor de desarrollo. |
| `npm run lint` | Revisa el código con Oxlint. |
| `npm run build` | Comprueba TypeScript y genera la distribución en `dist/`. |

`VITE_API_URL` define la ruta de la API para el navegador. En desarrollo, `API_PROXY_TARGET` define el destino del proxy de Vite. Los valores de referencia están en `.env.example`. En producción, el servidor web debe admitir la navegación interna de la aplicación y dirigir las solicitudes de la API al backend correspondiente.

[Guía de despliegue](docs/DESPLIEGUE.md) · [Diseño de la interfaz](DESIGN.md)
