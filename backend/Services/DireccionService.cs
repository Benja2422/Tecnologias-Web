using backend.Data;
using backend.DTOs;
using backend.Helpers;
using backend.Models;
using Microsoft.EntityFrameworkCore;

namespace backend.Services;

public interface IDireccionService
{
    Task<List<DireccionDto>> ListarAsync(string run);
    Task<DireccionDto> ObtenerAsync(string run, int id);
    Task<DireccionDto> CrearAsync(string run, DireccionGuardarDto dto);
    Task<DireccionDto> ActualizarAsync(string run, int id, DireccionGuardarDto dto);
    Task EliminarAsync(string run, int id);
    Task<List<ComunaDto>> ComunasAsync(int? regionId);
}

/// <summary>
/// Direcciones de despacho del usuario autenticado. Cada usuario solo ve y modifica las suyas.
/// Las reglas de "una sola principal" y "no borrar la última dirección" las aplican los triggers
/// TRG_CONTACTO_PRINCIPAL, TRG_REASIGNAR_PRINCIPAL y TRG_ULTIMA_DIRECCION.
/// </summary>
public class DireccionService(TodoMartContext db) : IDireccionService
{
    private IQueryable<Direccion> Activas(string run) =>
        db.Direcciones.Where(d => d.UsuarioId == run && d.Estado == "Activo");

    private static IQueryable<DireccionDto> AProyeccion(IQueryable<Direccion> q) => q.Select(d => new DireccionDto
    {
        Id = d.DireccionId,
        Calle = d.Calle,
        Numero = d.Numero,
        Depto = d.Depto,
        Sector = d.Sector,
        Referencia = d.Referencia,
        Etiqueta = d.Etiqueta,
        EsPrincipal = d.EsPrincipal,
        ComunaId = d.ComunaId,
        Comuna = d.Comuna.Nombre,
        Region = d.Comuna.Provincia.Region.Nombre,
    });

    public Task<List<DireccionDto>> ListarAsync(string run) =>
        AProyeccion(Activas(run).OrderByDescending(d => d.EsPrincipal).ThenBy(d => d.DireccionId)).ToListAsync();

    public async Task<DireccionDto> ObtenerAsync(string run, int id) =>
        await AProyeccion(Activas(run).Where(d => d.DireccionId == id)).FirstOrDefaultAsync()
        ?? throw ApiException.NoEncontrado("La dirección no existe");

    public async Task<DireccionDto> CrearAsync(string run, DireccionGuardarDto dto)
    {
        await ValidarComuna(dto.ComunaId);
        var d = new Direccion { UsuarioId = run, Estado = "Activo" };
        Copiar(dto, d);
        db.Direcciones.Add(d);
        await db.SaveChangesAsync();
        return await ObtenerAsync(run, d.DireccionId);
    }

    public async Task<DireccionDto> ActualizarAsync(string run, int id, DireccionGuardarDto dto)
    {
        var d = await Activas(run).FirstOrDefaultAsync(x => x.DireccionId == id)
                ?? throw ApiException.NoEncontrado("La dirección no existe");
        await ValidarComuna(dto.ComunaId);

        // La única dirección principal no se puede "desmarcar": siempre debe haber una principal.
        if (d.EsPrincipal && !dto.EsPrincipal)
            throw ApiException.Invalido("Para cambiar la dirección principal, marca otra dirección como principal");

        Copiar(dto, d);
        await db.SaveChangesAsync();
        return await ObtenerAsync(run, id);
    }

    /// <summary>Baja lógica: los pedidos antiguos siguen apuntando a la dirección.</summary>
    public async Task EliminarAsync(string run, int id)
    {
        var d = await Activas(run).FirstOrDefaultAsync(x => x.DireccionId == id)
                ?? throw ApiException.NoEncontrado("La dirección no existe");
        d.Estado = "Eliminado";
        d.EsPrincipal = false;     // si era la principal, el trigger asigna otra
        await db.SaveChangesAsync();
    }

    public Task<List<ComunaDto>> ComunasAsync(int? regionId) =>
        db.Comunas
            .Where(c => regionId == null || c.Provincia.RegionId == regionId)
            .OrderBy(c => c.Nombre)
            .Select(c => new ComunaDto
            {
                Id = c.Id,
                Nombre = c.Nombre,
                Provincia = c.Provincia.Nombre,
                RegionId = c.Provincia.RegionId,
                Region = c.Provincia.Region.Nombre,
            })
            .ToListAsync();

    private async Task ValidarComuna(int comunaId)
    {
        if (!await db.Comunas.AnyAsync(c => c.Id == comunaId)) throw ApiException.Invalido("La comuna no existe");
    }

    private static void Copiar(DireccionGuardarDto dto, Direccion d)
    {
        d.Calle = dto.Calle.Trim();
        d.Numero = dto.Numero;
        d.ComunaId = dto.ComunaId;
        d.Depto = Vacio(dto.Depto);
        d.Sector = Vacio(dto.Sector);
        d.Referencia = Vacio(dto.Referencia);
        d.Etiqueta = Vacio(dto.Etiqueta);
        d.EsPrincipal = dto.EsPrincipal;
    }

    private static string? Vacio(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
}
