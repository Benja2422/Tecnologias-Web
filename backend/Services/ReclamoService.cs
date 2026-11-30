using backend.Data;
using backend.DTOs;
using backend.Helpers;
using Microsoft.EntityFrameworkCore;

namespace backend.Services;

public interface IReclamoService
{
    Task<List<ReclamoDto>> ListarAsync(string? cliente, string? vendedor);
    Task<ReclamoDto> ObtenerAsync(int id);
    Task<ReclamoDto> CrearAsync(string run, ReclamoCrearDto dto);
    Task<ReclamoDto> ResolverAsync(int id, int itemId, string? vendedor, bool aprobar);
}

/// <summary>
/// Reclamos y devoluciones. La base valida y calcula: TRG_RECLAMO_VALIDAR (solo órdenes completadas),
/// TRG_ITEM_RECLAMO_VALIDAR (no reclamar más de lo comprado), TRG_ITEM_RECLAMO_ESTADO_GLOBAL (estado del reclamo)
/// y TRG_ITEM_RECLAMO_APROBACION (genera el reembolso con F_MONTO_REEMBOLSABLE).
/// </summary>
public class ReclamoService(TodoMartContext db) : IReclamoService
{
    public Task<List<ReclamoDto>> ListarAsync(string? cliente, string? vendedor) => Cargar(cliente, vendedor, null);

    public async Task<ReclamoDto> ObtenerAsync(int id) =>
        (await Cargar(null, null, id)).FirstOrDefault() ?? throw ApiException.NoEncontrado("El reclamo no existe");

    private async Task<List<ReclamoDto>> Cargar(string? cliente, string? vendedor, int? id)
    {
        var lista = await db.Database.SqlQuery<ReclamoDto>($"""
            SELECT r.reclamo_id AS "Id", r.fecha_apertura AS "FechaApertura", r.fecha_cierre AS "FechaCierre", r.estado AS "Estado",
                   r.tipo AS "Tipo", r.orden_id AS "OrdenId", o.usuario_id AS "ClienteRut", uc.nombre || ' ' || uc.apellido AS "Cliente",
                   o.vendedor_id AS "VendedorRut",
                   COALESCE((SELECT e.nombre FROM empresa e WHERE e.usuario_id = o.vendedor_id ORDER BY e.rut LIMIT 1), uv.nombre || ' ' || uv.apellido) AS "Vendedor"
            FROM reclamo r JOIN orden o ON o.orden_id = r.orden_id
            JOIN usuario uc ON uc.run = o.usuario_id LEFT JOIN usuario uv ON uv.run = o.vendedor_id
            WHERE ({cliente}::text IS NULL OR o.usuario_id = {cliente}::text)
              AND ({vendedor}::text IS NULL OR o.vendedor_id = {vendedor}::text)
              AND ({id}::int IS NULL OR r.reclamo_id = {id}::int)
            ORDER BY r.fecha_apertura DESC, r.reclamo_id DESC
            """).ToListAsync();
        if (lista.Count == 0) return lista;

        var ids = lista.Select(r => r.Id).ToArray();
        var lineas = await db.Database.SqlQuery<LineaReclamoDto>($"""
            SELECT ir.reclamo_id AS "ReclamoId", ir.item_id AS "ItemId", p.publicacion_id AS "PublicacionId", p.nombre AS "Nombre",
                   (SELECT string_agg(v.value, ' / ' ORDER BY v.key) FROM jsonb_each_text(i.caracteristicas) v WHERE v.key IN ('variante', 'color', 'talla')) AS "Detalle",
                   (SELECT im.url FROM publicacion_imagen im WHERE im.publicacion_id = p.publicacion_id ORDER BY im.orden LIMIT 1) AS "Imagen",
                   ir.cantidad_devuelta AS "Cantidad", ir.motivo AS "Motivo", ir.estado AS "Estado", ir.monto_solicitado AS "MontoSolicitado",
                   (SELECT SUM(re.monto) FROM reembolso re WHERE re.reclamo_id = ir.reclamo_id AND re.item_id = ir.item_id)::INT AS "Reembolso",
                   (SELECT MAX(re.estado) FROM reembolso re WHERE re.reclamo_id = ir.reclamo_id AND re.item_id = ir.item_id) AS "EstadoReembolso"
            FROM item_reclamo ir JOIN item i ON i.item_id = ir.item_id JOIN publicacion p ON p.publicacion_id = i.publicacion_id
            WHERE ir.reclamo_id = ANY({ids})
            ORDER BY ir.reclamo_id, p.nombre
            """).ToListAsync();
        var porReclamo = lineas.ToLookup(l => l.ReclamoId);
        foreach (var r in lista) r.Items = porReclamo[r.Id].ToList();
        return lista;
    }

    public async Task<ReclamoDto> CrearAsync(string run, ReclamoCrearDto dto)
    {
        var duena = await db.Database.SqlQuery<string>($"SELECT usuario_id AS \"Value\" FROM orden WHERE orden_id = {dto.OrdenId}").ToListAsync();
        if (duena.Count == 0 || duena[0] != run) throw ApiException.NoEncontrado("El pedido no existe");
        if (dto.Items.Select(i => i.ItemId).Distinct().Count() != dto.Items.Count) throw ApiException.Invalido("Hay productos repetidos");

        await using var tx = await db.Database.BeginTransactionAsync();
        var id = (await db.Database.SqlQuery<int>($"SELECT F_ABRIR_RECLAMO({dto.OrdenId}, {dto.Tipo}) AS \"Value\"").ToListAsync())[0];
        foreach (var l in dto.Items)
            await db.Database.ExecuteSqlAsync($"SELECT F_AGREGAR_ITEM_RECLAMO({id}, {l.ItemId}, {l.Cantidad}, {l.Motivo.Trim()}, {l.Monto})");
        await tx.CommitAsync();
        return await ObtenerAsync(id);
    }

    public async Task<ReclamoDto> ResolverAsync(int id, int itemId, string? vendedor, bool aprobar)
    {
        var r = await ObtenerAsync(id);
        if (vendedor is not null && r.VendedorRut != vendedor) throw ApiException.NoEncontrado("El reclamo no existe");
        await db.Database.ExecuteSqlAsync($"SELECT F_RESOLVER_ITEM_RECLAMO({id}, {itemId}, {aprobar})");
        return await ObtenerAsync(id);
    }
}
