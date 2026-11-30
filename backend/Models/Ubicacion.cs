namespace backend.Models;

/// <summary>Tabla REGION.</summary>
public class Region
{
    public int Id { get; set; }
    public string Nombre { get; set; } = null!;
    public int Superficie { get; set; }

    public ICollection<Provincia> Provincias { get; set; } = new List<Provincia>();
}

/// <summary>Tabla PROVINCIA.</summary>
public class Provincia
{
    public int Id { get; set; }
    public string Nombre { get; set; } = null!;
    public int Superficie { get; set; }
    public int RegionId { get; set; }

    public Region Region { get; set; } = null!;
    public ICollection<Comuna> Comunas { get; set; } = new List<Comuna>();
}

/// <summary>Tabla COMUNA.</summary>
public class Comuna
{
    public int Id { get; set; }
    public string Nombre { get; set; } = null!;
    public int Superficie { get; set; }
    public int ProvinciaId { get; set; }

    public Provincia Provincia { get; set; } = null!;
}
