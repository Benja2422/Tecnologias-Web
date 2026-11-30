using System.ComponentModel.DataAnnotations;

namespace backend.DTOs;

/// <summary>Ítem comprado y recibido (pendiente de reseña) o ya reseñado.</summary>
public class ResenaItemDto
{
    public int ItemId { get; set; }
    public int PublicacionId { get; set; }
    public string Nombre { get; set; } = "";
    public string Tipo { get; set; } = "";
    public string Vendedor { get; set; } = "";
    public DateTime FechaCompra { get; set; }
    public int? Puntaje { get; set; }
    public string? Comentario { get; set; }
    public DateOnly? FechaResena { get; set; }
}

public class MisResenasDto
{
    public List<ResenaItemDto> Pendientes { get; set; } = new();
    public List<ResenaItemDto> Realizadas { get; set; } = new();
}

public class ResenaCrearDto
{
    [Range(1, int.MaxValue)] public int ItemId { get; set; }

    [Range(1, 5, ErrorMessage = "La nota debe estar entre 1 y 5")]
    public int Puntaje { get; set; }

    [MaxLength(256, ErrorMessage = "El comentario admite hasta 256 caracteres")]
    public string? Comentario { get; set; }
}
