using System.Security.Claims;

namespace backend.Helpers;

/// <summary>Roles del sistema y su equivalencia con USUARIO.Tipo.</summary>
public static class Roles
{
    public const string Cliente = "Cliente";
    public const string Emprendedor = "Emprendedor";
    public const string Admin = "Admin";

    /// <summary>Quienes pueden comprar y tener direcciones de despacho (el emprendedor también compra).</summary>
    public const string Compradores = Cliente + "," + Emprendedor;

    public static string DesdeTipo(string tipo) => tipo switch
    {
        "A" => Admin,
        "V" => Emprendedor,
        _ => Cliente,
    };

    public static string ATipo(string rol) => rol switch
    {
        Admin => "A",
        Emprendedor => "V",
        _ => "C",
    };

    /// <summary>RUN del usuario autenticado (claim NameIdentifier del JWT).</summary>
    public static string Run(this ClaimsPrincipal user) =>
        user.FindFirstValue(ClaimTypes.NameIdentifier)
        ?? throw new ApiException(StatusCodes.Status401Unauthorized, "Token sin usuario");
}
