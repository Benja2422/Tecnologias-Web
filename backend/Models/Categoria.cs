namespace backend.Models;

/// <summary>Tabla CATEGORIA. Tipo: P = productos, S = servicios. Puede tener una categoría padre.</summary>
public class Categoria
{
    public int CategoriaId { get; set; }
    public string Nombre { get; set; } = null!;
    public string Tipo { get; set; } = null!;
    public int? CategoriaPadreId { get; set; }

    public Categoria? CategoriaPadre { get; set; }
    public ICollection<Categoria> Subcategorias { get; set; } = new List<Categoria>();
    public ICollection<Publicacion> Publicaciones { get; set; } = new List<Publicacion>();
}
