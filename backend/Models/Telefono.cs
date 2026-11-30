namespace backend.Models;

/// <summary>Tabla TELEFONO. El número se guarda sin +56 (ej. 912345678).</summary>
public class Telefono
{
    public int Numero { get; set; }                  // columna "telefono" (PK)
    public string? UsuarioId { get; set; }
    public string? EmpresaId { get; set; }
    public bool EsPrincipal { get; set; }

    public Usuario? Usuario { get; set; }
}
