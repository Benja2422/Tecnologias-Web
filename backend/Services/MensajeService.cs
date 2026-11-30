using backend.Data;
using backend.DTOs;
using backend.Helpers;
using Microsoft.EntityFrameworkCore;

namespace backend.Services;

public interface IMensajeService
{
    Task<List<MensajeDto>> MisMensajesAsync(string run);
    Task<MensajeDto> EnviarAsync(string run, MensajeCrearDto dto);
    Task MarcarLeidosAsync(string run, string otro);
    Task<InterlocutorDto> ContactoAsync(string rut);
}

/// <summary>Mensajería entre usuarios. TRG_BLOQUEAR_SUSPENDIDOS impide escribir a (o desde) cuentas suspendidas.</summary>
public class MensajeService(TodoMartContext db) : IMensajeService
{
    // Nombre visible y rol de un usuario: la empresa si la tiene, si no su nombre
    private const string NombreSql = "COALESCE((SELECT e.nombre FROM empresa e WHERE e.usuario_id = u.run ORDER BY e.rut LIMIT 1), u.nombre || ' ' || u.apellido)";
    private const string RolSql = "CASE u.tipo WHEN 'A' THEN 'Administrador' WHEN 'V' THEN CASE WHEN EXISTS (SELECT 1 FROM empresa e WHERE e.usuario_id = u.run) THEN 'Empresa' ELSE 'Emprendedor' END ELSE 'Cliente' END";

    public Task<List<MensajeDto>> MisMensajesAsync(string run) => db.Database.SqlQueryRaw<MensajeDto>($"""
        SELECT m.mensaje_id AS "Id", m.contenido AS "Contenido", m.estado AS "Estado", m.fecha_envio AS "FechaEnvio",
               (m.remitente_id = @p0) AS "Mio", m.mensaje_respuesta_a_id AS "RespuestaA",
               u.run AS "OtroRut", {NombreSql} AS "OtroNombre", {RolSql} AS "OtroRol"
        FROM mensaje m
        JOIN usuario u ON u.run = CASE WHEN m.remitente_id = @p0 THEN m.destinatario_id ELSE m.remitente_id END
        WHERE (m.remitente_id = @p0 OR m.destinatario_id = @p0) AND NOT m.oculto
        ORDER BY m.fecha_envio, m.mensaje_id
        """, run).ToListAsync();

    public async Task<MensajeDto> EnviarAsync(string run, MensajeCrearDto dto)
    {
        var destino = Rut.Normalizar(dto.Destinatario);
        if (destino == run) throw ApiException.Invalido("No puedes enviarte mensajes a ti mismo");
        if (!await db.Usuarios.AnyAsync(u => u.Run == destino)) throw ApiException.NoEncontrado("El destinatario no existe");
        var id = (await db.Database.SqlQuery<int>($"""
            INSERT INTO mensaje (contenido, estado, fecha_envio, remitente_id, destinatario_id, mensaje_respuesta_a_id)
            VALUES ({dto.Contenido.Trim()}, 'Enviado', LOCALTIMESTAMP(0), {run}, {destino}, {dto.RespuestaA})
            RETURNING mensaje_id AS "Value"
            """).ToListAsync())[0];
        return (await MisMensajesAsync(run)).First(m => m.Id == id);
    }

    public Task MarcarLeidosAsync(string run, string otro) => db.Database.ExecuteSqlAsync($"""
        UPDATE mensaje SET estado = 'Leido' WHERE destinatario_id = {run} AND remitente_id = {Rut.Normalizar(otro)} AND estado <> 'Leido'
        """);

    public async Task<InterlocutorDto> ContactoAsync(string rut)
    {
        var r = Rut.Normalizar(rut);
        return (await db.Database.SqlQueryRaw<InterlocutorDto>($"""
            SELECT u.run AS "Rut", {NombreSql} AS "Nombre", {RolSql} AS "Rol" FROM usuario u WHERE u.run = @p0
            """, r).ToListAsync()).FirstOrDefault() ?? throw ApiException.NoEncontrado("El usuario no existe");
    }
}
