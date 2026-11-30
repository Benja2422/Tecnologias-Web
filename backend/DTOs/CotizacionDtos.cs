using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace backend.DTOs;

/// <summary>Cotización (COTIZACION). Precios con IVA incluido; el IVA guardado es el que va incluido en el total.</summary>
public class CotizacionDto
{
    public int Id { get; set; }
    public DateOnly FechaCreacion { get; set; }
    public DateOnly FechaActualizacion { get; set; }
    public DateOnly FechaExpiracion { get; set; }
    /// <summary>Solicitada, Respondida, Aceptada por el cliente, Rechazada o Expirada.</summary>
    public string Estado { get; set; } = "";
    public string ClienteRut { get; set; } = "";
    public string Cliente { get; set; } = "";
    public string? VendedorRut { get; set; }
    public string? Vendedor { get; set; }
    public string? Mensaje { get; set; }
    public string? Respuesta { get; set; }
    public int Subtotal { get; set; }
    public int Iva { get; set; }
    public int Total { get; set; }
    /// <summary>Pedido con que se pagó (null si aún no se paga).</summary>
    public int? OrdenId { get; set; }
    [NotMapped] public List<LineaCotizacionDto> Items { get; set; } = new();
}

public class LineaCotizacionDto
{
    public int CotizacionId { get; set; }
    public int ItemId { get; set; }
    public int PublicacionId { get; set; }
    public string Nombre { get; set; } = "";
    public string? Detalle { get; set; }
    public string? Imagen { get; set; }
    public int Cantidad { get; set; }
    /// <summary>Precio cotizado.</summary>
    public int Precio { get; set; }
    /// <summary>Precio vigente del ítem hoy (F_PRECIO_VIGENTE).</summary>
    public int PrecioVigente { get; set; }
    public int Stock { get; set; }
}

public class CotizacionCrearDto
{
    [Required, MinLength(1, ErrorMessage = "Agrega al menos un producto")]
    public List<LineaPedidoDto> Items { get; set; } = new();

    [MaxLength(256, ErrorMessage = "El mensaje admite hasta 256 caracteres")]
    public string? Mensaje { get; set; }
}

public class CotizacionDecisionDto
{
    public bool Aceptar { get; set; }
}

public class CotizacionRespuestaDto
{
    [Required(ErrorMessage = "Escribe una respuesta para el cliente"), MaxLength(256, ErrorMessage = "La respuesta admite hasta 256 caracteres")]
    public string Respuesta { get; set; } = "";

    /// <summary>Precio con IVA por ítem (opcional): { "716": 12000 }.</summary>
    public Dictionary<string, int>? Precios { get; set; }
}

public class EstadoCotizacionDto
{
    [Required, RegularExpression("^(Solicitada|Respondida|Aceptada por el cliente|Rechazada|Expirada)$", ErrorMessage = "Estado no válido")]
    public string Estado { get; set; } = "";
}
