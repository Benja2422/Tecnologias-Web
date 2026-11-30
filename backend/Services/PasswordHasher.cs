namespace backend.Services;

/// <summary>
/// Contraseñas con bcrypt (BCrypt.Net-Next). El hash incluye una sal aleatoria y el costo (2^11 rondas),
/// así dos usuarios con la misma contraseña tienen hashes distintos. La base solo acepta hashes bcrypt.
/// </summary>
public static class PasswordHasher
{
    private const int Costo = 11;

    // Hash de relleno para que el login tarde lo mismo exista o no el usuario (evita adivinar RUTs registrados).
    private static readonly string HashFicticio = BCrypt.Net.BCrypt.HashPassword("no-existe", Costo);

    public static string Hash(string contrasena) => BCrypt.Net.BCrypt.HashPassword(contrasena, Costo);

    public static bool Verificar(string contrasena, string? hash)
    {
        if (hash is null)
        {
            BCrypt.Net.BCrypt.Verify(contrasena, HashFicticio);
            return false;
        }
        return BCrypt.Net.BCrypt.Verify(contrasena, hash);
    }
}
