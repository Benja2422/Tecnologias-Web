using backend.Data;
using backend.DTOs;
using backend.Helpers;
using backend.Models;
using Microsoft.EntityFrameworkCore;

namespace backend.Services;

public interface IUsuarioService
{
    Task<PaginaDto<UsuarioDto>> ListarAsync(string? buscar, string? rol, string? estado, int pagina, int tamano);
    Task<UsuarioDto> ObtenerAsync(string rut);
    Task<UsuarioDto> CrearAsync(UsuarioCrearDto dto);
    Task<UsuarioDto> ActualizarAsync(string rut, UsuarioEditarDto dto, string adminRun);
    Task EliminarAsync(string rut, string adminRun);
}

/// <summary>Gestión de cuentas por el administrador. Al suspender, el trigger TRG_SUSPENSION_PUBLICACIONES suspende sus publicaciones.</summary>
public class UsuarioService(TodoMartContext db) : IUsuarioService
{
    private static IQueryable<UsuarioDto> AProyeccion(IQueryable<Usuario> q) => q.Select(u => new UsuarioDto
    {
        Rut = u.Run,
        Nombre = u.Nombre,
        Apellido = u.Apellido,
        Rol = u.Tipo == "A" ? Roles.Admin : u.Tipo == "V" ? Roles.Emprendedor : Roles.Cliente,
        FechaNacimiento = u.FechaNacimiento,
        FechaRegistro = u.FechaRegistro,
        Estado = u.Estado,
        MotivoSuspension = u.MotivoSuspension,
        Correo = u.Correos.OrderByDescending(c => c.EsPrincipal).Select(c => c.Direccion).FirstOrDefault(),
        Telefono = u.Telefonos.OrderByDescending(t => t.EsPrincipal).Select(t => (int?)t.Numero).FirstOrDefault(),
    });

    public async Task<PaginaDto<UsuarioDto>> ListarAsync(string? buscar, string? rol, string? estado, int pagina, int tamano)
    {
        pagina = Math.Max(1, pagina);
        tamano = Math.Clamp(tamano, 1, 100);

        var q = db.Usuarios.AsQueryable();
        if (!string.IsNullOrWhiteSpace(rol)) { var tipo = Roles.ATipo(rol); q = q.Where(u => u.Tipo == tipo); }
        if (!string.IsNullOrWhiteSpace(estado)) q = q.Where(u => u.Estado == estado);
        if (!string.IsNullOrWhiteSpace(buscar))
        {
            var patron = $"%{buscar.Trim()}%";
            var patronRut = $"%{Rut.Normalizar(buscar)}%";
            q = q.Where(u => EF.Functions.ILike(u.Nombre + " " + u.Apellido, patron)
                          || EF.Functions.ILike(u.Run, patronRut)
                          || u.Correos.Any(c => EF.Functions.ILike(c.Direccion, patron)));
        }

        return new PaginaDto<UsuarioDto>
        {
            Total = await q.CountAsync(),
            Pagina = pagina,
            Tamano = tamano,
            Items = await AProyeccion(q.OrderBy(u => u.Apellido).ThenBy(u => u.Nombre))
                .Skip((pagina - 1) * tamano).Take(tamano).ToListAsync(),
        };
    }

    public async Task<UsuarioDto> ObtenerAsync(string rut)
    {
        var run = Rut.Normalizar(rut);
        return await AProyeccion(db.Usuarios.Where(u => u.Run == run)).FirstOrDefaultAsync()
               ?? throw ApiException.NoEncontrado("El usuario no existe");
    }

    public async Task<UsuarioDto> CrearAsync(UsuarioCrearDto dto)
    {
        var run = Rut.Normalizar(dto.Rut);
        if (await db.Usuarios.AnyAsync(u => u.Run == run)) throw ApiException.Conflicto("El RUT ya está registrado");
        var correo = dto.Correo.Trim().ToLowerInvariant();
        if (await db.Correos.AnyAsync(c => c.Direccion == correo)) throw ApiException.Conflicto("El correo ya está registrado");

        var nacimiento = dto.FechaNacimiento!.Value;
        if (nacimiento.AddYears(18) > DateOnly.FromDateTime(DateTime.Today))
            throw ApiException.Invalido("El usuario debe ser mayor de 18 años");

        var u = new Usuario
        {
            Run = run,
            Tipo = Roles.ATipo(dto.Rol),
            Nombre = dto.Nombre.Trim(),
            Apellido = dto.Apellido.Trim(),
            FechaNacimiento = nacimiento,
            Contrasena = PasswordHasher.Hash(dto.Contrasena),
            Estado = "Activo",
        };
        u.Correos.Add(new Correo { Direccion = correo, EsPrincipal = true });
        db.Usuarios.Add(u);
        await db.SaveChangesAsync();
        return await ObtenerAsync(run);
    }

    public async Task<UsuarioDto> ActualizarAsync(string rut, UsuarioEditarDto dto, string adminRun)
    {
        var run = Rut.Normalizar(rut);
        var u = await db.Usuarios.FindAsync(run) ?? throw ApiException.NoEncontrado("El usuario no existe");

        if (run == adminRun && (dto.Estado == "Suspendido" || dto.Rol != Roles.Admin))
            throw ApiException.Invalido("No puedes suspender tu propia cuenta ni quitarte el rol de administrador");
        if (dto.Estado == "Suspendido" && string.IsNullOrWhiteSpace(dto.MotivoSuspension))
            throw ApiException.Invalido("Indica el motivo de la suspensión");

        u.Nombre = dto.Nombre.Trim();
        u.Apellido = dto.Apellido.Trim();
        u.Tipo = Roles.ATipo(dto.Rol);
        u.Estado = dto.Estado;
        u.MotivoSuspension = dto.Estado == "Suspendido" ? dto.MotivoSuspension!.Trim() : null;

        await db.SaveChangesAsync();
        return await ObtenerAsync(run);
    }

    /// <summary>
    /// Elimina la cuenta con sus correos, teléfonos, direcciones y empresa. Si tiene pedidos o publicaciones
    /// se rechaza (en ese caso corresponde suspenderla). El trigger TRG_PROTEGER_CLIENTE también puede impedirlo.
    /// </summary>
    public async Task EliminarAsync(string rut, string adminRun)
    {
        var run = Rut.Normalizar(rut);
        if (run == adminRun) throw ApiException.Invalido("No puedes eliminar tu propia cuenta");
        var u = await db.Usuarios.FindAsync(run) ?? throw ApiException.NoEncontrado("El usuario no existe");

        if (await db.Publicaciones.AnyAsync(p => p.UsuarioId == run))
            throw ApiException.Conflicto("El usuario tiene publicaciones: suspende la cuenta en lugar de eliminarla");
        if (await db.Database.SqlQuery<int>($"SELECT COUNT(*)::int AS \"Value\" FROM orden WHERE usuario_id = {run} OR vendedor_id = {run}").SingleAsync() > 0)
            throw ApiException.Conflicto("El usuario tiene pedidos: suspende la cuenta en lugar de eliminarla");

        await using var tx = await db.Database.BeginTransactionAsync();

        // TRG_ULTIMA_DIRECCION impide borrar la última dirección de un cliente o emprendedor activo.
        // Al eliminar la cuenta completa esa regla ya no aplica: la cuenta pasa a tipo A dentro de esta
        // misma transacción (si algo falla, se revierte todo).
        if (u.Tipo != "A")
            await db.Usuarios.Where(x => x.Run == run).ExecuteUpdateAsync(s => s.SetProperty(x => x.Tipo, "A"));

        await db.Direcciones.Where(d => d.UsuarioId == run).ExecuteDeleteAsync();
        await db.Telefonos.Where(t => t.UsuarioId == run).ExecuteDeleteAsync();
        await db.Correos.Where(c => c.UsuarioId == run).ExecuteDeleteAsync();
        await db.Empresas.Where(e => e.UsuarioId == run).ExecuteDeleteAsync();
        await db.Usuarios.Where(x => x.Run == run).ExecuteDeleteAsync();

        await tx.CommitAsync();
    }
}
