# TodoMart API (ASP.NET Core 8 + PostgreSQL)

## Puesta en marcha
1. Cargar la base `todomart` con `bd/todomart_script_completo.txt` (tablas, triggers, funciones y datos).
2. Copiar `appsettings.Example.json` a `appsettings.json` y completar la IP de la base, la contraseña y una
   clave JWT de al menos 32 caracteres. `appsettings.json` está en `.gitignore`: nunca se sube a GitHub.
3. `dotnet run` → API en `http://0.0.0.0:5000` · Swagger en `/swagger` · prueba de vida en `/api/health`.

## Estructura
| Carpeta | Contenido |
|---|---|
| `Controllers/` | Endpoints REST (reciben y devuelven DTOs) |
| `DTOs/` | Datos de entrada (con validaciones) y de salida (sin contraseñas ni entidades) |
| `Services/` | Lógica de negocio, JWT y bcrypt |
| `Models/` | Entidades mapeadas a las tablas |
| `Data/` | `TodoMartContext` (EF Core + Npgsql) |
| `Migrations/` | Migración inicial (línea base: el esquema lo crea el script SQL) |
| `Middleware/` | Manejo de errores: los RAISE EXCEPTION de los triggers se responden como 400 |
| `Helpers/` | RUT, roles y excepciones de negocio |

## Seguridad
- Contraseñas con **bcrypt** (costo 11): `PasswordHasher.Hash` al registrar o crear usuarios y `PasswordHasher.Verificar` al iniciar sesión. La base solo acepta hashes bcrypt (CHECK en `USUARIO.Contrasena`).
- **JWT** con el rol del usuario (`Cliente`, `Emprendedor`, `Admin`); los endpoints se protegen con `[Authorize(Roles = ...)]`.
- **CORS** solo para los orígenes de `Cors:AllowedOrigins`.

## Endpoints
| Perfil | Recurso | Endpoints |
|---|---|---|
| Público | Auth | `POST /api/auth/login`, `POST /api/auth/registro` (con `empresa` opcional para emprendedores), `GET /api/auth/perfil` (con token) |
| Cliente | Direcciones | `GET/POST /api/direcciones`, `GET/PUT/DELETE /api/direcciones/{id}` |
| Emprendedor | Publicaciones | `POST /api/publicaciones`, `GET /api/publicaciones/mias`, `PUT/DELETE /api/publicaciones/{id}` (catálogo y detalle públicos) |
| Admin | Categorías | `POST /api/categorias`, `PUT/DELETE /api/categorias/{id}` (consulta pública) |
| Admin | Usuarios | `GET/POST /api/usuarios`, `GET/PUT/DELETE /api/usuarios/{rut}` |
| Público | Otros | `GET /api/comunas`, `GET /api/health` |

Errores: `{ "status": 400, "mensaje": "...", "errores": { "campo": ["..."] } }` (400 validación o regla de negocio, 401 sin token, 403 rol sin permiso, 404 no existe, 409 conflicto).

## Pruebas y despliegue
- Colección de Postman: `docs/postman/TodoMart.postman_collection.json` (+ entornos Raspberry Pi y Local). Ejecutarla completa con *Run collection*.
- Despliegue en la Raspberry Pi como servicio `systemd`: ver `deploy/DESPLIEGUE.md`.
