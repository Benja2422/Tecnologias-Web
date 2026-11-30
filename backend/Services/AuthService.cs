using backend.Data;
using backend.DTOs;
using backend.Helpers;
using backend.Models;
using Microsoft.EntityFrameworkCore;

namespace backend.Services;

public interface IAuthService
{
    Task<LoginResponse> LoginAsync(LoginRequest req);
    Task<LoginResponse> RegistrarAsync(RegistroRequest req);
}

public class AuthService(TodoMartContext db, ITokenService tokens) : IAuthService
{
    public async Task<LoginResponse> LoginAsync(LoginRequest req)
    {
        var run = Rut.Normalizar(req.Rut);
        var usuario = await db.Usuarios.AsNoTracking().FirstOrDefaultAsync(u => u.Run == run);

        if (!PasswordHasher.Verificar(req.Contrasena, usuario?.Contrasena))
            throw new ApiException(StatusCodes.Status401Unauthorized, "RUT o contraseña incorrectos");

        if (usuario!.Estado == "Suspendido")
            throw ApiException.Prohibido($"Tu cuenta está suspendida: {usuario.MotivoSuspension}");

        return CrearRespuesta(usuario);
    }

    /// <summary>
    /// Crea el usuario, su correo, su teléfono y su primera dirección.
    /// SaveChanges los inserta en una sola transacción: si algo falla (por ejemplo un trigger), no queda nada a medias.
    /// </summary>
    public async Task<LoginResponse> RegistrarAsync(RegistroRequest req)
    {
        var run = Rut.Normalizar(req.Rut);
        var nacimiento = req.FechaNacimiento!.Value;
        var hoy = DateOnly.FromDateTime(DateTime.Today);
        if (nacimiento.AddYears(18) > hoy) throw ApiException.Invalido("Debes ser mayor de 18 años");
        if (nacimiento < new DateOnly(1940, 1, 1)) throw ApiException.Invalido("La fecha de nacimiento no es válida");

        if (await db.Usuarios.AnyAsync(u => u.Run == run)) throw ApiException.Conflicto("El RUT ya está registrado");
        var correo = req.Correo.Trim().ToLowerInvariant();
        if (await db.Correos.AnyAsync(c => c.Direccion == correo)) throw ApiException.Conflicto("El correo ya está registrado");
        var telefono = int.Parse(req.Telefono);
        if (await db.Telefonos.AnyAsync(t => t.Numero == telefono)) throw ApiException.Conflicto("El teléfono ya está registrado");
        var d = req.Direccion!;
        if (!await db.Comunas.AnyAsync(c => c.Id == d.ComunaId)) throw ApiException.Invalido("La comuna no existe");

        var usuario = new Usuario
        {
            Run = run,
            Tipo = req.QuiereVender ? "V" : "C",
            Nombre = req.Nombre.Trim(),
            Apellido = req.Apellido.Trim(),
            FechaNacimiento = nacimiento,
            Contrasena = PasswordHasher.Hash(req.Contrasena),   // solo se guarda el hash bcrypt
            Estado = "Activo",
        };
        usuario.Correos.Add(new Correo { Direccion = correo, EsPrincipal = true });
        usuario.Telefonos.Add(new Telefono { Numero = telefono, EsPrincipal = true });
        usuario.Direcciones.Add(new Direccion
        {
            Calle = d.Calle.Trim(), Numero = d.Numero, ComunaId = d.ComunaId,
            Depto = Limpiar(d.Depto), Sector = Limpiar(d.Sector), Referencia = Limpiar(d.Referencia),
            Etiqueta = Limpiar(d.Etiqueta) ?? "Casa", Estado = "Activo", EsPrincipal = true,
        });

        db.Usuarios.Add(usuario);
        await db.SaveChangesAsync();

        return CrearRespuesta(usuario);
    }

    private LoginResponse CrearRespuesta(Usuario u)
    {
        var (token, expira) = tokens.Generar(u);
        return new LoginResponse
        {
            Token = token,
            ExpiraEn = expira,
            Usuario = new UsuarioSesionDto { Rut = u.Run, Nombre = u.Nombre, Apellido = u.Apellido, Rol = Roles.DesdeTipo(u.Tipo) },
        };
    }

    private static string? Limpiar(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
}
