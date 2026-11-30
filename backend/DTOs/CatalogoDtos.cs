using System.ComponentModel.DataAnnotations;

namespace backend.DTOs;

/// <summary>Tarjeta del catálogo público: una publicación activa con su ítem principal.</summary>
public class ItemCatalogoDto
{
    public int Id { get; set; }
    public string Nombre { get; set; } = "";
    /// <summary>"Producto" o "Servicio".</summary>
    public string Tipo { get; set; } = "";
    public int CategoriaId { get; set; }
    /// <summary>Precio vigente del ítem principal (con la oferta activa aplicada, F_PRECIO_VIGENTE).</summary>
    public int Precio { get; set; }
    /// <summary>Precio de lista del ítem principal (mayor que Precio si hay oferta).</summary>
    public int PrecioLista { get; set; }
    public decimal Calificacion { get; set; }
    public int Resenas { get; set; }
    public string? Imagen { get; set; }
    public string VendedorRut { get; set; } = "";
    public string Vendedor { get; set; } = "";
    /// <summary>Stock total de los ítems (null en servicios).</summary>
    public int? Stock { get; set; }
    public int ItemId { get; set; }
    public short EdadMinima { get; set; }
    public DateOnly Fecha { get; set; }
}

public class ItemVarianteDto
{
    public int ItemId { get; set; }
    public int Precio { get; set; }
    public int PrecioVigente { get; set; }
    public Dictionary<string, string> Caracteristicas { get; set; } = new();
    public int? Stock { get; set; }
}

public class ImagenDto
{
    public string Url { get; set; } = "";
    public string? Texto { get; set; }
}

public class PreguntaDto
{
    public int Id { get; set; }
    public string Pregunta { get; set; } = "";
    public string? Respuesta { get; set; }
    public DateTime Fecha { get; set; }
}

public class ResenaDto
{
    public string Id { get; set; } = "";
    public string Autor { get; set; } = "";
    public DateOnly Fecha { get; set; }
    public int Puntaje { get; set; }
    public string? Comentario { get; set; }
}

/// <summary>Detalle público de una publicación (página de producto o servicio).</summary>
public class PublicacionDetalleDto : ItemCatalogoDto
{
    public string? Descripcion { get; set; }
    public string Condicion { get; set; } = "";
    public List<ItemVarianteDto> Items { get; set; } = new();
    public List<ImagenDto> Imagenes { get; set; } = new();
    public List<PreguntaDto> Preguntas { get; set; } = new();
    public List<ResenaDto> ResenasLista { get; set; } = new();
    public List<ItemCatalogoDto> Relacionadas { get; set; } = new();
}

public class PreguntaCrearDto
{
    [Required(ErrorMessage = "Escribe tu pregunta"), MaxLength(128, ErrorMessage = "La pregunta admite hasta 128 caracteres")]
    public string Texto { get; set; } = "";
}
