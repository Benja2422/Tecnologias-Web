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
        Precio = p.Items.OrderBy(i => i.ItemId).Select(i => i.Precio).FirstOrDefault(),
        Stock = p.Items.OrderBy(i => i.ItemId).Select(i => i.Producto != null ? (int?)i.Producto.Stock : null).FirstOrDefault(),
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

    public Task<List<PublicacionDto>> MiasAsync(string run) =>
        AProyeccion(db.Publicaciones
                .Where(p => p.UsuarioId == run && p.Estado != "Eliminado")
                .OrderByDescending(p => p.PublicacionId))
            .ToListAsync();

    /// <summary>Cualquiera ve una publicación activa; el dueño y el administrador la ven en cualquier estado (salvo eliminada).</summary>
    public async Task<PublicacionDto> ObtenerAsync(int id, string? run, bool esAdmin)
    {
        var p = await AProyeccion(db.Publicaciones.Where(x => x.PublicacionId == id && x.Estado != "Eliminado"))
                    .FirstOrDefaultAsync();
        if (p is null || (p.Estado != "Activo" && !esAdmin && p.VendedorRut != run))
            throw ApiException.NoEncontrado("La publicación no existe");
        return p;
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

        db.Publicaciones.Add(p);
        await db.SaveChangesAsync();   // PUBLICACION + ITEM + ITEM_PRODUCTO/SERVICIO en una transacción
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

        var item = await db.Items.Include(i => i.Producto)
            .Where(i => i.PublicacionId == id).OrderBy(i => i.ItemId).FirstOrDefaultAsync();
        if (item is not null)
        {
            item.Precio = dto.Precio;
            if (item.Producto is not null) item.Producto.Stock = dto.Stock;
        }

        await db.SaveChangesAsync();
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
