using backend.Data;
using backend.DTOs;
using backend.Helpers;
using Microsoft.EntityFrameworkCore;

namespace backend.Services;

public interface IEmprendedorService
{
    Task<List<PreguntaVendedorDto>> PreguntasAsync(string run);
    Task<PreguntaVendedorDto> ResponderAsync(string run, int preguntaId, string texto);
    Task<List<ResenaRecibidaDto>> ResenasAsync(string run);
    Task<EmpresaDto?> EmpresaAsync(string run);
    Task<EmpresaDto> GuardarEmpresaAsync(string run, EmpresaEditarDto dto);
}

/// <summary>Panel del emprendedor: preguntas de sus publicaciones, reseñas recibidas y datos de su empresa.</summary>
public class EmprendedorService(TodoMartContext db) : IEmprendedorService
{
    public Task<List<PreguntaVendedorDto>> PreguntasAsync(string run) => db.Database.SqlQuery<PreguntaVendedorDto>($"""
        SELECT q.pregunta_id AS "Id", q.fecha_pregunta AS "Fecha", u.nombre || ' ' || u.apellido AS "Cliente",
               p.publicacion_id AS "PublicacionId", p.nombre AS "Publicacion", q.texto_pregunta AS "Texto",
               q.texto_respuesta AS "Respuesta", q.fecha_respuesta AS "FechaRespuesta"
        FROM pregunta q JOIN publicacion p ON p.publicacion_id = q.publicacion_id JOIN usuario u ON u.run = q.usuario_id
        WHERE p.usuario_id = {run} AND NOT q.oculta
        ORDER BY q.fecha_pregunta DESC
        """).ToListAsync();

    public async Task<PreguntaVendedorDto> ResponderAsync(string run, int preguntaId, string texto)
    {
        var filas = await db.Database.ExecuteSqlAsync($"""
            UPDATE pregunta q SET texto_respuesta = {texto.Trim()}, fecha_respuesta = LOCALTIMESTAMP(0)
            FROM publicacion p
            WHERE q.pregunta_id = {preguntaId} AND p.publicacion_id = q.publicacion_id AND p.usuario_id = {run}
              AND q.texto_respuesta IS NULL
            """);
        if (filas == 0) throw ApiException.NoEncontrado("La pregunta no existe, no es de tus publicaciones o ya fue respondida");
        return (await PreguntasAsync(run)).First(q => q.Id == preguntaId);
    }

    public Task<List<ResenaRecibidaDto>> ResenasAsync(string run) => db.Database.SqlQuery<ResenaRecibidaDto>($"""
        SELECT ci.usuario_id || '-' || ci.item_id AS "Id", ci.fecha AS "Fecha", u.nombre || ' ' || u.apellido AS "Cliente",
               p.nombre AS "Objetivo", ci.item_id AS "ItemId",
               CASE WHEN c.tipo = 'S' THEN 'Servicio' ELSE 'Producto' END AS "Tipo", ci.puntaje AS "Puntaje", ci.comentario AS "Comentario"
        FROM calificacion_item ci JOIN item i ON i.item_id = ci.item_id JOIN publicacion p ON p.publicacion_id = i.publicacion_id
        JOIN categoria c ON c.categoria_id = p.categoria_id JOIN usuario u ON u.run = ci.usuario_id
        WHERE p.usuario_id = {run} AND NOT ci.oculta
        UNION ALL
        SELECT cv.usuario_calificador_id || '-tienda', cv.fecha, u.nombre || ' ' || u.apellido, 'Tienda', NULL, 'Tienda', cv.puntaje, cv.comentario
        FROM calificacion_vendedor cv JOIN usuario u ON u.run = cv.usuario_calificador_id
        WHERE cv.usuario_calificado_id = {run} AND NOT cv.oculta
        ORDER BY 2 DESC
        """).ToListAsync();

    public async Task<EmpresaDto?> EmpresaAsync(string run) =>
        (await db.Database.SqlQuery<EmpresaDto>($"""
            SELECT e.rut AS "Rut", e.nombre AS "Nombre", e.pagina_web AS "PaginaWeb", e.giro_empresa AS "Giro", e.estado AS "Estado",
                   e.motivo_suspension AS "MotivoSuspension", e.usuario_id AS "UsuarioRut", u.nombre || ' ' || u.apellido AS "Usuario"
            FROM empresa e JOIN usuario u ON u.run = e.usuario_id WHERE e.usuario_id = {run} ORDER BY e.rut LIMIT 1
            """).ToListAsync()).FirstOrDefault();

    public async Task<EmpresaDto> GuardarEmpresaAsync(string run, EmpresaEditarDto dto)
    {
        var e = await db.Empresas.Where(x => x.UsuarioId == run).OrderBy(x => x.Rut).FirstOrDefaultAsync()
                ?? throw ApiException.NoEncontrado("No tienes una empresa registrada");
        e.Nombre = dto.Nombre.Trim();
        e.PaginaWeb = string.IsNullOrWhiteSpace(dto.PaginaWeb) ? null : dto.PaginaWeb.Trim();
        e.GiroEmpresa = string.IsNullOrWhiteSpace(dto.Giro) ? null : dto.Giro.Trim();
        await db.SaveChangesAsync();
        return (await EmpresaAsync(run))!;
    }
}
