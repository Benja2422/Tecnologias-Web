namespace backend.Models;

/// <summary>Tabla USUARIO. Tipo: C = cliente, V = emprendedor (vendedor), A = administrador.</summary>
public class Usuario
{
    public string Run { get; set; } = null!;
    public string Tipo { get; set; } = null!;
    public string Nombre { get; set; } = null!;
    public string Apellido { get; set; } = null!;
    public DateOnly FechaNacimiento { get; set; }
    /// <summary>Hash bcrypt ($2a$11$...). Nunca se guarda ni se devuelve la contraseña en texto plano.</summary>
    public string Contrasena { get; set; } = null!;
    public DateOnly FechaRegistro { get; set; }
    public string Estado { get; set; } = "Activo";
    public string? MotivoSuspension { get; set; }

    public ICollection<Correo> Correos { get; set; } = new List<Correo>();
    public ICollection<Telefono> Telefonos { get; set; } = new List<Telefono>();
    public ICollection<Direccion> Direcciones { get; set; } = new List<Direccion>();
    public ICollection<Publicacion> Publicaciones { get; set; } = new List<Publicacion>();
    public ICollection<Empresa> Empresas { get; set; } = new List<Empresa>();
}
