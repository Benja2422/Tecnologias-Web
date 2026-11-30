using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace backend.DTOs;

public class LineaPedidoDto
{
    [Range(1, int.MaxValue, ErrorMessage = "Ítem inválido")]
    public int ItemId { get; set; }

    [Range(1, 999, ErrorMessage = "La cantidad debe estar entre 1 y 999")]
    public int Cantidad { get; set; }
}

public class PagoCrearDto
{
    /// <summary>"Tarjeta de Crédito", "Tarjeta de Débito" o "Transferencia".</summary>
    [Required(ErrorMessage = "Indica el medio de pago")]
    [RegularExpression("^(Tarjeta de Crédito|Tarjeta de Débito|Transferencia)$", ErrorMessage = "Medio de pago no válido")]
    public string Metodo { get; set; } = "";

    [MaxLength(32)] public string? Marca { get; set; }

    /// <summary>Solo los últimos 4 dígitos: nunca se envía el número completo ni el CVV.</summary>
    [RegularExpression(@"^\d{4}$", ErrorMessage = "Envía solo los últimos 4 dígitos de la tarjeta")]
    public string? Digitos { get; set; }

    [MaxLength(64)] public string? Banco { get; set; }
}

public class PedidoCrearDto
{
    /// <summary>Líneas del carrito. Se ignoran si se paga una cotización (se usan las de la cotización).</summary>
    public List<LineaPedidoDto> Items { get; set; } = new();

    /// <summary>Cotización aceptada que se paga: se compra a los precios cotizados.</summary>
    public int? CotizacionId { get; set; }

    /// <summary>Obligatoria si hay productos y el envío no es retiro.</summary>
    public int? DireccionId { get; set; }

    /// <summary>"Estándar", "Express" o null (retiro en tienda / solo servicios).</summary>
    [RegularExpression("^(Estándar|Express)$", ErrorMessage = "El envío debe ser Estándar o Express")]
    public string? MetodoEnvio { get; set; }

    [Required(ErrorMessage = "Indica el medio de pago")]
    public PagoCrearDto? Pago { get; set; }
}

public class CotizacionEnvioDto
{
    public int? Estandar { get; set; }
    public int? Express { get; set; }
}

public class LineaPedidoDetalleDto
{
    public int ItemId { get; set; }
    public int PublicacionId { get; set; }
    public string Nombre { get; set; } = "";
    public string Tipo { get; set; } = "";
    public string Detalle { get; set; } = "";
    public int Cantidad { get; set; }
    /// <summary>Precio unitario pagado (con el descuento de la línea, p. ej. el de una cotización).</summary>
    public int Precio { get; set; }
    /// <summary>Precio vigente del ítem al comprar.</summary>
    public int PrecioLista { get; set; }
}

public class PedidoDto
{
    public int Id { get; set; }
    public DateTime Fecha { get; set; }
    /// <summary>Recibido, En preparación, Enviado, Entregado o Anulado (vista V_ESTADO_PEDIDO).</summary>
    public string EstadoPedido { get; set; } = "";
    public string EstadoOrden { get; set; } = "";
    /// <summary>Suma de las líneas (precios con IVA incluido).</summary>
    public int Subtotal { get; set; }
    public int Descuento { get; set; }
    /// <summary>IVA (19 %) incluido en el total; solo se guarda en ORDEN.</summary>
    public int Iva { get; set; }
    public int Envio { get; set; }
    /// <summary>Subtotal - Descuento + Envío.</summary>
    public int Total { get; set; }
    public string? Nota { get; set; }
    public string ClienteRut { get; set; } = "";
    public string Cliente { get; set; } = "";
    public string? VendedorRut { get; set; }
    public string? Vendedor { get; set; }
    public string? MetodoEnvio { get; set; }
    public string? EstadoDespacho { get; set; }
    public string? EmpresaTransporte { get; set; }
    public string? CodigoSeguimiento { get; set; }
    public DateOnly? FechaDespacho { get; set; }
    public DateOnly? FechaEntrega { get; set; }
    public int? DireccionId { get; set; }
    public string? MetodoPago { get; set; }
    public string? MarcaTarjeta { get; set; }
    public string? DigitosTarjeta { get; set; }
    public string? Banco { get; set; }
    public string? CodigoTransaccion { get; set; }
    [NotMapped] public List<LineaPedidoDetalleDto> Items { get; set; } = new();
    [NotMapped] public DireccionDto? Direccion { get; set; }
}

public class DespachoEditarDto
{
    /// <summary>"En preparación", "Enviado", "En reparto" o "Entregado".</summary>
    [Required(ErrorMessage = "Indica el estado")]
    public string Estado { get; set; } = "";

    [MaxLength(16, ErrorMessage = "La empresa de transporte admite hasta 16 caracteres")]
    public string? Empresa { get; set; }

    [MaxLength(64, ErrorMessage = "El número de seguimiento admite hasta 64 caracteres")]
    public string? Codigo { get; set; }
}
