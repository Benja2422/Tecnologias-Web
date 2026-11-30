namespace backend.Models;

/// <summary>Tabla PUBLICACION. Estado: Activo, Inactivo, Suspendido (por el administrador) o Eliminado.</summary>
public class Publicacion
{
    public int PublicacionId { get; set; }
    public string Condicion { get; set; } = null!;
    public string Nombre { get; set; } = null!;
    public DateOnly Fecha { get; set; }
    public short EdadMinima { get; set; }
    public string? Descripcion { get; set; }
    public string Estado { get; set; } = "Activo";
    public int CategoriaId { get; set; }
    public string UsuarioId { get; set; } = null!;
    public string? MotivoModeracion { get; set; }

    public Categoria Categoria { get; set; } = null!;
    public Usuario Usuario { get; set; } = null!;
    public ICollection<Item> Items { get; set; } = new List<Item>();
    public ICollection<PublicacionImagen> Imagenes { get; set; } = new List<PublicacionImagen>();
}

/// <summary>Tabla PUBLICACION_IMAGEN (Orden 1 = portada).</summary>
public class PublicacionImagen
{
    public int ImagenId { get; set; }
    public string Url { get; set; } = null!;
    public short Orden { get; set; }
    public string? TextoAlternativo { get; set; }
    public int PublicacionId { get; set; }

    public Publicacion Publicacion { get; set; } = null!;
}
