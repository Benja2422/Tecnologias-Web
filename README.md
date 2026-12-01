Proyecto compra y venta 

Grupo 5 - Sección 2


Integrantes:
-Mateo Villaroel
-Joaquín Barría
-Sebastián Cadagán
-Benjamín Hernandez 
-Francisco Rivera
-Sebastian Jaramillo
-Sebastian Gunckel


Diseño Figma: https://www.figma.com/design/ziN5Ayu5sAjSO77jiK2oxL/Dise%C3%B1o-todoMart?node-id=0-1&t=tQ3srnxNim0km09R-1


## Estructura del repositorio
- `frontend/`: aplicación web (React + Vite + MUI). Configurar `frontend/.env` a partir de `.env.example` con la URL de la API.
- `backend/`: API REST (ASP.NET Core 8 + PostgreSQL). Ver `backend/README.md` y `backend/deploy/DESPLIEGUE.md`.
- `docs/postman/`: colección y entornos de Postman con las pruebas de login y de los 4 CRUD.

## Ejecución rápida
```bash
# API (en la Raspberry Pi o en el PC)
cd backend && cp appsettings.Example.json appsettings.json   # completar los datos
dotnet run                                                    # http://0.0.0.0:5000/swagger

# Frontend (en el PC)
cd frontend && cp .env.example .env                           # VITE_API_URL=http://IP-de-la-Pi:5000
npm install && npm run dev                                    # http://localhost:5173
```

Cuentas de prueba (contraseña `TodoMart2026`): administrador `15.975.348-4`, emprendedor `19.464.764-6`, cliente `16.875.913-4`.

