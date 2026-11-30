using System.ComponentModel.DataAnnotations;

namespace backend.DTOs;

/// <summary>Datos que envía el cliente para crear o editar una dirección.</summary>
public class DireccionGuardarDto
{
    [Required(ErrorMessage = "Ingresa la calle"), MaxLength(64, ErrorMessage = "La calle admite hasta 64 caracteres")]
    public string Calle { get; set; } = "";

    [Range(1, 999999, ErrorMessage = "El número debe estar entre 1 y 999999")]
    public int Numero { get; set; }

    [Range(1, int.MaxValue, ErrorMessage = "Selecciona una comuna")]
    public int ComunaId { get; set; }

    [MaxLength(32, ErrorMessage = "El depto. admite hasta 32 caracteres")]
    public string? Depto { get; set; }

    [MaxLength(64, ErrorMessage = "El sector admite hasta 64 caracteres")]
    public string? Sector { get; set; }

    [MaxLength(128, ErrorMessage = "La referencia admite hasta 128 caracteres")]
    public string? Referencia { get; set; }

    [MaxLength(32, ErrorMessage = "La etiqueta admite hasta 32 caracteres")]
    public string? Etiqueta { get; set; }

    /// <summary>Marcarla como dirección principal (la primera dirección siempre queda como principal).</summary>
    public bool EsPrincipal { get; set; }
}

/// <summary>Dirección que devuelve la API.</summary>
public class DireccionDto
{
    public int Id { get; set; }
    public string Calle { get; set; } = "";
    public int Numero { get; set; }
    public string? Depto { get; set; }
    public string? Sector { get; set; }
    public string? Referencia { get; set; }
    public string? Etiqueta { get; set; }
    public bool EsPrincipal { get; set; }
    public int ComunaId { get; set; }
    public string Comuna { get; set; } = "";
    public string Region { get; set; } = "";
}

public class ComunaDto
{
    public int Id { get; set; }
    public string Nombre { get; set; } = "";
    public string Provincia { get; set; } = "";
    public int RegionId { get; set; }
    public string Region { get; set; } = "";
}
