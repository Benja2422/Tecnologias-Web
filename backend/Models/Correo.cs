namespace backend.Models;

/// <summary>Tabla CORREO (un usuario o empresa puede tener varios; uno es el principal).</summary>
public class Correo
{
    public string Direccion { get; set; } = null!;   // columna "correo" (PK)
    public string? UsuarioId { get; set; }
    public string? EmpresaId { get; set; }
    public bool EsPrincipal { get; set; }

    public Usuario? Usuario { get; set; }
}
