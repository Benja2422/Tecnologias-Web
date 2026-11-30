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
    Task<List<OfertaDto>> OfertasAsync(string run);
    Task<OfertaDto> CrearOfertaAsync(string run, OfertaCrearDto dto);
    Task<OfertaDto> TerminarOfertaAsync(string run, int id);
    Task<TarifasDto> TarifasAsync(string run);
    Task<TarifasDto> GuardarTarifasAsync(string run, TarifasDto dto);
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

    // ---------- Ofertas (TRG_OFERTA_UNICA impide ofertas activas que se solapen en un mismo ítem) ----------
    public Task<List<OfertaDto>> OfertasAsync(string run) => db.Database.SqlQuery<OfertaDto>($"""
        SELECT DISTINCT ON (o.oferta_id) o.oferta_id AS "Id", i.publicacion_id AS "PublicacionId", io.porcentaje AS "Porcentaje",
               o.fecha_inicio AS "Inicio", o.fecha_termino AS "Termino", o.estado AS "Estado"
        FROM oferta o JOIN item_oferta io ON io.oferta_id = o.oferta_id JOIN item i ON i.item_id = io.item_id
        WHERE o.usuario_id = {run}
        ORDER BY o.oferta_id DESC
        """).ToListAsync();

    public async Task<OfertaDto> CrearOfertaAsync(string run, OfertaCrearDto dto)
    {
        var propia = await db.Publicaciones.AnyAsync(p => p.PublicacionId == dto.PublicacionId && p.UsuarioId == run);
        if (!propia) throw ApiException.NoEncontrado("La publicación no existe");
        if (dto.Termino <= dto.Inicio) throw ApiException.Invalido("La oferta debe terminar después de empezar");
        string inicio = dto.Inicio.ToString("yyyy-MM-dd HH:mm:ss"), termino = dto.Termino.ToString("yyyy-MM-dd HH:mm:ss");
        await using var tx = await db.Database.BeginTransactionAsync();
        var id = (await db.Database.SqlQuery<int>($"""
            INSERT INTO oferta (fecha_inicio, fecha_termino, estado, usuario_id)
            VALUES ({inicio}::timestamp(0), {termino}::timestamp(0), 'Activa', {run}) RETURNING oferta_id AS "Value"
            """).ToListAsync())[0];
        await db.Database.ExecuteSqlAsync($"""
            INSERT INTO item_oferta (oferta_id, item_id, limite_stock, porcentaje)
            SELECT {id}, i.item_id, 0, {dto.Porcentaje} FROM item i WHERE i.publicacion_id = {dto.PublicacionId} AND i.estado = 'Activo'
            """);
        await tx.CommitAsync();
        return (await OfertasAsync(run)).First(o => o.Id == id);
    }

    public async Task<OfertaDto> TerminarOfertaAsync(string run, int id)
    {
        var filas = await db.Database.ExecuteSqlAsync($"""
            UPDATE oferta SET estado = 'Inactiva', fecha_termino = GREATEST(fecha_inicio + INTERVAL '1 second', LEAST(fecha_termino, LOCALTIMESTAMP(0)))
            WHERE oferta_id = {id} AND usuario_id = {run}
            """);
        if (filas == 0) throw ApiException.NoEncontrado("La oferta no existe");
        return (await OfertasAsync(run)).First(o => o.Id == id);
    }

    // ---------- Tarifas de despacho (las usa F_COSTO_ENVIO_ZONA al comprar) ----------
    public async Task<TarifasDto> TarifasAsync(string run)
    {
        var filas = await db.Database.SqlQuery<TarifaFila>($"""
            SELECT COALESCE(r.nombre, rc.nombre) AS "Region", t.comuna_id AS "ComunaId", c.nombre AS "Comuna",
                   t.precio_estandar AS "Estandar", t.precio_express AS "Express", t.gratis_desde AS "GratisDesde",
                   t.kg_incluidos AS "KgIncluidos", t.precio_kg_extra AS "PorKgExtra"
            FROM tarifa_envio t
            LEFT JOIN region r ON r.id = t.region_id
            LEFT JOIN comuna c ON c.id = t.comuna_id LEFT JOIN provincia p ON p.id = c.id_provincia LEFT JOIN region rc ON rc.id = p.id_region
            WHERE t.usuario_id = {run}
            ORDER BY t.comuna_id NULLS FIRST, 1
            """).ToListAsync();
        var primera = filas.FirstOrDefault();
        return new TarifasDto
        {
            Regiones = filas.Where(f => f.ComunaId is null).Select(f => new TarifaZonaDto { Region = f.Region, Estandar = f.Estandar, Express = f.Express }).ToList(),
            Comunas = filas.Where(f => f.ComunaId is not null).Select(f => new TarifaZonaDto { Region = f.Region, ComunaId = f.ComunaId, Comuna = f.Comuna, Estandar = f.Estandar, Express = f.Express }).ToList(),
            GratisDesde = primera?.GratisDesde ?? 0,
            KgIncluidos = primera?.KgIncluidos ?? 5,
            PorKgExtra = primera?.PorKgExtra ?? 0,
        };
    }

    public async Task<TarifasDto> GuardarTarifasAsync(string run, TarifasDto dto)
    {
        int? gratis = dto.GratisDesde > 0 ? dto.GratisDesde : null;
        await using var tx = await db.Database.BeginTransactionAsync();
        await db.Database.ExecuteSqlAsync($"DELETE FROM tarifa_envio WHERE usuario_id = {run}");
        foreach (var z in dto.Regiones)
        {
            var n = await db.Database.ExecuteSqlAsync($"""
                INSERT INTO tarifa_envio (precio_estandar, precio_express, gratis_desde, kg_incluidos, precio_kg_extra, usuario_id, region_id)
                SELECT {z.Estandar}, {z.Express}, {gratis}, {dto.KgIncluidos}, {dto.PorKgExtra}, {run}, r.id FROM region r WHERE r.nombre = {z.Region}
                """);
            if (n == 0) throw ApiException.Invalido($"La región {z.Region} no existe");
        }
        foreach (var z in dto.Comunas)
        {
            var n = await db.Database.ExecuteSqlAsync($"""
                INSERT INTO tarifa_envio (precio_estandar, precio_express, gratis_desde, kg_incluidos, precio_kg_extra, usuario_id, comuna_id)
                SELECT {z.Estandar}, {z.Express}, {gratis}, {dto.KgIncluidos}, {dto.PorKgExtra}, {run}, c.id
                FROM comuna c JOIN provincia p ON p.id = c.id_provincia JOIN region r ON r.id = p.id_region
                WHERE ({z.ComunaId}::int IS NOT NULL AND c.id = {z.ComunaId}::int) OR ({z.ComunaId}::int IS NULL AND c.nombre = {z.Comuna} AND r.nombre = {z.Region})
                LIMIT 1
                """);
            if (n == 0) throw ApiException.Invalido($"La comuna {z.Comuna} no existe");
        }
        await tx.CommitAsync();
        return await TarifasAsync(run);
    }

    private class TarifaFila
    {
        public string Region { get; set; } = "";
        public int? ComunaId { get; set; }
        public string? Comuna { get; set; }
        public int Estandar { get; set; }
        public int Express { get; set; }
        public int? GratisDesde { get; set; }
        public int KgIncluidos { get; set; }
        public int PorKgExtra { get; set; }
    }
}
