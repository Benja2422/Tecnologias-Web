using System.Text.Json;
using backend.Data;
using backend.DTOs;
using backend.Helpers;
using Microsoft.EntityFrameworkCore;

namespace backend.Services;

public interface ICatalogoService
{
    Task<List<ItemCatalogoDto>> ListarAsync(string? tipo, int? categoriaId, string? buscar, int[]? ids);
    Task<PublicacionDetalleDto> DetalleAsync(int id);
    Task<PreguntaDto> PreguntarAsync(int publicacionId, string run, string texto);
}

/// <summary>
/// Catálogo público (solo publicaciones activas de vendedores activos). Son consultas de lectura en SQL
/// porque combinan varias tablas y funciones de la base (F_PRECIO_VIGENTE aplica la oferta vigente).
/// </summary>
public class CatalogoService(TodoMartContext db) : ICatalogoService
{
    public Task<List<ItemCatalogoDto>> ListarAsync(string? tipo, int? categoriaId, string? buscar, int[]? ids)
    {
        string? codigo = tipo switch { "Producto" => "P", "Servicio" => "S", _ => null };
        string? patron = string.IsNullOrWhiteSpace(buscar) ? null : $"%{buscar.Trim()}%";
        int[]? lista = ids is { Length: > 0 } ? ids : null;

        return db.Database.SqlQuery<ItemCatalogoDto>($"""
            WITH RECURSIVE sub AS (
                SELECT categoria_id FROM categoria WHERE categoria_id = {categoriaId}::int
                UNION ALL
                SELECT c2.categoria_id FROM categoria c2 JOIN sub ON c2.categoria_padre_id = sub.categoria_id
            ),
            pub AS (
                SELECT p.publicacion_id, p.nombre, p.categoria_id, p.edad_minima, p.fecha, p.usuario_id, c.tipo,
                       (SELECT i.item_id FROM item i WHERE i.publicacion_id = p.publicacion_id AND i.estado = 'Activo'
                        ORDER BY i.item_id LIMIT 1) AS item_id
                FROM publicacion p
                JOIN categoria c ON c.categoria_id = p.categoria_id
                WHERE p.estado = 'Activo'
                  AND ({codigo}::text IS NULL OR c.tipo = {codigo}::text)
                  AND ({categoriaId}::int IS NULL OR p.categoria_id IN (SELECT categoria_id FROM sub))
                  AND ({patron}::text IS NULL OR p.nombre ILIKE {patron}::text OR p.descripcion ILIKE {patron}::text OR c.nombre ILIKE {patron}::text)
                  AND ({lista}::int[] IS NULL OR p.publicacion_id = ANY({lista}::int[]))
            )
            SELECT pub.publicacion_id AS "Id", pub.nombre AS "Nombre",
                   CASE WHEN pub.tipo = 'S' THEN 'Servicio' ELSE 'Producto' END AS "Tipo",
                   pub.categoria_id AS "CategoriaId",
                   F_PRECIO_VIGENTE(pub.item_id) AS "Precio", i.precio AS "PrecioLista",
                   COALESCE((SELECT ROUND(AVG(ci.puntaje), 1) FROM calificacion_item ci JOIN item x ON x.item_id = ci.item_id
                             WHERE x.publicacion_id = pub.publicacion_id AND NOT ci.oculta), 0) AS "Calificacion",
                   (SELECT COUNT(*)::int FROM calificacion_item ci JOIN item x ON x.item_id = ci.item_id
                    WHERE x.publicacion_id = pub.publicacion_id AND NOT ci.oculta) AS "Resenas",
                   (SELECT im.url FROM publicacion_imagen im WHERE im.publicacion_id = pub.publicacion_id ORDER BY im.orden LIMIT 1) AS "Imagen",
                   pub.usuario_id AS "VendedorRut",
                   COALESCE((SELECT e.nombre FROM empresa e WHERE e.usuario_id = pub.usuario_id AND e.estado = 'Activa' ORDER BY e.rut LIMIT 1),
                            u.nombre || ' ' || u.apellido) AS "Vendedor",
                   (SELECT SUM(ip.stock)::int FROM item x JOIN item_producto ip ON ip.item_id = x.item_id
                    WHERE x.publicacion_id = pub.publicacion_id AND x.estado = 'Activo') AS "Stock",
                   pub.item_id AS "ItemId", pub.edad_minima AS "EdadMinima", pub.fecha AS "Fecha"
            FROM pub
            JOIN item i ON i.item_id = pub.item_id
            JOIN usuario u ON u.run = pub.usuario_id
            WHERE u.estado = 'Activo'
            ORDER BY pub.publicacion_id
            """).ToListAsync();
    }

    public async Task<PublicacionDetalleDto> DetalleAsync(int id)
    {
        var tarjeta = (await ListarAsync(null, null, null, new[] { id })).FirstOrDefault()
                      ?? throw ApiException.NoEncontrado("La publicación no existe o no está disponible");

        var p = await db.Publicaciones.AsNoTracking().FirstAsync(x => x.PublicacionId == id);
        var d = new PublicacionDetalleDto
        {
            Id = tarjeta.Id, Nombre = tarjeta.Nombre, Tipo = tarjeta.Tipo, CategoriaId = tarjeta.CategoriaId,
            Precio = tarjeta.Precio, PrecioLista = tarjeta.PrecioLista, Calificacion = tarjeta.Calificacion,
            Resenas = tarjeta.Resenas, Imagen = tarjeta.Imagen, VendedorRut = tarjeta.VendedorRut, Vendedor = tarjeta.Vendedor,
            Stock = tarjeta.Stock, ItemId = tarjeta.ItemId, EdadMinima = tarjeta.EdadMinima, Fecha = tarjeta.Fecha,
            Descripcion = p.Descripcion, Condicion = p.Condicion,
        };

        var items = await db.Database.SqlQuery<ItemFila>($"""
            SELECT i.item_id AS "ItemId", i.precio AS "Precio", F_PRECIO_VIGENTE(i.item_id) AS "PrecioVigente",
                   i.caracteristicas::text AS "Caracteristicas", ip.stock AS "Stock"
            FROM item i LEFT JOIN item_producto ip ON ip.item_id = i.item_id
            WHERE i.publicacion_id = {id} AND i.estado = 'Activo'
            ORDER BY i.item_id
            """).ToListAsync();
        d.Items = items.Select(i => new ItemVarianteDto
        {
            ItemId = i.ItemId, Precio = i.Precio, PrecioVigente = i.PrecioVigente, Stock = i.Stock,
            Caracteristicas = LeerJson(i.Caracteristicas),
        }).ToList();

        d.Imagenes = await db.Database.SqlQuery<ImagenDto>($"""
            SELECT url AS "Url", texto_alternativo AS "Texto" FROM publicacion_imagen
            WHERE publicacion_id = {id} ORDER BY orden
            """).ToListAsync();

        d.Preguntas = await db.Database.SqlQuery<PreguntaDto>($"""
            SELECT pregunta_id AS "Id", texto_pregunta AS "Pregunta", texto_respuesta AS "Respuesta", fecha_pregunta AS "Fecha"
            FROM pregunta WHERE publicacion_id = {id} AND NOT oculta ORDER BY fecha_pregunta DESC
            """).ToListAsync();

        d.ResenasLista = await db.Database.SqlQuery<ResenaDto>($"""
            SELECT ci.usuario_id || '-' || ci.item_id AS "Id", u.nombre || ' ' || LEFT(u.apellido, 1) || '.' AS "Autor",
                   ci.fecha AS "Fecha", ci.puntaje AS "Puntaje", ci.comentario AS "Comentario"
            FROM calificacion_item ci JOIN item i ON i.item_id = ci.item_id JOIN usuario u ON u.run = ci.usuario_id
            WHERE i.publicacion_id = {id} AND NOT ci.oculta ORDER BY ci.fecha DESC
            """).ToListAsync();

        // Relacionadas: las que eligió el vendedor; si no hay, otras de la misma categoría
        var relacionadas = await db.Database.SqlQuery<int>($"""
            SELECT publicacion_relacionada_id AS "Value" FROM publicaciones_relacionadas WHERE publicacion_principal_id = {id}
            """).ToListAsync();
        d.Relacionadas = relacionadas.Count > 0
            ? await ListarAsync(null, null, null, relacionadas.ToArray())
            : (await ListarAsync(null, d.CategoriaId, null, null)).Where(x => x.Id != id)
                .OrderByDescending(x => x.Calificacion).Take(4).ToList();
        return d;
    }

    /// <summary>Pregunta pública sobre una publicación (TRG_BLOQUEAR_SUSPENDIDOS impide preguntar a cuentas suspendidas).</summary>
    public async Task<PreguntaDto> PreguntarAsync(int publicacionId, string run, string texto)
    {
        var p = await db.Publicaciones.AsNoTracking().FirstOrDefaultAsync(x => x.PublicacionId == publicacionId && x.Estado == "Activo")
                ?? throw ApiException.NoEncontrado("La publicación no existe o no está disponible");
        if (p.UsuarioId == run) throw ApiException.Invalido("No puedes preguntar en tu propia publicación");

        var limpio = texto.Trim();
        var id = await db.Database.SqlQuery<int>($"""
            INSERT INTO pregunta (texto_pregunta, fecha_pregunta, usuario_id, publicacion_id)
            VALUES ({limpio}, LOCALTIMESTAMP(0), {run}, {publicacionId})
            RETURNING pregunta_id AS "Value"
            """).ToListAsync();
        return new PreguntaDto { Id = id[0], Pregunta = limpio, Fecha = DateTime.Now };
    }

    private static Dictionary<string, string> LeerJson(string json)
    {
        try
        {
            using var doc = JsonDocument.Parse(json);
            return doc.RootElement.EnumerateObject().ToDictionary(p => p.Name, p => p.Value.ValueKind == JsonValueKind.String ? p.Value.GetString()! : p.Value.ToString());
        }
        catch (JsonException) { return new(); }
    }

    private class ItemFila
    {
        public int ItemId { get; set; }
        public int Precio { get; set; }
        public int PrecioVigente { get; set; }
        public string Caracteristicas { get; set; } = "{}";
        public int? Stock { get; set; }
    }
}
