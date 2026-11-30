using backend.Data;
using backend.DTOs;
using backend.Helpers;
using backend.Models;
using Microsoft.EntityFrameworkCore;

namespace backend.Services;

public interface ICategoriaService
{
    Task<List<CategoriaDto>> ListarAsync(string? tipo);
    Task<CategoriaDto> ObtenerAsync(int id);
    Task<CategoriaDto> CrearAsync(CategoriaGuardarDto dto);
    Task<CategoriaDto> ActualizarAsync(int id, CategoriaGuardarDto dto);
    Task EliminarAsync(int id);
}

/// <summary>Categorías de productos y servicios (administradas por el Admin).</summary>
public class CategoriaService(TodoMartContext db) : ICategoriaService
{
    private static string TipoTexto(string t) => t == "S" ? "Servicio" : "Producto";
    private static string TipoCodigo(string t) => t == "Servicio" ? "S" : "P";

    private IQueryable<CategoriaDto> Consulta() => db.Categorias.Select(c => new CategoriaDto
    {
        Id = c.CategoriaId,
        Nombre = c.Nombre,
        Tipo = c.Tipo == "S" ? "Servicio" : "Producto",
        CategoriaPadreId = c.CategoriaPadreId,
        CategoriaPadre = c.CategoriaPadre != null ? c.CategoriaPadre.Nombre : null,
        Subcategorias = c.Subcategorias.Count,
        Publicaciones = c.Publicaciones.Count(p => p.Estado != "Eliminado"),
    });

    public Task<List<CategoriaDto>> ListarAsync(string? tipo)
    {
        var q = Consulta();
        if (!string.IsNullOrWhiteSpace(tipo)) q = q.Where(c => c.Tipo == tipo);
        return q.OrderBy(c => c.Tipo).ThenBy(c => c.Nombre).ToListAsync();
    }

    public async Task<CategoriaDto> ObtenerAsync(int id) =>
        await Consulta().FirstOrDefaultAsync(c => c.Id == id)
        ?? throw ApiException.NoEncontrado("La categoría no existe");

    public async Task<CategoriaDto> CrearAsync(CategoriaGuardarDto dto)
    {
        var c = new Categoria();
        await Aplicar(c, dto);
        db.Categorias.Add(c);
        await db.SaveChangesAsync();
        return await ObtenerAsync(c.CategoriaId);
    }

    public async Task<CategoriaDto> ActualizarAsync(int id, CategoriaGuardarDto dto)
    {
        var c = await db.Categorias.FindAsync(id) ?? throw ApiException.NoEncontrado("La categoría no existe");

        var tipoNuevo = TipoCodigo(dto.Tipo);
        if (tipoNuevo != c.Tipo && await db.Publicaciones.AnyAsync(p => p.CategoriaId == id))
            throw ApiException.Conflicto("No se puede cambiar el tipo: la categoría ya tiene publicaciones");

        await Aplicar(c, dto);
        await db.SaveChangesAsync();
        return await ObtenerAsync(id);
    }

    public async Task EliminarAsync(int id)
    {
        var c = await db.Categorias.FindAsync(id) ?? throw ApiException.NoEncontrado("La categoría no existe");
        if (await db.Categorias.AnyAsync(x => x.CategoriaPadreId == id))
            throw ApiException.Conflicto("No se puede eliminar: la categoría tiene subcategorías");
        if (await db.Publicaciones.AnyAsync(p => p.CategoriaId == id))
            throw ApiException.Conflicto("No se puede eliminar: la categoría tiene publicaciones registradas (incluso dadas de baja)");

        db.Categorias.Remove(c);
        await db.SaveChangesAsync();
    }

    private async Task Aplicar(Categoria c, CategoriaGuardarDto dto)
    {
        var nombre = dto.Nombre.Trim();
        var tipo = TipoCodigo(dto.Tipo);

        if (await db.Categorias.AnyAsync(x => x.CategoriaId != c.CategoriaId && x.Tipo == tipo
                                              && x.Nombre.ToLower() == nombre.ToLower()))
            throw ApiException.Conflicto($"Ya existe una categoría de {TipoTexto(tipo).ToLower()}s llamada \"{nombre}\"");

        if (dto.CategoriaPadreId is int padreId)
        {
            var padre = await db.Categorias.FindAsync(padreId)
                        ?? throw ApiException.Invalido("La categoría padre no existe");
            if (padre.Tipo != tipo)
                throw ApiException.Invalido("La categoría padre debe ser del mismo tipo");
            if (c.CategoriaId != 0 && await EsDescendiente(padreId, c.CategoriaId))
                throw ApiException.Invalido("Una categoría no puede ser padre de sí misma ni de sus ancestros");
        }

        c.Nombre = nombre;
        c.Tipo = tipo;
        c.CategoriaPadreId = dto.CategoriaPadreId;
    }

    /// <summary>true si "candidata" es la misma categoría "id" o está debajo de ella (evita ciclos).</summary>
    private async Task<bool> EsDescendiente(int candidata, int id)
    {
        int? actual = candidata;
        for (var i = 0; actual is not null && i < 50; i++)
        {
            if (actual == id) return true;
            actual = await db.Categorias.Where(x => x.CategoriaId == actual).Select(x => x.CategoriaPadreId).FirstOrDefaultAsync();
        }
        return false;
    }
}
