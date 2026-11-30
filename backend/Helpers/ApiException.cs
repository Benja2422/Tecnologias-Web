namespace backend.Helpers;

/// <summary>Error de negocio con su código HTTP. El middleware lo convierte en { "mensaje": "..." }.</summary>
public class ApiException(int status, string mensaje) : Exception(mensaje)
{
    public int Status { get; } = status;

    public static ApiException NoEncontrado(string mensaje) => new(StatusCodes.Status404NotFound, mensaje);
    public static ApiException Invalido(string mensaje) => new(StatusCodes.Status400BadRequest, mensaje);
    public static ApiException Conflicto(string mensaje) => new(StatusCodes.Status409Conflict, mensaje);
    public static ApiException Prohibido(string mensaje) => new(StatusCodes.Status403Forbidden, mensaje);
}
