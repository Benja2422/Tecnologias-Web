using System.ComponentModel.DataAnnotations;
using System.Text.RegularExpressions;

namespace backend.Helpers;

/// <summary>Utilidades para el RUT/RUN chileno (formato de la base: 12345678-K, sin puntos).</summary>
public static partial class Rut
{
    [GeneratedRegex(@"^\d{7,8}-[\dK]$")]
    private static partial Regex Formato();

    /// <summary>Quita puntos y espacios y pasa la K a mayúscula: "12.345.678-k" → "12345678-K".</summary>
    public static string Normalizar(string? rut) =>
        (rut ?? string.Empty).Replace(".", "").Replace(" ", "").Trim().ToUpperInvariant();

    public static string CalcularDv(int numero)
    {
        int suma = 0, multiplicador = 2;
        while (numero > 0)
        {
            suma += (numero % 10) * multiplicador;
            numero /= 10;
            multiplicador = multiplicador == 7 ? 2 : multiplicador + 1;
        }
        int resto = 11 - (suma % 11);
        return resto switch { 11 => "0", 10 => "K", _ => resto.ToString() };
    }

    /// <summary>Devuelve null si el RUT es válido, o el mensaje de error.</summary>
    public static string? Error(string? rut)
    {
        var r = Normalizar(rut);
        if (!Formato().IsMatch(r)) return "El RUT debe tener el formato 12345678-9";
        var partes = r.Split('-');
        if (partes[0].Distinct().Count() == 1) return "El RUT no puede tener todos sus dígitos iguales";
        if (CalcularDv(int.Parse(partes[0])) != partes[1]) return "El dígito verificador del RUT no es válido";
        return null;
    }
}

/// <summary>Valida un RUT chileno (formato y dígito verificador). Acepta puntos: se normaliza en el servicio.</summary>
[AttributeUsage(AttributeTargets.Property | AttributeTargets.Parameter)]
public class RutAttribute : ValidationAttribute
{
    protected override ValidationResult? IsValid(object? value, ValidationContext context)
    {
        if (value is null) return ValidationResult.Success;   // [Required] se encarga de los vacíos
        var error = Rut.Error(value as string);
        return error is null ? ValidationResult.Success : new ValidationResult(error, new[] { context.MemberName! });
    }
}
