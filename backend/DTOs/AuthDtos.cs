using System.ComponentModel.DataAnnotations;
using backend.Helpers;

namespace backend.DTOs;

public class LoginRequest
{
    [Required(ErrorMessage = "Ingresa tu RUT")]
    public string Rut { get; set; } = "";

    [Required(ErrorMessage = "Ingresa tu contraseña")]
    public string Contrasena { get; set; } = "";
}

public class RegistroRequest
{
    [Required(ErrorMessage = "Ingresa tu RUT"), Rut]
    public string Rut { get; set; } = "";

    [Required(ErrorMessage = "Ingresa tu nombre"), MaxLength(40, ErrorMessage = "El nombre admite hasta 40 caracteres")]
    [RegularExpression(@"^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]+$", ErrorMessage = "El nombre solo admite letras")]
    public string Nombre { get; set; } = "";

    [Required(ErrorMessage = "Ingresa tu apellido"), MaxLength(40, ErrorMessage = "El apellido admite hasta 40 caracteres")]
    [RegularExpression(@"^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]+$", ErrorMessage = "El apellido solo admite letras")]
    public string Apellido { get; set; } = "";

    /// <summary>Formato AAAA-MM-DD. Debe ser mayor de 18 años.</summary>
    [Required(ErrorMessage = "Ingresa tu fecha de nacimiento")]
    public DateOnly? FechaNacimiento { get; set; }

    [Required(ErrorMessage = "Ingresa un correo"), EmailAddress(ErrorMessage = "Ingresa un correo válido")]
    [MaxLength(128, ErrorMessage = "El correo admite hasta 128 caracteres")]
    public string Correo { get; set; } = "";

    /// <summary>Celular chileno de 9 dígitos sin +56 (ej. 912345678).</summary>
    [Required(ErrorMessage = "Ingresa un teléfono")]
    [RegularExpression(@"^9\d{8}$", ErrorMessage = "Ingresa un celular chileno válido: 912345678")]
    public string Telefono { get; set; } = "";

    [Required(ErrorMessage = "Ingresa una contraseña")]
    [MinLength(8, ErrorMessage = "Usa al menos 8 caracteres")]
    [MaxLength(72, ErrorMessage = "La contraseña admite hasta 72 caracteres")]
    [RegularExpression(@"^(?=.*[A-Za-z])(?=.*\d).+$", ErrorMessage = "La contraseña debe incluir letras y números")]
    public string Contrasena { get; set; } = "";

    /// <summary>true = cuenta de emprendedor (también puede comprar).</summary>
    public bool QuiereVender { get; set; }

    /// <summary>Primera dirección de despacho (obligatoria para clientes y emprendedores).</summary>
    [Required(ErrorMessage = "Agrega una dirección de despacho")]
    public DireccionGuardarDto? Direccion { get; set; }

    /// <summary>Datos de la empresa (solo emprendedores, opcional).</summary>
    public EmpresaRegistroDto? Empresa { get; set; }
}

public class EmpresaRegistroDto
{
    [Required(ErrorMessage = "Ingresa el RUT de la empresa"), Rut]
    public string Rut { get; set; } = "";

    [Required(ErrorMessage = "Ingresa el nombre de la empresa"), MaxLength(32, ErrorMessage = "El nombre de la empresa admite hasta 32 caracteres")]
    public string Nombre { get; set; } = "";

    [MaxLength(100, ErrorMessage = "El giro admite hasta 100 caracteres")]
    public string? Giro { get; set; }

    [MaxLength(64, ErrorMessage = "La página web admite hasta 64 caracteres")]
    public string? PaginaWeb { get; set; }
}

public class UsuarioSesionDto
{
    public string Rut { get; set; } = "";
    public string Nombre { get; set; } = "";
    public string Apellido { get; set; } = "";
    public string Rol { get; set; } = "";
}

public class LoginResponse
{
    public string Token { get; set; } = "";
    public DateTime ExpiraEn { get; set; }
    public UsuarioSesionDto Usuario { get; set; } = new();
}
