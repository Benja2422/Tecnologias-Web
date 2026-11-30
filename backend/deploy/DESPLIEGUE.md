# Despliegue de la API en la Raspberry Pi

Requisitos: .NET 8 instalado en `~/.dotnet` (según la guía del curso) y PostgreSQL con la base `todomart` cargada.

## 1. Base de datos accesible desde la red
- `/etc/postgresql/*/main/postgresql.conf` → `listen_addresses = '*'`
- `/etc/postgresql/*/main/pg_hba.conf` → `host  todomart  "ICINF"  192.168.4.0/24  scram-sha-256`
- `sudo systemctl restart postgresql`

## 2. Configuración
```bash
cd ~/Tecnologias-Web/backend
cp appsettings.Example.json appsettings.json
nano appsettings.json     # Host=localhost, usuario ICINF, contraseña, clave JWT, origen del frontend en Cors
```

## 3. Publicar y crear el servicio
```bash
dotnet publish -c Release -o ~/api
sudo cp deploy/todomart-api.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now todomart-api
systemctl status todomart-api          # debe decir "active (running)"
```
Si `ufw` está activo: `sudo ufw allow 5000/tcp`.

## 4. Evidencias para el informe
- `systemctl status todomart-api` (servicio levantado)
- `hostname -I` (IP de la Pi)
- Desde el PC: `ping 192.168.4.24` y `curl http://192.168.4.24:5000/api/health`
- Logs en vivo: `journalctl -u todomart-api -f`

## 5. Actualizar después de un cambio
```bash
bash ~/Tecnologias-Web/backend/deploy/actualizar.sh
```
