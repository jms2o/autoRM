# Desplegar autoRM / Trazo Studio en Hostinger

**Destino vigente desde v0.11: https://stately-beige-shark-17.hostingersite.com/. Mantener este dominio temporal; no conectar betaulountasociados.com ni cambiar DNS. Las menciones posteriores al dominio propio pertenecen a la preparación histórica.**

Esta copia parte de Trazo Studio v0.6 y está preparada para una aplicación Node.js con Express, frontend React/Vite y MySQL. El repositorio no incluye contraseñas ni planos del navegador. La publicación en ChatGPT Sites es independiente.

## 1. Crear la aplicación

En hPanel entra en Sitios web → Crear/Añadir sitio → Web App / Aplicación Node.js. Elige importar desde tu cuenta GitHub y selecciona `jms2o/autoRM`, rama `main`. Usa el dominio `betaulountasociados.com` o el dominio temporal que te asigne Hostinger. Si ese dominio ya tiene otra web que necesitas conservar, usa un subdominio para esta aplicación.

Configura:

| Campo | Valor |
| --- | --- |
| Preajuste | Exprés |
| Runtime / Node | Node.js 24 |
| Rama | main |
| Directorio raíz | ./ |
| Gestor | npm |
| Archivo de entrada | server/index.js |

En el preajuste Exprés de Hostinger, el panel puede mostrar sólo estos campos. Que el resumen diga `Build command: none` y `Output directory: none` es esperado para esta variante: `npm install` ejecuta el script `postinstall`, que compila React/Vite y el servidor. El archivo `server/index.js` carga el servidor compilado desde `dist/server/index.js`.

Si tu panel sí ofrece comando de compilación y salida, también puedes usar `npm run build`, `dist` y entrada relativa `server/index.js`; en ese caso la compilación ocurrirá dos veces, por lo que para esta variante se recomienda mantener el preajuste Exprés sin comando. Hostinger asigna PORT; no hace falta fijarlo. Las herramientas de compilación están en `dependencies` para que se instalen incluso si `NODE_ENV=production`.

## 2. Crear MySQL e importar las tablas

En la gestión del sitio, abre Bases de datos → MySQL. Crea una base y su usuario, asigna el usuario a la base y guarda los nombres completos (incluido el prefijo de Hostinger) y contraseña.

Abre phpMyAdmin de esa base → Importar → selecciona `server/schema.sql` del repositorio. Crea cuatro tablas: `users`, `sessions`, `projects`, `project_versions`. No requiere agregar datos manualmente ni crear una contraseña SQL para la cuenta de la app.

Alternativa por terminal, con las variables DB configuradas y el proyecto ya compilado: `npm run db:migrate`. Desde el directorio de salida: `node server/migrate.js`. El script crea tablas faltantes; no elimina existentes. No se ejecuta automáticamente al desplegar.

## 3. Variables de entorno

Agrégalas en la configuración de la aplicación ANTES de compilar:

```dotenv
NODE_ENV=production
VITE_API_ENABLED=true
APP_ORIGIN=https://betaulountasociados.com
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=TU_NOMBRE_COMPLETO_DE_BASE
DB_USER=TU_USUARIO_COMPLETO
DB_PASSWORD=TU_CONTRASENA_MYSQL
ALLOW_REGISTRATION=true
```

Usa el host MySQL que muestre hPanel si difiere de `127.0.0.1`. APP_ORIGIN debe coincidir exactamente con el origen HTTPS donde abres la aplicación, sin barra final, rutas ni variantes www. Si empiezas con dominio temporal, coloca ese origen y cámbialo al conectar el definitivo. No hace falta configurar DATABASE_URL cuando usas DB_HOST/DB_NAME/etc.

Sólo `VITE_API_ENABLED` es una variable pública del frontend. DB_PASSWORD nunca debe llevar el prefijo VITE_ ni subirse a GitHub. Los cambios de VITE_API_ENABLED requieren recompilar/redeploy. Los cambios de variables del servidor requieren reinicio según el panel.

## 4. Publicar y comprobar

Pulsa Deploy/Publicar. Confirma que termina correctamente y revisa los logs si falla. Abre `https://TU-DOMINIO/api/health`: debe responder con `database: "ready"`. `unavailable` indica que debes revisar credenciales, host, permisos o importación de tablas.

En el botón de cuenta de la app, crea tu usuario con nombre, correo y contraseña de al menos 10 caracteres. Guarda un proyecto en el servidor, cierra sesión, vuelve a entrar y ábrelo desde Mis proyectos. El autoguardado local es distinto del guardado explícito en MySQL: comprueba el estado al usar Guardar/Ctrl+S.

Si la app será privada, después de crear las cuentas necesarias cambia `ALLOW_REGISTRATION=false` y reinicia. Esto cierra nuevos registros; no elimina cuentas ni impide el inicio de sesión existente. Si permites registro público, mantenlo en true.

## 5. Llevar tus planos actuales

Los planos creados en ChatGPT Sites están en el almacenamiento de ese navegador. Exporta cada proyecto como `.trazo.json`, impórtalo en el nuevo dominio, inicia sesión y guárdalo en el servidor. No se transfieren automáticamente por subir el código a GitHub. Conserva los JSON como respaldo.

## Estado y límites

Compilación del frontend y backend y pruebas de geometría incluidas en el repositorio. La conexión a TU MySQL y el flujo completo de cuentas/guardado deben verificarse al desplegar; no se han ejecutado contra una base real de Hostinger. La API incluye aislamiento por propietario y control de revisiones; no incluye recuperación de contraseña, colaboración en tiempo real ni panel de administradores. El límite actual de peticiones de autenticación se aplica según la IP que vea Express; la configuración del proxy de Hostinger debe revisarse antes de abrir registros a muchos usuarios.

Los controles de envejecimiento son ilustrativos. No hay equivalencia completa con AutoCAD ni cálculo estructural validado.

Documentación oficial de Hostinger: https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/
