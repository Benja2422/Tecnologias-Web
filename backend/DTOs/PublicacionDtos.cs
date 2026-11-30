using System.ComponentModel.DataAnnotations;

namespace backend.DTOs;

/// <summary>Datos que envía el emprendedor para crear una publicación con su ítem principal.</summary>
public class PublicacionCrearDto
{
    [Required(ErrorMessage = "Ingresa el nombre"), MaxLength(128, ErrorMessage = "El nombre admite hasta 128 caracteres")]
    public string Nombre { get; set; } = "";

    [MaxLength(512, ErrorMessage = "La descripción admite hasta 512 caracteres")]
    public string? Descripcion { get; set; }

    [Required(ErrorMessage = "Indica la condición")]
    [RegularExpression("^(Nuevo|Usado)$", ErrorMessage = "La condición debe ser Nuevo o Usado")]
    public string Condicion { get; set; } = "Nuevo";

    [Range(1, int.MaxValue, ErrorMessage = "Selecciona una categoría")]
    public int CategoriaId { get; set; }

    /// <summary>0 = todo público; hasta 21.</summary>
    [Range(0, 21, ErrorMessage = "La edad mínima debe estar entre 0 y 21")]
    public short EdadMinima { get; set; }

    [Range(0, 999_999_999, ErrorMessage = "El precio debe ser mayor o igual a 0")]
    public int Precio { get; set; }

    /// <summary>Solo para productos (se ignora en servicios).</summary>
    [Range(0, 1_000_000, ErrorMessage = "El stock debe estar entre 0 y 1.000.000")]
    public int Stock { get; set; }

    /// <summary>
    /// Características comunes (ITEM.Caracteristicas, JSONB): sku, color, material, talla, peso_kg, largo_cm, ancho_cm, alto_cm,
    /// stock_minimo; en servicios: Modalidad, unidad, duracion. null = no cambiarlas.
    /// </summary>
    public Dictionary<string, string>? Caracteristicas { get; set; }

    /// <summary>Variantes (un ITEM por variante, con su precio, stock y características). [] = sin variantes; null = no cambiarlas.</summary>
    public List<VarianteDto>? Variantes { get; set; }

    /// <summary>Publicaciones relacionadas (PUBLICACIONES_RELACIONADAS). null = no cambiarlas.</summary>
    public List<int>? Relacionadas { get; set; }
}

public class VarianteDto
{
    /// <summary>Ítem existente que se actualiza; null crea uno nuevo.</summary>
    public int? ItemId { get; set; }

    [Range(0, 999_999_999, ErrorMessage = "El precio de la variante debe ser mayor o igual a 0")]
    public int Precio { get; set; }

    [Range(0, 1_000_000, ErrorMessage = "El stock de la variante debe estar entre 0 y 1.000.000")]
    public int Stock { get; set; }

    public Dictionary<string, string>? Caracteristicas { get; set; }
}

/// <summary>Ítem vendible de una publicación.</summary>
public class ItemPublicacionDto
{
    public int ItemId { get; set; }
    public int Precio { get; set; }
    public int? Stock { get; set; }
    public Dictionary<string, string> Caracteristicas { get; set; } = new();
}

/// <summary>Edición completa (PUT). Además permite pausar (Inactivo) o reactivar (Activo).</summary>
public class PublicacionEditarDto : PublicacionCrearDto
{
    [Required(ErrorMessage = "Indica el estado")]
    [RegularExpression("^(Activo|Inactivo)$", ErrorMessage = "El estado debe ser Activo o Inactivo")]
    public string Estado { get; set; } = "Activo";
}

public class PublicacionDto
{
    public int Id { get; set; }
    public string Nombre { get; set; } = "";
    public string? Descripcion { get; set; }
    public string Condicion { get; set; } = "";
    public string Estado { get; set; } = "";
    public string? MotivoModeracion { get; set; }
    public short EdadMinima { get; set; }
    public DateOnly Fecha { get; set; }
    public int CategoriaId { get; set; }
    public string Categoria { get; set; } = "";
    /// <summary>"Producto" o "Servicio" (según el tipo de la categoría).</summary>
    public string Tipo { get; set; } = "";
    /// <summary>Precio del ítem principal (el primero creado).</summary>
    public int Precio { get; set; }
    /// <summary>Stock del ítem principal (null en servicios).</summary>
    public int? Stock { get; set; }
    public int Variantes { get; set; }
    public string? Imagen { get; set; }
    public string VendedorRut { get; set; } = "";
    public string Vendedor { get; set; } = "";
    /// <summary>Ítems activos (el primero es el principal; si hay más de uno, son las variantes).</summary>
    public List<ItemPublicacionDto> Items { get; set; } = new();
    public List<int> Relacionadas { get; set; } = new();
}
