using backend.Data;
using backend.DTOs;
using Microsoft.EntityFrameworkCore;

namespace backend.Services;

public interface IResenaService
{
    Task<MisResenasDto> MiasAsync(string run);
    Task CrearAsync(string run, ResenaCrearDto dto);
}

/// <summary>Reseñas de productos y servicios (CALIFICACION_ITEM). TRG_RESENA_COMPRADA exige haberlo comprado y recibido.</summary>
public class ResenaService(TodoMartContext db) : IResenaService
{
    public async Task<MisResenasDto> MiasAsync(string run)
    {
        var filas = await db.Database.SqlQuery<ResenaItemDto>($"""
            WITH compras AS (
                SELECT io.item_id, MAX(o.fecha) AS fecha
                FROM orden o JOIN item_orden io ON io.orden_id = o.orden_id
                WHERE o.usuario_id = {run} AND o.estado = 'Completada'
                  AND NOT EXISTS (SELECT 1 FROM despacho d WHERE d.orden_id = o.orden_id AND d.estado <> 'Entregado')
                GROUP BY io.item_id
            ),
            todos AS (
                SELECT item_id, fecha FROM compras
                UNION
                SELECT ci.item_id, NULL FROM calificacion_item ci WHERE ci.usuario_id = {run}
                  AND ci.item_id NOT IN (SELECT item_id FROM compras)
            )
            SELECT t.item_id AS "ItemId", p.publicacion_id AS "PublicacionId", p.nombre AS "Nombre",
                   CASE WHEN c.tipo = 'S' THEN 'Servicio' ELSE 'Producto' END AS "Tipo",
                   COALESCE((SELECT e.nombre FROM empresa e WHERE e.usuario_id = p.usuario_id ORDER BY e.rut LIMIT 1), u.nombre || ' ' || u.apellido) AS "Vendedor",
                   COALESCE(t.fecha, ci.fecha::timestamp) AS "FechaCompra",
                   ci.puntaje AS "Puntaje", ci.comentario AS "Comentario", ci.fecha AS "FechaResena"
            FROM todos t
            JOIN item i ON i.item_id = t.item_id
            JOIN publicacion p ON p.publicacion_id = i.publicacion_id
            JOIN categoria c ON c.categoria_id = p.categoria_id
            JOIN usuario u ON u.run = p.usuario_id
            LEFT JOIN calificacion_item ci ON ci.item_id = t.item_id AND ci.usuario_id = {run}
            ORDER BY COALESCE(ci.fecha::timestamp, t.fecha) DESC
            """).ToListAsync();
        return new MisResenasDto
        {
            Pendientes = filas.Where(f => f.Puntaje is null).ToList(),
            Realizadas = filas.Where(f => f.Puntaje is not null).ToList(),
        };
    }

    public async Task CrearAsync(string run, ResenaCrearDto dto)
    {
        var comentario = string.IsNullOrWhiteSpace(dto.Comentario) ? null : dto.Comentario.Trim();
        await db.Database.ExecuteSqlAsync($"""
            INSERT INTO calificacion_item (usuario_id, item_id, puntaje, fecha, comentario)
            VALUES ({run}, {dto.ItemId}, {dto.Puntaje}, CURRENT_DATE, {comentario})
            """);
    }
}
