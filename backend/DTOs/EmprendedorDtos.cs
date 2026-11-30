using System.ComponentModel.DataAnnotations;

namespace backend.DTOs;

public class PreguntaVendedorDto
{
    public int Id { get; set; }
    public DateTime Fecha { get; set; }
    public string Cliente { get; set; } = "";
    public int PublicacionId { get; set; }
    public string Publicacion { get; set; } = "";
    public string Texto { get; set; } = "";
    public string? Respuesta { get; set; }
    public DateTime? FechaRespuesta { get; set; }
}

public class RespuestaDto
{
    [Required(ErrorMessage = "Escribe la respuesta"), MaxLength(128, ErrorMessage = "La respuesta admite hasta 128 caracteres")]
    public string Texto { get; set; } = "";
}

/// <summary>Reseña recibida: de un ítem (ItemId) o de la tienda (ItemId null).</summary>
public class ResenaRecibidaDto
{
    public string Id { get; set; } = "";
    public DateOnly Fecha { get; set; }
    public string Cliente { get; set; } = "";
    public string Objetivo { get; set; } = "";
    public int? ItemId { get; set; }
    /// <summary>Producto, Servicio o Tienda.</summary>
    public string Tipo { get; set; } = "";
    public int Puntaje { get; set; }
    public string? Comentario { get; set; }
}

public class EmpresaDto
{
    public string Rut { get; set; } = "";
    public string Nombre { get; set; } = "";
    public string? PaginaWeb { get; set; }
    public string? Giro { get; set; }
    public string Estado { get; set; } = "";
    public string? MotivoSuspension { get; set; }
    public string UsuarioRut { get; set; } = "";
    public string Usuario { get; set; } = "";
}

public class EmpresaEditarDto
{
    [Required(ErrorMessage = "Ingresa el nombre"), MaxLength(32, ErrorMessage = "El nombre admite hasta 32 caracteres")]
    public string Nombre { get; set; } = "";
    [MaxLength(64)] public string? PaginaWeb { get; set; }
    [MaxLength(100)] public string? Giro { get; set; }
}
