using System.ComponentModel.DataAnnotations;

namespace backend.DTOs;

public class ContactoDto
{
    public string Valor { get; set; } = "";
    public bool EsPrincipal { get; set; }
}

public class PerfilDto
{
    public string Rut { get; set; } = "";
    public string Nombre { get; set; } = "";
    public string Apellido { get; set; } = "";
    public DateOnly FechaNacimiento { get; set; }
    public string Rol { get; set; } = "";
    public List<ContactoDto> Correos { get; set; } = new();
    public List<ContactoDto> Telefonos { get; set; } = new();
}

public class PerfilEditarDto
{
    [Required(ErrorMessage = "Ingresa tu nombre"), MaxLength(40, ErrorMessage = "El nombre admite hasta 40 caracteres")]
    [RegularExpression(@"^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]+$", ErrorMessage = "El nombre solo admite letras")]
    public string Nombre { get; set; } = "";

    [Required(ErrorMessage = "Ingresa tu apellido"), MaxLength(40, ErrorMessage = "El apellido admite hasta 40 caracteres")]
    [RegularExpression(@"^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]+$", ErrorMessage = "El apellido solo admite letras")]
    public string Apellido { get; set; } = "";
}

public class CorreoCrearDto
{
    [Required(ErrorMessage = "Ingresa un correo"), EmailAddress(ErrorMessage = "Ingresa un correo válido"), MaxLength(128)]
    public string Correo { get; set; } = "";
    public bool EsPrincipal { get; set; }
}

public class TelefonoCrearDto
{
    /// <summary>9 dígitos sin +56 (ej. 912345678 o 223456789).</summary>
    [Required(ErrorMessage = "Ingresa un teléfono")]
    [RegularExpression(@"^[2-9]\d{8}$", ErrorMessage = "Ingresa un número chileno de 9 dígitos")]
    public string Telefono { get; set; } = "";
    public bool EsPrincipal { get; set; }
}

public class CambioContrasenaDto
{
    [Required(ErrorMessage = "Ingresa tu contraseña actual")]
    public string Actual { get; set; } = "";

    [Required(ErrorMessage = "Ingresa la nueva contraseña")]
    [MinLength(8, ErrorMessage = "Usa al menos 8 caracteres"), MaxLength(72)]
    [RegularExpression(@"^(?=.*[A-Za-z])(?=.*\d).+$", ErrorMessage = "La contraseña debe incluir letras y números")]
    public string Nueva { get; set; } = "";
}
