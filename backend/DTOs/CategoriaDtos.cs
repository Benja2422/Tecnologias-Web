using System.ComponentModel.DataAnnotations;

namespace backend.DTOs;

public class CategoriaGuardarDto
{
    [Required(ErrorMessage = "Ingresa el nombre"), MaxLength(128, ErrorMessage = "El nombre admite hasta 128 caracteres")]
    public string Nombre { get; set; } = "";

    /// <summary>"Producto" o "Servicio".</summary>
    [Required(ErrorMessage = "Indica el tipo")]
    [RegularExpression("^(Producto|Servicio)$", ErrorMessage = "El tipo debe ser Producto o Servicio")]
    public string Tipo { get; set; } = "";

    /// <summary>Categoría padre (opcional). Debe ser del mismo tipo.</summary>
    public int? CategoriaPadreId { get; set; }
}

public class CategoriaDto
{
    public int Id { get; set; }
    public string Nombre { get; set; } = "";
    public string Tipo { get; set; } = "";
    public int? CategoriaPadreId { get; set; }
    public string? CategoriaPadre { get; set; }
    public int Subcategorias { get; set; }
    public int Publicaciones { get; set; }
}
