# Despliegue del frontend (repo aparte del backend)

El frontend y el backend son dos proyectos independientes que se comunican solo por HTTP (JSON + JWT).
**El frontend no tiene base de datos ni tablas propias**: todo lo guarda y valida la API de Spring Boot
(`/api`). No hace falta crear tablas nuevas para que funcione.

Lo único que el backend debe permitir es que el navegador llame a la API desde el dominio del frontend.

## Opción A (recomendada): mismo dominio con Nginx

El navegador ve un solo origen, así que no hace falta CORS.

```nginx
server {
    server_name cevicherias.spring.informaticapp.com;

    # Frontend (contenido de dist/ después de `npm run build`)
    root /var/www/cevichavo;
    index index.html;
    location / {
        try_files $uri /index.html;   # SPA: cualquier ruta devuelve index.html
    }

    # API de Spring Boot
    location /api/ {
        proxy_pass http://127.0.0.1:2250;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Compilar con la URL relativa (valor por defecto):

```bash
npm ci && npm run build   # VITE_API_URL=/api
```

> Si la VPS usa cPanel en vez de Nginx, se logra lo mismo subiendo `dist/` a `public_html` con un `.htaccess` que
> reescriba a `index.html`, y dejando la API donde está.

## Opción B: dominios distintos + CORS en el backend

Si el frontend se publica en otro dominio (por ejemplo, Vercel o Netlify), el backend debe habilitar CORS.
Este es el cambio en `SecurityConfiguration.java` del repo `cevicheria-plataforma`:

```java
// imports
import org.springframework.security.config.Customizer;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import java.util.List;

// en securityFilterChain(...), antes de .csrf(...)
        .cors(Customizer.withDefaults())

// y en .authorizeHttpRequests(...), antes de anyRequest()
        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()

// nuevo bean en la misma clase
@Bean
public CorsConfigurationSource corsConfigurationSource() {
    CorsConfiguration c = new CorsConfiguration();
    c.setAllowedOrigins(List.of(
            "http://localhost:5173",                 // desarrollo
            "https://cevichavo.tu-dominio.com"));    // dominio real del frontend
    c.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
    c.setAllowedHeaders(List.of("Authorization", "Content-Type"));
    c.setMaxAge(3600L);
    UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
    source.registerCorsConfiguration("/**", c);
    return source;
}
```

Y compilar el frontend apuntando a la API:

```bash
VITE_API_URL=https://cevicherias.spring.informaticapp.com/api npm run build
```

## Datos que el backend debe tener (no son tablas nuevas, son registros)

| Qué | Dónde se crea | Por qué |
|---|---|---|
| Permisos `PEDIDOS, MESAS, COMANDAS, PREPARACION, COBRAR, FACTURAR, CAJA, AUTORIZAR, CONFIGURAR` | Personal y accesos → "Crear roles…" (como SUPERADMIN) o SQL | Los roles y el menú por rol dependen de esos códigos |
| Un usuario SUPERADMIN | Ya existe en la VPS | Crear empresas y vincular dueños |
| Por cada cevichería: local, empleado vinculado al dueño, áreas, mesas, cuentas, caja, series | Empresas y locales → Nueva cevichería → "Preparar el local" | Sin esto no se puede confirmar ni cobrar |
| Carta con receta y stock | Carta y precios → "Cargar carta base" | El backend descuenta inventario al enviar a cocina |

## Desarrollo local

```bash
npm install
npm run dev            # http://localhost:5173, /api → VPS (sin CORS gracias al proxy de Vite)
```

Para usar un backend local, crear `.env.local` con `API_PROXY_TARGET=http://localhost:2250`.

## Cambios recomendados en el backend (separación de funciones y datos personales)

El frontend ya separa los roles: el SUPERADMIN solo ve la **Consola de plataforma** (registrar cevicherías y dueños,
suspender negocios, catálogo de permisos) y no puede tomar pedidos, cobrar, cambiar precios ni ver ventas.
Pero la API todavía lo permite, así que la protección real tiene que estar en el backend:

1. **`UsersAccessService.isBusinessOwner`** devuelve `true` para cualquier SUPERADMIN, y por eso pasa todos los
   controles de pedidos, caja y precios. Lo recomendable es que el SUPERADMIN solo pase en las operaciones de
   plataforma (crear negocios, vincular dueños, catálogo de permisos) y no en las operaciones de un negocio.
2. **Consentimiento.** Aplique `sql/20261204_operacion.sql` del backend antes de actualizar la aplicación. La aceptación queda asociada al usuario y a la versión de los términos.
3. **Auditoría:** el requerimiento "Registro y consulta de operaciones" necesita un `GET /audit` (usuario, acción,
   registro, fecha y valores antes y después).
4. **Fechas en las vistas** (`createdAt` en pedidos, pagos, cuentas y comprobantes) para los reportes por período y
   para la fecha de emisión en la boleta.
5. **`GET /businesses`** debería devolver solo los negocios del usuario (salvo SUPERADMIN).

## Cabeceras de seguridad y compresión (Apache)

`deploy/seguridad.htaccess` se agrega **al final** del `.htaccess` que ya existe en `public_html`, sin reemplazarlo: contiene las cabeceras
de seguridad, la compresión y el bloqueo de archivos ocultos. Si se carga un recurso desde otro dominio (por ejemplo, un
mapa o una fuente), hay que permitirlo en `Content-Security-Policy`.
