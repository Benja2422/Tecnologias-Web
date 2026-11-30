using System.ComponentModel.DataAnnotations;
using backend.Helpers;

namespace backend.DTOs;

/// <summary>Usuario creado por un administrador (por ejemplo, otra cuenta de administrador).</summary>
public class UsuarioCrearDto
{
    [Required(ErrorMessage = "Ingresa el RUT"), Rut]
    public string Rut { get; set; } = "";

    [Required(ErrorMessage = "Ingresa el nombre"), MaxLength(40, ErrorMessage = "El nombre admite hasta 40 caracteres")]
    public string Nombre { get; set; } = "";

    [Required(ErrorMessage = "Ingresa el apellido"), MaxLength(40, ErrorMessage = "El apellido admite hasta 40 caracteres")]
    public string Apellido { get; set; } = "";

    [Required(ErrorMessage = "Ingresa la fecha de nacimiento")]
    public DateOnly? FechaNacimiento { get; set; }

    /// <summary>"Cliente", "Emprendedor" o "Admin".</summary>
    [Required(ErrorMessage = "Indica el rol")]
    [RegularExpression("^(Cliente|Emprendedor|Admin)$", ErrorMessage = "El rol debe ser Cliente, Emprendedor o Admin")]
    public string Rol { get; set; } = "";

    [Required(ErrorMessage = "Ingresa un correo"), EmailAddress(ErrorMessage = "Ingresa un correo válido")]
    [MaxLength(128, ErrorMessage = "El correo admite hasta 128 caracteres")]
    public string Correo { get; set; } = "";

    [Required(ErrorMessage = "Ingresa una contraseña")]
    [MinLength(8, ErrorMessage = "Usa al menos 8 caracteres")]
    [MaxLength(72, ErrorMessage = "La contraseña admite hasta 72 caracteres")]
    [RegularExpression(@"^(?=.*[A-Za-z])(?=.*\d).+$", ErrorMessage = "La contraseña debe incluir letras y números")]
    public string Contrasena { get; set; } = "";
}

/// <summary>Edición por el administrador: datos, rol y suspensión.</summary>
public class UsuarioEditarDto
{
    [Required(ErrorMessage = "Ingresa el nombre"), MaxLength(40, ErrorMessage = "El nombre admite hasta 40 caracteres")]
    public string Nombre { get; set; } = "";

    [Required(ErrorMessage = "Ingresa el apellido"), MaxLength(40, ErrorMessage = "El apellido admite hasta 40 caracteres")]
    public string Apellido { get; set; } = "";

    [Required(ErrorMessage = "Indica el rol")]
    [RegularExpression("^(Cliente|Emprendedor|Admin)$", ErrorMessage = "El rol debe ser Cliente, Emprendedor o Admin")]
    public string Rol { get; set; } = "";

    [Required(ErrorMessage = "Indica el estado")]
    [RegularExpression("^(Activo|Suspendido)$", ErrorMessage = "El estado debe ser Activo o Suspendido")]
    public string Estado { get; set; } = "Activo";

    /// <summary>Obligatorio si Estado = Suspendido.</summary>
    [MaxLength(256, ErrorMessage = "El motivo admite hasta 256 caracteres")]
    public string? MotivoSuspension { get; set; }
}

/// <summary>Usuario que devuelve la API (nunca incluye la contraseña).</summary>
public class UsuarioDto
{
    public string Rut { get; set; } = "";
    public string Nombre { get; set; } = "";
    public string Apellido { get; set; } = "";
    public string Rol { get; set; } = "";
    public DateOnly FechaNacimiento { get; set; }
    public DateOnly FechaRegistro { get; set; }
    public string Estado { get; set; } = "";
    public string? MotivoSuspension { get; set; }
    public string? Correo { get; set; }
    public int? Telefono { get; set; }
}

public class PaginaDto<T>
{
    public IReadOnlyList<T> Items { get; set; } = Array.Empty<T>();
    public int Total { get; set; }
    public int Pagina { get; set; }
    public int Tamano { get; set; }
}
