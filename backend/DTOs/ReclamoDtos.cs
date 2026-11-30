using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace backend.DTOs;

/// <summary>Reclamo (RECLAMO) con sus líneas (ITEM_RECLAMO) y reembolsos generados por la base.</summary>
public class ReclamoDto
{
    public int Id { get; set; }
    public DateOnly FechaApertura { get; set; }
    public DateOnly? FechaCierre { get; set; }
    /// <summary>Abierto, En Revisión, Resuelto Total, Resuelto Parcial o Rechazado.</summary>
    public string Estado { get; set; } = "";
    /// <summary>D = devolución del producto, R = solo reembolso.</summary>
    public string Tipo { get; set; } = "";
    public int OrdenId { get; set; }
    public string ClienteRut { get; set; } = "";
    public string Cliente { get; set; } = "";
    public string? VendedorRut { get; set; }
    public string? Vendedor { get; set; }
    [NotMapped] public List<LineaReclamoDto> Items { get; set; } = new();
}

public class LineaReclamoDto
{
    public int ReclamoId { get; set; }
    public int ItemId { get; set; }
    public int PublicacionId { get; set; }
    public string Nombre { get; set; } = "";
    public string? Detalle { get; set; }
    public string? Imagen { get; set; }
    public int Cantidad { get; set; }
    public string Motivo { get; set; } = "";
    /// <summary>Pendiente, Aprobado o Rechazado.</summary>
    public string Estado { get; set; } = "";
    public int? MontoSolicitado { get; set; }
    public int? Reembolso { get; set; }
    public string? EstadoReembolso { get; set; }
}

public class ReclamoCrearDto
{
    public int OrdenId { get; set; }

    [RegularExpression("^[DR]$", ErrorMessage = "El tipo debe ser D (devolución) o R (reembolso)")]
    public string Tipo { get; set; } = "D";

    [Required, MinLength(1, ErrorMessage = "Elige al menos un producto")]
    public List<LineaReclamoCrearDto> Items { get; set; } = new();
}

public class LineaReclamoCrearDto
{
    public int ItemId { get; set; }
    [Range(1, 9999, ErrorMessage = "La cantidad debe ser al menos 1")]
    public int Cantidad { get; set; }
    [Required(ErrorMessage = "Indica el motivo"), MaxLength(256, ErrorMessage = "El motivo admite hasta 256 caracteres")]
    public string Motivo { get; set; } = "";
    [Range(0, int.MaxValue)] public int? Monto { get; set; }
}

public class ReclamoResolverDto
{
    public bool Aprobar { get; set; }
}
