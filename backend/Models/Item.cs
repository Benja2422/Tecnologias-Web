namespace backend.Models;

/// <summary>Tabla ITEM: variante vendible de una publicación (precio y características en JSON).</summary>
public class Item
{
    public int ItemId { get; set; }
    public int Precio { get; set; }
    public string Caracteristicas { get; set; } = "{}";   // JSONB
    public string Estado { get; set; } = "Activo";
    public int PublicacionId { get; set; }

    public Publicacion Publicacion { get; set; } = null!;
    public ItemProducto? Producto { get; set; }
    public Servicio? Servicio { get; set; }
}

/// <summary>Tabla ITEM_PRODUCTO: el ítem es un producto físico con stock.</summary>
public class ItemProducto
{
    public int ItemId { get; set; }
    public int Stock { get; set; }

    public Item Item { get; set; } = null!;
}

/// <summary>Tabla SERVICIO: el ítem es un servicio (sin stock).</summary>
public class Servicio
{
    public int ItemId { get; set; }

    public Item Item { get; set; } = null!;
}
