using backend.Data;
using backend.DTOs;
using backend.Helpers;
using backend.Models;
using Microsoft.EntityFrameworkCore;

namespace backend.Services;

public interface IPerfilService
{
    Task<PerfilDto> ObtenerAsync(string run);
    Task<PerfilDto> ActualizarAsync(string run, PerfilEditarDto dto);
    Task<PerfilDto> AgregarCorreoAsync(string run, CorreoCrearDto dto);
    Task<PerfilDto> PrincipalCorreoAsync(string run, string correo);
    Task<PerfilDto> EliminarCorreoAsync(string run, string correo);
    Task<PerfilDto> AgregarTelefonoAsync(string run, TelefonoCrearDto dto);
    Task<PerfilDto> PrincipalTelefonoAsync(string run, int numero);
    Task<PerfilDto> EliminarTelefonoAsync(string run, int numero);
    Task CambiarContrasenaAsync(string run, CambioContrasenaDto dto);
}

/// <summary>"Mi perfil": datos personales, correos, teléfonos y contraseña del usuario autenticado.</summary>
public class PerfilService(TodoMartContext db) : IPerfilService
{
    public async Task<PerfilDto> ObtenerAsync(string run)
    {
        var u = await db.Usuarios.AsNoTracking().FirstOrDefaultAsync(x => x.Run == run) ?? throw ApiException.NoEncontrado("El usuario no existe");
        return new PerfilDto
        {
            Rut = u.Run, Nombre = u.Nombre, Apellido = u.Apellido, FechaNacimiento = u.FechaNacimiento, Rol = Roles.DesdeTipo(u.Tipo),
            Correos = await db.Correos.Where(c => c.UsuarioId == run).OrderByDescending(c => c.EsPrincipal).ThenBy(c => c.Direccion)
                .Select(c => new ContactoDto { Valor = c.Direccion, EsPrincipal = c.EsPrincipal }).ToListAsync(),
            Telefonos = await db.Telefonos.Where(t => t.UsuarioId == run).OrderByDescending(t => t.EsPrincipal).ThenBy(t => t.Numero)
                .Select(t => new ContactoDto { Valor = t.Numero.ToString(), EsPrincipal = t.EsPrincipal }).ToListAsync(),
        };
    }

    public async Task<PerfilDto> ActualizarAsync(string run, PerfilEditarDto dto)
    {
        var u = await db.Usuarios.FindAsync(run) ?? throw ApiException.NoEncontrado("El usuario no existe");
        u.Nombre = dto.Nombre.Trim();
        u.Apellido = dto.Apellido.Trim();
        await db.SaveChangesAsync();
        return await ObtenerAsync(run);
    }

    // ---------- Correos (TRG_VALIDAR_CORREO valida el formato; TRG_CONTACTO_PRINCIPAL deja uno solo principal) ----------
    public async Task<PerfilDto> AgregarCorreoAsync(string run, CorreoCrearDto dto)
    {
        var correo = dto.Correo.Trim().ToLowerInvariant();
        if (await db.Correos.AnyAsync(c => c.Direccion == correo)) throw ApiException.Conflicto("Ese correo ya está registrado");
        db.Correos.Add(new Correo { Direccion = correo, UsuarioId = run, EsPrincipal = dto.EsPrincipal });
        await db.SaveChangesAsync();
        return await ObtenerAsync(run);
    }

    public async Task<PerfilDto> PrincipalCorreoAsync(string run, string correo)
    {
        var c = await db.Correos.FirstOrDefaultAsync(x => x.Direccion == correo && x.UsuarioId == run) ?? throw ApiException.NoEncontrado("El correo no existe");
        c.EsPrincipal = true;
        await db.SaveChangesAsync();
        return await ObtenerAsync(run);
    }

    public async Task<PerfilDto> EliminarCorreoAsync(string run, string correo)
    {
        var lista = await db.Correos.Where(x => x.UsuarioId == run).ToListAsync();
        var c = lista.FirstOrDefault(x => x.Direccion == correo) ?? throw ApiException.NoEncontrado("El correo no existe");
        if (lista.Count == 1) throw ApiException.Invalido("Debes tener al menos un correo");
        await using var tx = await db.Database.BeginTransactionAsync();
        db.Correos.Remove(c);
        await db.SaveChangesAsync();
        if (c.EsPrincipal)
        {
            lista.First(x => x != c).EsPrincipal = true;
            await db.SaveChangesAsync();
        }
        await tx.CommitAsync();
        return await ObtenerAsync(run);
    }

    // ---------- Teléfonos ----------
    public async Task<PerfilDto> AgregarTelefonoAsync(string run, TelefonoCrearDto dto)
    {
        var numero = int.Parse(dto.Telefono);
        if (await db.Telefonos.AnyAsync(t => t.Numero == numero)) throw ApiException.Conflicto("Ese teléfono ya está registrado");
        db.Telefonos.Add(new Telefono { Numero = numero, UsuarioId = run, EsPrincipal = dto.EsPrincipal });
        await db.SaveChangesAsync();
        return await ObtenerAsync(run);
    }

    public async Task<PerfilDto> PrincipalTelefonoAsync(string run, int numero)
    {
        var t = await db.Telefonos.FirstOrDefaultAsync(x => x.Numero == numero && x.UsuarioId == run) ?? throw ApiException.NoEncontrado("El teléfono no existe");
        t.EsPrincipal = true;
        await db.SaveChangesAsync();
        return await ObtenerAsync(run);
    }

    public async Task<PerfilDto> EliminarTelefonoAsync(string run, int numero)
    {
        var lista = await db.Telefonos.Where(x => x.UsuarioId == run).ToListAsync();
        var t = lista.FirstOrDefault(x => x.Numero == numero) ?? throw ApiException.NoEncontrado("El teléfono no existe");
        if (lista.Count == 1) throw ApiException.Invalido("Debes tener al menos un teléfono");
        await using var tx = await db.Database.BeginTransactionAsync();
        db.Telefonos.Remove(t);
        await db.SaveChangesAsync();
        if (t.EsPrincipal)
        {
            lista.First(x => x != t).EsPrincipal = true;
            await db.SaveChangesAsync();
        }
        await tx.CommitAsync();
        return await ObtenerAsync(run);
    }

    /// <summary>Verifica la contraseña actual con bcrypt y guarda el hash de la nueva.</summary>
    public async Task CambiarContrasenaAsync(string run, CambioContrasenaDto dto)
    {
        var u = await db.Usuarios.FindAsync(run) ?? throw ApiException.NoEncontrado("El usuario no existe");
        if (!PasswordHasher.Verificar(dto.Actual, u.Contrasena)) throw ApiException.Invalido("La contraseña actual no es correcta");
        if (dto.Actual == dto.Nueva) throw ApiException.Invalido("La nueva contraseña debe ser distinta a la actual");
        u.Contrasena = PasswordHasher.Hash(dto.Nueva);
        await db.SaveChangesAsync();
    }
}
