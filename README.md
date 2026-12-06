# Semana 6 - Tarea 1
Crear un login usando angular y .NET guardando el nombre del usuario en una localStorage y validando la sesión desde el backend.
## Organización
El backend construido en .NET y MySQL está en la carpeta api, mientras que el frontend elaborado en Angular está en la caperta login.
## Configuración
- Tras descargar el fuente, ejecutar `docker compose --profile prod up -d` o sino `docker-compose --profile prod up -d` para configurar compilar el proyecto y ejecutar la api y luego levantar el servidor apache en el puerto **8080**.
## Ejecución
- El frontend se ejecuta en http://localhost:8080
- La api se ejecuta en http://localhost:5080/api/Usuario
- MySQL se ejectua en el puerto **3306**
## Configuración para desarrollo
Ejecutar `docker compose --profile dev up -d --build` o sino `docker-compose --profile dev up -d --build` para configurar angular con nodejs, adminer para la base de datos, y el sdk de dotnet.
- Adminer (UI para mysql) se ejecuta en http://localhost:8081
- El backend se ejecuta en http://localhost:5080/api/Usuario
- El proyecto de angular se ejecuta en http://localhost:4200

En caso de error, revisar la configuración en el archivo `compose.yml`
