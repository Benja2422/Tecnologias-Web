using System.Text.Json;
using backend.Data;
using backend.DTOs;
using backend.Helpers;
using Microsoft.EntityFrameworkCore;

namespace backend.Services;

public interface ICotizacionService
{
    Task<List<CotizacionDto>> ListarAsync(string? cliente, string? vendedor);
    Task<CotizacionDto> ObtenerAsync(int id);
    Task<CotizacionDto> CrearAsync(string run, CotizacionCrearDto dto);
    Task<CotizacionDto> DecidirAsync(int id, string run, bool aceptar);
    Task<CotizacionDto> ResponderAsync(int id, string vendedor, CotizacionRespuestaDto dto);
    Task EliminarAsync(int id);
    Task GestionarAsync();
    Task<CotizacionDto> CambiarEstadoAsync(int id, string estado);
    Task<CotizacionDto> RenovarAsync(int id);
}

/// <summary>
/// Cotizaciones de productos. La base valida todo: TRG_VENDEDOR_UNICO (un vendedor por cotización),
/// TRG_VIGENCIA_COTIZACION (15 días), TRG_COTIZACION_ESTADO (transiciones), F_RESPONDER_COTIZACION,
/// F_DECIDIR_COTIZACION y F_GESTIONAR_COTIZACIONES (expira, reajusta y elimina a los 45 días).
/// </summary>
public class CotizacionService(TodoMartContext db) : ICotizacionService
{
    /// <summary>Texto de ORDEN.Nota con que se liga el pedido que pagó una cotización.</summary>
    public static string NotaPago(int cotizacionId) => $"Cotización N° {cotizacionId}";

    public Task<List<CotizacionDto>> ListarAsync(string? cliente, string? vendedor) => Cargar(cliente, vendedor, null);

    public async Task<CotizacionDto> ObtenerAsync(int id) =>
        (await Cargar(null, null, id)).FirstOrDefault() ?? throw ApiException.NoEncontrado("La cotización no existe");

    private async Task<List<CotizacionDto>> Cargar(string? cliente, string? vendedor, int? id)
    {
        var lista = await db.Database.SqlQuery<CotizacionDto>($"""
            SELECT c.cotizacion_id AS "Id", c.fecha_creacion AS "FechaCreacion", c.fecha_actualizacion AS "FechaActualizacion",
                   c.fecha_expiracion AS "FechaExpiracion", c.estado AS "Estado",
                   c.usuario_id AS "ClienteRut", uc.nombre || ' ' || uc.apellido AS "Cliente",
                   c.vendedor_id AS "VendedorRut",
                   COALESCE((SELECT e.nombre FROM empresa e WHERE e.usuario_id = c.vendedor_id ORDER BY e.rut LIMIT 1), uv.nombre || ' ' || uv.apellido) AS "Vendedor",
                   c.mensaje_cliente AS "Mensaje", c.respuesta_vendedor AS "Respuesta",
                   c.subtotal AS "Subtotal", c.iva AS "Iva", c.total AS "Total",
                   (SELECT MAX(o.orden_id) FROM orden o WHERE o.usuario_id = c.usuario_id AND o.nota = 'Cotización N° ' || c.cotizacion_id
                      AND o.estado <> 'Cancelada') AS "OrdenId"
            FROM cotizacion c
            JOIN usuario uc ON uc.run = c.usuario_id
            LEFT JOIN usuario uv ON uv.run = c.vendedor_id
            WHERE ({cliente}::text IS NULL OR c.usuario_id = {cliente}::text)
              AND ({vendedor}::text IS NULL OR c.vendedor_id = {vendedor}::text)
              AND ({id}::int IS NULL OR c.cotizacion_id = {id}::int)
            ORDER BY c.fecha_creacion DESC, c.cotizacion_id DESC
            """).ToListAsync();
        if (lista.Count == 0) return lista;

        var ids = lista.Select(c => c.Id).ToArray();
        var lineas = await db.Database.SqlQuery<LineaCotizacionDto>($"""
            SELECT ic.cotizacion_id AS "CotizacionId", ic.item_producto_id AS "ItemId", p.publicacion_id AS "PublicacionId",
                   p.nombre AS "Nombre",
                   (SELECT string_agg(v.value, ' / ' ORDER BY v.key) FROM jsonb_each_text(i.caracteristicas) v WHERE v.key IN ('variante', 'color', 'talla')) AS "Detalle",
                   (SELECT im.url FROM publicacion_imagen im WHERE im.publicacion_id = p.publicacion_id ORDER BY im.orden LIMIT 1) AS "Imagen",
                   ic.cantidad AS "Cantidad", ic.precio AS "Precio", F_PRECIO_VIGENTE(i.item_id) AS "PrecioVigente", ip.stock AS "Stock"
            FROM item_cotizacion ic
            JOIN item i ON i.item_id = ic.item_producto_id
            JOIN item_producto ip ON ip.item_id = i.item_id
            JOIN publicacion p ON p.publicacion_id = i.publicacion_id
            WHERE ic.cotizacion_id = ANY({ids})
            ORDER BY ic.cotizacion_id, p.nombre
            """).ToListAsync();
        var porCot = lineas.ToLookup(l => l.CotizacionId);
        foreach (var c in lista) c.Items = porCot[c.Id].ToList();
        return lista;
    }

    public async Task<CotizacionDto> CrearAsync(string run, CotizacionCrearDto dto)
    {
        if (dto.Items.Select(i => i.ItemId).Distinct().Count() != dto.Items.Count) throw ApiException.Invalido("Hay productos repetidos");
        var ids = dto.Items.Select(i => i.ItemId).ToArray();
        var productos = await db.ItemProductos.CountAsync(p => ids.Contains(p.ItemId));
        if (productos != ids.Length) throw ApiException.Invalido("Solo se pueden cotizar productos (los servicios no se cotizan)");

        await using var tx = await db.Database.BeginTransactionAsync();
        var mensaje = string.IsNullOrWhiteSpace(dto.Mensaje) ? null : dto.Mensaje.Trim();
        var id = (await db.Database.SqlQuery<int>($"""
            INSERT INTO cotizacion (subtotal, total, iva, estado, usuario_id, mensaje_cliente)
            VALUES (0, 0, 0, 'Solicitada', {run}, {mensaje}) RETURNING cotizacion_id AS "Value"
            """).ToListAsync())[0];
        foreach (var l in dto.Items)
            await db.Database.ExecuteSqlAsync($"""
                INSERT INTO item_cotizacion (cotizacion_id, item_producto_id, cantidad, precio)
                VALUES ({id}, {l.ItemId}, {l.Cantidad}, F_PRECIO_VIGENTE({l.ItemId}))
                """);
        await db.Database.ExecuteSqlAsync($"""
            UPDATE cotizacion c SET subtotal = s.suma, total = s.suma, iva = s.suma - (s.suma::BIGINT * 100 / 119)::INT
            FROM (SELECT SUM(precio * cantidad) AS suma FROM item_cotizacion WHERE cotizacion_id = {id}) s
            WHERE c.cotizacion_id = {id}
            """);
        await tx.CommitAsync();
        return await ObtenerAsync(id);
    }

    public async Task<CotizacionDto> DecidirAsync(int id, string run, bool aceptar)
    {
        await db.Database.ExecuteSqlAsync($"SELECT F_DECIDIR_COTIZACION({id}, {run}, {aceptar})");
        return await ObtenerAsync(id);
    }

    public async Task<CotizacionDto> ResponderAsync(int id, string vendedor, CotizacionRespuestaDto dto)
    {
        var precios = dto.Precios is { Count: > 0 } ? JsonSerializer.Serialize(dto.Precios) : null;
        await db.Database.ExecuteSqlAsync($"SELECT F_RESPONDER_COTIZACION({id}, {vendedor}, {dto.Respuesta.Trim()}, {precios}::jsonb)");
        return await ObtenerAsync(id);
    }

    public async Task EliminarAsync(int id)
    {
        if (await db.Database.ExecuteSqlAsync($"DELETE FROM cotizacion WHERE cotizacion_id = {id}") == 0)
            throw ApiException.NoEncontrado("La cotización no existe");
    }

    public Task GestionarAsync() => db.Database.ExecuteSqlAsync($"SELECT F_GESTIONAR_COTIZACIONES()");

    /// <summary>El administrador fuerza un estado; TRG_COTIZACION_ESTADO valida la transición.</summary>
    public async Task<CotizacionDto> CambiarEstadoAsync(int id, string estado)
    {
        var n = await db.Database.ExecuteSqlAsync($"""
            UPDATE cotizacion SET estado = {estado},
                   respuesta_vendedor = CASE WHEN {estado} = 'Respondida' THEN COALESCE(respuesta_vendedor, 'Respondida por la administración.') ELSE respuesta_vendedor END,
                   fecha_actualizacion = GREATEST(fecha_creacion, LEAST(CURRENT_DATE, fecha_expiracion - 1))
            WHERE cotizacion_id = {id}
            """);
        if (n == 0) throw ApiException.NoEncontrado("La cotización no existe");
        return await ObtenerAsync(id);
    }

    /// <summary>Renueva la vigencia por 15 días desde hoy (una expirada vuelve a quedar Solicitada).</summary>
    public async Task<CotizacionDto> RenovarAsync(int id)
    {
        var n = await db.Database.ExecuteSqlAsync($"""
            UPDATE cotizacion SET fecha_actualizacion = GREATEST(fecha_creacion, CURRENT_DATE), fecha_expiracion = GREATEST(fecha_creacion, CURRENT_DATE) + 15,
                   estado = CASE WHEN estado = 'Expirada' THEN 'Solicitada' ELSE estado END
            WHERE cotizacion_id = {id}
            """);
        if (n == 0) throw ApiException.NoEncontrado("La cotización no existe");
        return await ObtenerAsync(id);
    }
}
