using backend.Data;
using backend.DTOs;
using backend.Helpers;
using Microsoft.EntityFrameworkCore;

namespace backend.Services;

public interface IFavoritoService
{
    Task<List<ItemCatalogoDto>> ListarAsync(string run);
    Task AgregarAsync(string run, int itemId);
    Task QuitarAsync(string run, int itemId);
}

/// <summary>Lista de deseos (USUARIO_FAVORITOS): guarda ítems; se muestran como tarjetas del catálogo.</summary>
public class FavoritoService(TodoMartContext db, ICatalogoService catalogo) : IFavoritoService
{
    public async Task<List<ItemCatalogoDto>> ListarAsync(string run)
    {
        var favs = await db.Database.SqlQuery<FavFila>($"""
            SELECT f.item_id AS "ItemId", i.publicacion_id AS "PublicacionId"
            FROM usuario_favoritos f JOIN item i ON i.item_id = f.item_id
            WHERE f.usuario_id = {run}
            """).ToListAsync();
        if (favs.Count == 0) return new();
        var tarjetas = await catalogo.ListarAsync(null, null, null, favs.Select(f => f.PublicacionId).Distinct().ToArray());
        // La tarjeta lleva el ítem marcado como favorito (puede ser una variante distinta de la principal)
        return favs.Select(f =>
        {
            var t = tarjetas.FirstOrDefault(x => x.Id == f.PublicacionId);
            if (t is null) return null;
            return new ItemCatalogoDto
            {
                Id = t.Id, Nombre = t.Nombre, Tipo = t.Tipo, CategoriaId = t.CategoriaId, Precio = t.Precio, PrecioLista = t.PrecioLista,
                Calificacion = t.Calificacion, Resenas = t.Resenas, Imagen = t.Imagen, VendedorRut = t.VendedorRut, Vendedor = t.Vendedor,
                Stock = t.Stock, ItemId = f.ItemId, EdadMinima = t.EdadMinima, Fecha = t.Fecha,
            };
        }).Where(x => x is not null).Select(x => x!).ToList();
    }

    public async Task AgregarAsync(string run, int itemId)
    {
        if (!await db.Items.AnyAsync(i => i.ItemId == itemId && i.Estado == "Activo")) throw ApiException.NoEncontrado("El producto no existe");
        await db.Database.ExecuteSqlAsync($"""
            INSERT INTO usuario_favoritos (usuario_id, item_id) VALUES ({run}, {itemId}) ON CONFLICT DO NOTHING
            """);
    }

    public async Task QuitarAsync(string run, int itemId) =>
        await db.Database.ExecuteSqlAsync($"DELETE FROM usuario_favoritos WHERE usuario_id = {run} AND item_id = {itemId}");

    private class FavFila
    {
        public int ItemId { get; set; }
        public int PublicacionId { get; set; }
    }
}
