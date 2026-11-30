using System.Text.Json;
using backend.Data;
using backend.DTOs;
using backend.Helpers;
using backend.Models;
using Microsoft.EntityFrameworkCore;

namespace backend.Services;

public interface IPublicacionService
{
    Task<PaginaDto<PublicacionDto>> CatalogoAsync(string? buscar, int? categoriaId, int pagina, int tamano);
    Task<List<PublicacionDto>> MiasAsync(string run);
    Task<PublicacionDto> ObtenerAsync(int id, string? run, bool esAdmin);
    Task<PublicacionDto> CrearAsync(string run, PublicacionCrearDto dto);
    Task<PublicacionDto> ActualizarAsync(string run, int id, PublicacionEditarDto dto);
    Task EliminarAsync(string run, int id);
}

/// <summary>
/// Publicaciones del emprendedor. Cada publicación se crea con un ítem principal (precio) y, si su categoría
/// es de productos, con stock (ITEM_PRODUCTO); si es de servicios, con un registro en SERVICIO.
/// Que un usuario suspendido no pueda publicar lo valida el trigger TRG_BLOQUEAR_SUSPENDIDOS.
/// </summary>
public class PublicacionService(TodoMartContext db) : IPublicacionService
{
    private static IQueryable<PublicacionDto> AProyeccion(IQueryable<Publicacion> q) => q.Select(p => new PublicacionDto
    {
        Id = p.PublicacionId,
        Nombre = p.Nombre,
        Descripcion = p.Descripcion,
        Condicion = p.Condicion,
        Estado = p.Estado,
        MotivoModeracion = p.MotivoModeracion,
        EdadMinima = p.EdadMinima,
        Fecha = p.Fecha,
        CategoriaId = p.CategoriaId,
        Categoria = p.Categoria.Nombre,
        Tipo = p.Categoria.Tipo == "S" ? "Servicio" : "Producto",
        Precio = p.Items.Where(i => i.Estado != "Eliminado").OrderBy(i => i.ItemId).Select(i => i.Precio).FirstOrDefault(),
        Stock = p.Items.Where(i => i.Estado != "Eliminado").OrderBy(i => i.ItemId).Select(i => i.Producto != null ? (int?)i.Producto.Stock : null).FirstOrDefault(),
        Variantes = p.Items.Count(i => i.Estado != "Eliminado"),
        Imagen = p.Imagenes.OrderBy(im => im.Orden).Select(im => im.Url).FirstOrDefault(),
        VendedorRut = p.UsuarioId,
        Vendedor = p.Usuario.Nombre + " " + p.Usuario.Apellido,
    });

    public async Task<PaginaDto<PublicacionDto>> CatalogoAsync(string? buscar, int? categoriaId, int pagina, int tamano)
    {
        pagina = Math.Max(1, pagina);
        tamano = Math.Clamp(tamano, 1, 100);

        var q = db.Publicaciones.Where(p => p.Estado == "Activo");
        if (categoriaId is not null) q = q.Where(p => p.CategoriaId == categoriaId || p.Categoria.CategoriaPadreId == categoriaId);
        if (!string.IsNullOrWhiteSpace(buscar))
        {
            var patron = $"%{buscar.Trim()}%";
            q = q.Where(p => EF.Functions.ILike(p.Nombre, patron) || EF.Functions.ILike(p.Descripcion ?? "", patron));
        }

        return new PaginaDto<PublicacionDto>
        {
            Total = await q.CountAsync(),
            Pagina = pagina,
            Tamano = tamano,
            Items = await AProyeccion(q.OrderByDescending(p => p.Fecha).ThenByDescending(p => p.PublicacionId))
                .Skip((pagina - 1) * tamano).Take(tamano).ToListAsync(),
        };
    }

    public async Task<List<PublicacionDto>> MiasAsync(string run) =>
        await Completar(await AProyeccion(db.Publicaciones
                .Where(p => p.UsuarioId == run && p.Estado != "Eliminado")
                .OrderByDescending(p => p.PublicacionId))
            .ToListAsync());

    /// <summary>Agrega a cada publicación sus ítems activos (con características) y sus relacionadas.</summary>
    private async Task<List<PublicacionDto>> Completar(List<PublicacionDto> lista)
    {
        if (lista.Count == 0) return lista;
        var ids = lista.Select(p => p.Id).ToList();
        var items = await db.Items.Where(i => ids.Contains(i.PublicacionId) && i.Estado != "Eliminado").OrderBy(i => i.ItemId)
            .Select(i => new { i.PublicacionId, i.ItemId, i.Precio, Stock = i.Producto != null ? (int?)i.Producto.Stock : null, i.Caracteristicas })
            .ToListAsync();
        var relacionadas = await db.Database.SqlQueryRaw<Relacion>(
            "SELECT DISTINCT publicacion_principal_id AS \"Principal\", publicacion_relacionada_id AS \"Relacionada\" FROM publicaciones_relacionadas WHERE publicacion_principal_id = ANY(@p0)",
            ids.ToArray()).ToListAsync();
        foreach (var p in lista)
        {
            p.Items = items.Where(i => i.PublicacionId == p.Id)
                .Select(i => new ItemPublicacionDto { ItemId = i.ItemId, Precio = i.Precio, Stock = i.Stock, Caracteristicas = LeerJson(i.Caracteristicas) })
                .ToList();
            p.Relacionadas = relacionadas.Where(r => r.Principal == p.Id).Select(r => r.Relacionada).ToList();
        }
        return lista;
    }

    private class Relacion
    {
        public int Principal { get; set; }
        public int Relacionada { get; set; }
    }

    private static Dictionary<string, string> LeerJson(string json)
    {
        try
        {
            using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(json) ? "{}" : json);
            return doc.RootElement.EnumerateObject().ToDictionary(x => x.Name, x => x.Value.ValueKind == JsonValueKind.String ? x.Value.GetString()! : x.Value.ToString());
        }
        catch (JsonException) { return new(); }
    }

    private static string Json(Dictionary<string, string>? datos) =>
        JsonSerializer.Serialize((datos ?? new()).Where(kv => !string.IsNullOrWhiteSpace(kv.Value))
            .ToDictionary(kv => kv.Key.Trim(), kv => kv.Value.Trim()));

    /// <summary>
    /// Guarda características, variantes y relacionadas. Con variantes, cada una es un ITEM (las comunes se copian a cada una);
    /// sin variantes queda un solo ítem. Los ítems que salen se dan de baja (Eliminado), porque los pedidos antiguos los referencian.
    /// </summary>
    private async Task GuardarDetalle(Publicacion p, bool esProducto, PublicacionCrearDto dto)
    {
        if (dto.Caracteristicas is null && dto.Variantes is null && dto.Relacionadas is null) return;
        var comunes = dto.Caracteristicas ?? LeerJson((await db.Items.Where(i => i.PublicacionId == p.PublicacionId).OrderBy(i => i.ItemId).Select(i => i.Caracteristicas).FirstOrDefaultAsync()) ?? "{}");

        var actuales = await db.Items.Include(i => i.Producto).Include(i => i.Servicio)
            .Where(i => i.PublicacionId == p.PublicacionId && i.Estado != "Eliminado").OrderBy(i => i.ItemId).ToListAsync();

        // Sin variantes (o sin cambiarlas) queda un solo ítem; con variantes, uno por variante
        var deseados = dto.Variantes is { Count: > 0 }
            ? dto.Variantes.Select(v => (v.ItemId, v.Precio, v.Stock, Datos: comunes.Concat(v.Caracteristicas ?? new()).GroupBy(kv => kv.Key).ToDictionary(g => g.Key, g => g.Last().Value))).ToList()
            : new() { (actuales.FirstOrDefault()?.ItemId, dto.Precio, dto.Stock, Datos: comunes) };

        // Cada variante usa su ítem; las nuevas reutilizan ítems libres antes de crear otros
        var referidos = deseados.Where(d => d.ItemId is not null).Select(d => d.ItemId!.Value).ToHashSet();
        var libres = new Queue<Item>(actuales.Where(i => !referidos.Contains(i.ItemId)));
        var usados = new HashSet<int>();
        foreach (var (itemId, precio, stock, datos) in deseados)
        {
            var item = actuales.FirstOrDefault(i => i.ItemId == itemId) ?? (libres.Count > 0 ? libres.Dequeue() : null);
            if (item is null)
            {
                item = new Item { PublicacionId = p.PublicacionId, Estado = "Activo" };
                if (esProducto) item.Producto = new ItemProducto(); else item.Servicio = new Servicio();
                db.Items.Add(item);
            }
            else usados.Add(item.ItemId);
            item.Precio = precio;
            item.Caracteristicas = Json(datos);
            if (item.Producto is not null) item.Producto.Stock = stock;
        }
        if (dto.Variantes is not null)
            foreach (var sobrante in actuales.Where(i => !usados.Contains(i.ItemId))) sobrante.Estado = "Eliminado";
        await db.SaveChangesAsync();

        if (dto.Relacionadas is not null)
        {
            await db.Database.ExecuteSqlAsync($"DELETE FROM publicaciones_relacionadas WHERE publicacion_principal_id = {p.PublicacionId}");
            foreach (var rel in dto.Relacionadas.Distinct().Where(r => r != p.PublicacionId))
                await db.Database.ExecuteSqlAsync($"""
                    INSERT INTO publicaciones_relacionadas (publicacion_principal_id, publicacion_relacionada_id)
                    SELECT {p.PublicacionId}, x.publicacion_id FROM publicacion x
                    WHERE x.publicacion_id = {rel} AND x.usuario_id = {p.UsuarioId} AND x.estado <> 'Eliminado'
                    """);
        }
    }

    /// <summary>Cualquiera ve una publicación activa; el dueño y el administrador la ven en cualquier estado (salvo eliminada).</summary>
    public async Task<PublicacionDto> ObtenerAsync(int id, string? run, bool esAdmin)
    {
        var p = await AProyeccion(db.Publicaciones.Where(x => x.PublicacionId == id && x.Estado != "Eliminado"))
                    .FirstOrDefaultAsync();
        if (p is null || (p.Estado != "Activo" && !esAdmin && p.VendedorRut != run))
            throw ApiException.NoEncontrado("La publicación no existe");
        return (await Completar(new() { p }))[0];
    }

    public async Task<PublicacionDto> CrearAsync(string run, PublicacionCrearDto dto)
    {
        var categoria = await db.Categorias.FindAsync(dto.CategoriaId)
                        ?? throw ApiException.Invalido("La categoría no existe");

        var item = new Item { Precio = dto.Precio, Caracteristicas = "{}", Estado = "Activo" };
        if (categoria.Tipo == "P") item.Producto = new ItemProducto { Stock = dto.Stock };
        else item.Servicio = new Servicio();

        var p = new Publicacion
        {
            UsuarioId = run,
            Fecha = DateOnly.FromDateTime(DateTime.Now),
            Estado = "Activo",
        };
        Copiar(dto, p);
        p.Items.Add(item);

        item.Caracteristicas = Json(dto.Caracteristicas);
        db.Publicaciones.Add(p);
        await using var tx = await db.Database.BeginTransactionAsync();
        await db.SaveChangesAsync();   // PUBLICACION + ITEM + ITEM_PRODUCTO/SERVICIO
        await GuardarDetalle(p, categoria.Tipo == "P", dto);
        await tx.CommitAsync();
        return await ObtenerAsync(p.PublicacionId, run, false);
    }

    public async Task<PublicacionDto> ActualizarAsync(string run, int id, PublicacionEditarDto dto)
    {
        var p = await Propia(run, id);

        if (p.Estado == "Suspendido")
            throw ApiException.Prohibido($"La publicación está suspendida por moderación: {p.MotivoModeracion}");

        var categoria = await db.Categorias.FindAsync(dto.CategoriaId)
                        ?? throw ApiException.Invalido("La categoría no existe");
        var categoriaActual = await db.Categorias.FindAsync(p.CategoriaId);
        if (categoria.Tipo != categoriaActual!.Tipo)
            throw ApiException.Invalido("No se puede cambiar un producto a una categoría de servicios (ni al revés)");

        Copiar(dto, p);
        p.Estado = dto.Estado;

        await using var tx = await db.Database.BeginTransactionAsync();
        if (dto.Caracteristicas is null && dto.Variantes is null)
        {
            var item = await db.Items.Include(i => i.Producto)
                .Where(i => i.PublicacionId == id && i.Estado != "Eliminado").OrderBy(i => i.ItemId).FirstOrDefaultAsync();
            if (item is not null)
            {
                item.Precio = dto.Precio;
                if (item.Producto is not null) item.Producto.Stock = dto.Stock;
            }
        }
        await db.SaveChangesAsync();
        await GuardarDetalle(p, categoria.Tipo == "P", dto);
        await tx.CommitAsync();
        return await ObtenerAsync(id, run, false);
    }

    /// <summary>Baja lógica: los pedidos antiguos siguen apuntando a sus ítems.</summary>
    public async Task EliminarAsync(string run, int id)
    {
        var p = await Propia(run, id);
        await using var tx = await db.Database.BeginTransactionAsync();
        p.Estado = "Eliminado";
        await db.SaveChangesAsync();
        await db.Items.Where(i => i.PublicacionId == id)
            .ExecuteUpdateAsync(s => s.SetProperty(i => i.Estado, "Eliminado"));
        await tx.CommitAsync();
    }

    private async Task<Publicacion> Propia(string run, int id)
    {
        var p = await db.Publicaciones.FirstOrDefaultAsync(x => x.PublicacionId == id && x.Estado != "Eliminado")
                ?? throw ApiException.NoEncontrado("La publicación no existe");
        if (p.UsuarioId != run) throw ApiException.Prohibido("Solo puedes modificar tus propias publicaciones");
        return p;
    }

    private static void Copiar(PublicacionCrearDto dto, Publicacion p)
    {
        p.Nombre = dto.Nombre.Trim();
        p.Descripcion = string.IsNullOrWhiteSpace(dto.Descripcion) ? null : dto.Descripcion.Trim();
        p.Condicion = dto.Condicion;
        p.CategoriaId = dto.CategoriaId;
        p.EdadMinima = dto.EdadMinima;
    }
}
