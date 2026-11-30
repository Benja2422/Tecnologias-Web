namespace backend.Models;

/// <summary>Tabla DIRECCION. Se da de baja con Estado = 'Eliminado' (no se borra porque los pedidos la referencian).</summary>
public class Direccion
{
    public int DireccionId { get; set; }
    public string Calle { get; set; } = null!;
    public string Estado { get; set; } = "Activo";
    public int Numero { get; set; }
    public int ComunaId { get; set; }
    public string? UsuarioId { get; set; }
    public string? EmpresaId { get; set; }
    public string? Depto { get; set; }
    public string? Sector { get; set; }
    public string? Referencia { get; set; }
    public string? Etiqueta { get; set; }
    public bool EsPrincipal { get; set; }

    public Comuna Comuna { get; set; } = null!;
    public Usuario? Usuario { get; set; }
}
