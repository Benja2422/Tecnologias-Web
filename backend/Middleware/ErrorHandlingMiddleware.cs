using backend.Helpers;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace backend.Middleware;

/// <summary>
/// Convierte las excepciones en respuestas JSON { "status": ..., "mensaje": "..." }.
/// Los RAISE EXCEPTION de los triggers y funciones de PostgreSQL llegan como 400 con su mensaje,
/// así el frontend muestra la regla de negocio que falló (RUT, stock, edad, etc.).
/// </summary>
public class ErrorHandlingMiddleware(RequestDelegate next, ILogger<ErrorHandlingMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (Exception ex)
        {
            var (status, mensaje) = Traducir(ex);
            if (status >= 500) logger.LogError(ex, "Error no controlado");
            else logger.LogInformation("Solicitud rechazada ({Status}): {Mensaje}", status, mensaje);

            if (context.Response.HasStarted) throw;
            context.Response.Clear();
            context.Response.StatusCode = status;
            await context.Response.WriteAsJsonAsync(new { status, mensaje });
        }
    }

    private static (int, string) Traducir(Exception ex)
    {
        if (ex is ApiException api) return (api.Status, api.Message);

        var pg = ex as PostgresException ?? ex.InnerException as PostgresException;
        if (pg is not null)
        {
            return pg.SqlState switch
            {
                // RAISE EXCEPTION de un trigger o función: es una regla de negocio
                "P0001" => (400, pg.MessageText),
                PostgresErrorCodes.UniqueViolation => (409, pg.ConstraintName switch
                {
                    "usuario_pkey" => "El RUT ya está registrado",
                    "correo_pkey" => "El correo ya está registrado",
                    "telefono_pkey" => "El teléfono ya está registrado",
                    _ => "Ya existe un registro con esos datos",
                }),
                PostgresErrorCodes.ForeignKeyViolation => (409,
                    $"No se puede completar la operación: hay datos relacionados en la tabla {pg.TableName}"),
                PostgresErrorCodes.CheckViolation => (400,
                    $"Los datos no cumplen una regla de la base de datos ({pg.ConstraintName})"),
                PostgresErrorCodes.StringDataRightTruncation => (400, "Uno de los textos supera el largo permitido"),
                _ => (500, "Error en la base de datos"),
            };
        }

        if (ex is DbUpdateConcurrencyException) return (409, "El registro fue modificado o eliminado por otra operación");
        if (ex is NpgsqlException || ex.InnerException is NpgsqlException)
            return (503, "No se pudo conectar con la base de datos");

        return (500, "Error interno del servidor");
    }
}
