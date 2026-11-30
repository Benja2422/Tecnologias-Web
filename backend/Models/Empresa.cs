namespace backend.Models;

/// <summary>Tabla EMPRESA: la tienda de un emprendedor. Estado: Activa o Suspendida.</summary>
public class Empresa
{
    public string Rut { get; set; } = null!;
    public string Nombre { get; set; } = null!;
    public string? PaginaWeb { get; set; }
    public string? GiroEmpresa { get; set; }
    public string Estado { get; set; } = "Activa";
    public string? MotivoSuspension { get; set; }
    public string UsuarioId { get; set; } = null!;

    public Usuario Usuario { get; set; } = null!;
}
