using System.ComponentModel.DataAnnotations;

namespace backend.DTOs;

/// <summary>Publicación vista por el administrador (cualquier estado).</summary>
public class PublicacionAdminDto
{
    public int Id { get; set; }
    public string Nombre { get; set; } = "";
    public string Estado { get; set; } = "";
    public string? MotivoModeracion { get; set; }
    public string Tipo { get; set; } = "";
    public int CategoriaId { get; set; }
    public int Precio { get; set; }
    public int PrecioVigente { get; set; }
    public int? Stock { get; set; }
    public int Variantes { get; set; }
    public string? Imagen { get; set; }
    public DateOnly Fecha { get; set; }
    public string VendedorRut { get; set; } = "";
    public string Vendedor { get; set; } = "";
    public bool VendedorSuspendido { get; set; }
}

public class PublicacionAdminEditarDto
{
    [Required, MaxLength(128)] public string Nombre { get; set; } = "";
    public int CategoriaId { get; set; }
    [Range(0, int.MaxValue)] public int Precio { get; set; }
    [Range(0, int.MaxValue)] public int? Stock { get; set; }
}

public class PublicacionAdminCrearDto : PublicacionAdminEditarDto
{
    /// <summary>RUT del emprendedor dueño de la publicación.</summary>
    [Required] public string VendedorRut { get; set; } = "";
}

public class ModerarDto
{
    /// <summary>Activo, Suspendido, Eliminado (baja) o Inactivo.</summary>
    [Required, RegularExpression("^(Activo|Suspendido|Eliminado|Inactivo)$")] public string Estado { get; set; } = "";
    [MaxLength(256)] public string? Motivo { get; set; }
}

/// <summary>Empresa (EMPRESA) con su emprendedor y sus números.</summary>
public class EmpresaAdminDto
{
    public string Rut { get; set; } = "";
    public string Nombre { get; set; } = "";
    public string? Giro { get; set; }
    public string? PaginaWeb { get; set; }
    public string Estado { get; set; } = "";
    public string? MotivoSuspension { get; set; }
    public string? Correo { get; set; }
    public int? Telefono { get; set; }
    public string DuenoRut { get; set; } = "";
    public string Dueno { get; set; } = "";
    public string? DuenoCorreo { get; set; }
    public DateOnly DuenoNacimiento { get; set; }
    public DateOnly FechaRegistro { get; set; }
    public int Publicaciones { get; set; }
    public int Pedidos { get; set; }
    public long Ventas90 { get; set; }
    public DateTime? UltimaVenta { get; set; }
    public decimal? Calificacion { get; set; }
    public int Resenas { get; set; }
}

public class EmpresaAdminGuardarDto
{
    [Required(ErrorMessage = "Ingresa el RUT de la empresa")] public string Rut { get; set; } = "";
    [Required(ErrorMessage = "Ingresa el nombre"), MaxLength(32, ErrorMessage = "El nombre admite hasta 32 caracteres")] public string Nombre { get; set; } = "";
    [MaxLength(100)] public string? Giro { get; set; }
    [MaxLength(64)] public string? PaginaWeb { get; set; }
    /// <summary>RUN del emprendedor dueño (debe existir).</summary>
    [Required(ErrorMessage = "Ingresa el RUN del emprendedor")] public string DuenoRut { get; set; } = "";
}

public class SuspenderDto
{
    [Required(ErrorMessage = "Indica el motivo"), MaxLength(256)] public string Motivo { get; set; } = "";
}

public class AnularPedidoDto
{
    [Required(ErrorMessage = "Indica el motivo"), MaxLength(200)] public string Motivo { get; set; } = "";
}

// ---------- Moderación ----------
public class PreguntaAdminDto
{
    public int Id { get; set; }
    public DateTime Fecha { get; set; }
    public string Cliente { get; set; } = "";
    public string Vendedor { get; set; } = "";
    public string VendedorRut { get; set; } = "";
    public string Producto { get; set; } = "";
    public string Texto { get; set; } = "";
    public string? Respuesta { get; set; }
    public DateTime? FechaRespuesta { get; set; }
    public bool Oculta { get; set; }
    public string? Motivo { get; set; }
}

public class MensajeAdminDto
{
    public int Id { get; set; }
    public DateTime Fecha { get; set; }
    public string Contenido { get; set; } = "";
    public string RemitenteRut { get; set; } = "";
    public string Remitente { get; set; } = "";
    public bool RemitenteVende { get; set; }
    public string DestinatarioRut { get; set; } = "";
    public string Destinatario { get; set; } = "";
    public bool DestinatarioVende { get; set; }
    public string RolVendedor { get; set; } = "";
    public bool Oculto { get; set; }
    public string? Motivo { get; set; }
}

public class ResenaAdminDto
{
    /// <summary>"i-RUN-ITEM" (reseña de producto) o "v-RUN-VENDEDOR" (reseña de la tienda).</summary>
    public string Id { get; set; } = "";
    public DateOnly Fecha { get; set; }
    public string Cliente { get; set; } = "";
    public string Vendedor { get; set; } = "";
    public string Objetivo { get; set; } = "";
    public int Puntaje { get; set; }
    public string? Comentario { get; set; }
    public bool Oculta { get; set; }
    public string? Motivo { get; set; }
}

public class ModeracionDto
{
    public List<PreguntaAdminDto> Preguntas { get; set; } = new();
    public List<MensajeAdminDto> Mensajes { get; set; } = new();
    public List<ResenaAdminDto> Resenas { get; set; } = new();
}

public class OcultarDto
{
    public bool Ocultar { get; set; }
    [MaxLength(128)] public string? Motivo { get; set; }
}
