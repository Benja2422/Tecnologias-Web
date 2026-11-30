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

/// <summary>Oferta (OFERTA + ITEM_OFERTA) de una publicación: un porcentaje de descuento sobre todos sus ítems.</summary>
public class OfertaDto
{
    public int Id { get; set; }
    public int PublicacionId { get; set; }
    public int Porcentaje { get; set; }
    public DateTime Inicio { get; set; }
    public DateTime Termino { get; set; }
    /// <summary>Activa o Inactiva (terminada antes de tiempo).</summary>
    public string Estado { get; set; } = "";
}

public class OfertaCrearDto
{
    public int PublicacionId { get; set; }
    [Range(1, 99, ErrorMessage = "El descuento debe estar entre 1 % y 99 %")]
    public int Porcentaje { get; set; }
    public DateTime Inicio { get; set; }
    public DateTime Termino { get; set; }
}

/// <summary>Tarifas de despacho (TARIFA_ENVIO) por región y por comuna.</summary>
public class TarifasDto
{
    public List<TarifaZonaDto> Regiones { get; set; } = new();
    public List<TarifaZonaDto> Comunas { get; set; } = new();
    [Range(0, int.MaxValue)] public int GratisDesde { get; set; }
    [Range(0, 1000)] public int KgIncluidos { get; set; } = 5;
    [Range(0, int.MaxValue)] public int PorKgExtra { get; set; }
}

public class TarifaZonaDto
{
    public string Region { get; set; } = "";
    public int? ComunaId { get; set; }
    public string? Comuna { get; set; }
    [Range(0, int.MaxValue)] public int Estandar { get; set; }
    [Range(0, int.MaxValue)] public int Express { get; set; }
}
