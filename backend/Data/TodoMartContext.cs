using backend.Models;
using Microsoft.EntityFrameworkCore;

namespace backend.Data;

/// <summary>
/// Contexto de EF Core para la base "todomart" (PostgreSQL).
/// Las tablas, triggers y funciones las crea el script SQL del proyecto (bd/todomart_script_completo.txt);
/// aquí solo se mapean las tablas que usa la API. PostgreSQL guarda los nombres sin comillas en minúsculas.
/// </summary>
public class TodoMartContext(DbContextOptions<TodoMartContext> options) : DbContext(options)
{
    public DbSet<Usuario> Usuarios => Set<Usuario>();
    public DbSet<Correo> Correos => Set<Correo>();
    public DbSet<Telefono> Telefonos => Set<Telefono>();
    public DbSet<Empresa> Empresas => Set<Empresa>();
    public DbSet<Direccion> Direcciones => Set<Direccion>();
    public DbSet<Region> Regiones => Set<Region>();
    public DbSet<Provincia> Provincias => Set<Provincia>();
    public DbSet<Comuna> Comunas => Set<Comuna>();
    public DbSet<Categoria> Categorias => Set<Categoria>();
    public DbSet<Publicacion> Publicaciones => Set<Publicacion>();
    public DbSet<PublicacionImagen> PublicacionImagenes => Set<PublicacionImagen>();
    public DbSet<Item> Items => Set<Item>();
    public DbSet<ItemProducto> ItemProductos => Set<ItemProducto>();
    public DbSet<Servicio> Servicios => Set<Servicio>();

    protected override void OnModelCreating(ModelBuilder mb)
    {
        mb.Entity<Usuario>(e =>
        {
            e.ToTable("usuario");
            e.HasKey(x => x.Run);
            e.Property(x => x.Run).HasColumnName("run").HasMaxLength(10);
            e.Property(x => x.Tipo).HasColumnName("tipo").HasMaxLength(1);
            e.Property(x => x.Nombre).HasColumnName("nombre").HasMaxLength(40);
            e.Property(x => x.Apellido).HasColumnName("apellido").HasMaxLength(40);
            e.Property(x => x.FechaNacimiento).HasColumnName("fecha_nacimiento");
            e.Property(x => x.Contrasena).HasColumnName("contrasena").HasMaxLength(60);
            e.Property(x => x.FechaRegistro).HasColumnName("fecha_registro").HasDefaultValueSql("CURRENT_DATE");
            e.Property(x => x.Estado).HasColumnName("estado").HasMaxLength(16);
            e.Property(x => x.MotivoSuspension).HasColumnName("motivo_suspension").HasMaxLength(256);
        });

        mb.Entity<Empresa>(e =>
        {
            e.ToTable("empresa");
            e.HasKey(x => x.Rut);
            e.Property(x => x.Rut).HasColumnName("rut").HasMaxLength(10);
            e.Property(x => x.Nombre).HasColumnName("nombre").HasMaxLength(32);
            e.Property(x => x.PaginaWeb).HasColumnName("pagina_web").HasMaxLength(64);
            e.Property(x => x.GiroEmpresa).HasColumnName("giro_empresa").HasMaxLength(100);
            e.Property(x => x.Estado).HasColumnName("estado").HasMaxLength(16);
            e.Property(x => x.MotivoSuspension).HasColumnName("motivo_suspension").HasMaxLength(256);
            e.Property(x => x.UsuarioId).HasColumnName("usuario_id").HasMaxLength(10);
            e.HasOne(x => x.Usuario).WithMany(u => u.Empresas).HasForeignKey(x => x.UsuarioId);
        });

        mb.Entity<Correo>(e =>
        {
            e.ToTable("correo");
            e.HasKey(x => x.Direccion);
            e.Property(x => x.Direccion).HasColumnName("correo").HasMaxLength(128);
            e.Property(x => x.UsuarioId).HasColumnName("usuario_id").HasMaxLength(10);
            e.Property(x => x.EmpresaId).HasColumnName("empresa_id").HasMaxLength(10);
            e.Property(x => x.EsPrincipal).HasColumnName("es_principal");
            e.HasOne(x => x.Usuario).WithMany(u => u.Correos).HasForeignKey(x => x.UsuarioId);
        });

        mb.Entity<Telefono>(e =>
        {
            e.ToTable("telefono");
            e.HasKey(x => x.Numero);
            e.Property(x => x.Numero).HasColumnName("telefono").ValueGeneratedNever();
            e.Property(x => x.UsuarioId).HasColumnName("usuario_id").HasMaxLength(10);
            e.Property(x => x.EmpresaId).HasColumnName("empresa_id").HasMaxLength(10);
            e.Property(x => x.EsPrincipal).HasColumnName("es_principal");
            e.HasOne(x => x.Usuario).WithMany(u => u.Telefonos).HasForeignKey(x => x.UsuarioId);
        });

        mb.Entity<Direccion>(e =>
        {
            e.ToTable("direccion");
            e.HasKey(x => x.DireccionId);
            e.Property(x => x.DireccionId).HasColumnName("direccion_id").UseIdentityByDefaultColumn();
            e.Property(x => x.Calle).HasColumnName("calle").HasMaxLength(64);
            e.Property(x => x.Estado).HasColumnName("estado").HasMaxLength(16);
            e.Property(x => x.Numero).HasColumnName("numero");
            e.Property(x => x.ComunaId).HasColumnName("comuna_id");
            e.Property(x => x.UsuarioId).HasColumnName("usuario_id").HasMaxLength(10);
            e.Property(x => x.EmpresaId).HasColumnName("empresa_id").HasMaxLength(10);
            e.Property(x => x.Depto).HasColumnName("depto").HasMaxLength(32);
            e.Property(x => x.Sector).HasColumnName("sector").HasMaxLength(64);
            e.Property(x => x.Referencia).HasColumnName("referencia").HasMaxLength(128);
            e.Property(x => x.Etiqueta).HasColumnName("etiqueta").HasMaxLength(32);
            e.Property(x => x.EsPrincipal).HasColumnName("es_principal");
            e.HasOne(x => x.Comuna).WithMany().HasForeignKey(x => x.ComunaId);
            e.HasOne(x => x.Usuario).WithMany(u => u.Direcciones).HasForeignKey(x => x.UsuarioId);
        });

        mb.Entity<Region>(e =>
        {
            e.ToTable("region");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id").ValueGeneratedNever();
            e.Property(x => x.Nombre).HasColumnName("nombre").HasMaxLength(100);
            e.Property(x => x.Superficie).HasColumnName("superficie");
        });

        mb.Entity<Provincia>(e =>
        {
            e.ToTable("provincia");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id").ValueGeneratedNever();
            e.Property(x => x.Nombre).HasColumnName("nombre").HasMaxLength(100);
            e.Property(x => x.Superficie).HasColumnName("superficie");
            e.Property(x => x.RegionId).HasColumnName("id_region");
            e.HasOne(x => x.Region).WithMany(r => r.Provincias).HasForeignKey(x => x.RegionId);
        });

        mb.Entity<Comuna>(e =>
        {
            e.ToTable("comuna");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id").ValueGeneratedNever();
            e.Property(x => x.Nombre).HasColumnName("nombre").HasMaxLength(100);
            e.Property(x => x.Superficie).HasColumnName("superficie");
            e.Property(x => x.ProvinciaId).HasColumnName("id_provincia");
            e.HasOne(x => x.Provincia).WithMany(p => p.Comunas).HasForeignKey(x => x.ProvinciaId);
        });

        mb.Entity<Categoria>(e =>
        {
            e.ToTable("categoria");
            e.HasKey(x => x.CategoriaId);
            e.Property(x => x.CategoriaId).HasColumnName("categoria_id").UseIdentityByDefaultColumn();
            e.Property(x => x.Nombre).HasColumnName("nombre").HasMaxLength(128);
            e.Property(x => x.Tipo).HasColumnName("tipo").HasMaxLength(1);
            e.Property(x => x.CategoriaPadreId).HasColumnName("categoria_padre_id");
            e.HasOne(x => x.CategoriaPadre).WithMany(x => x.Subcategorias).HasForeignKey(x => x.CategoriaPadreId);
        });

        mb.Entity<Publicacion>(e =>
        {
            e.ToTable("publicacion");
            e.HasKey(x => x.PublicacionId);
            e.Property(x => x.PublicacionId).HasColumnName("publicacion_id").UseIdentityByDefaultColumn();
            e.Property(x => x.Condicion).HasColumnName("condicion").HasMaxLength(16);
            e.Property(x => x.Nombre).HasColumnName("nombre").HasMaxLength(128);
            e.Property(x => x.Fecha).HasColumnName("fecha");
            e.Property(x => x.EdadMinima).HasColumnName("edad_minima");
            e.Property(x => x.Descripcion).HasColumnName("descripcion").HasMaxLength(512);
            e.Property(x => x.Estado).HasColumnName("estado").HasMaxLength(16);
            e.Property(x => x.CategoriaId).HasColumnName("categoria_id");
            e.Property(x => x.UsuarioId).HasColumnName("usuario_id").HasMaxLength(10);
            e.Property(x => x.MotivoModeracion).HasColumnName("motivo_moderacion").HasMaxLength(256);
            e.HasOne(x => x.Categoria).WithMany(c => c.Publicaciones).HasForeignKey(x => x.CategoriaId);
            e.HasOne(x => x.Usuario).WithMany(u => u.Publicaciones).HasForeignKey(x => x.UsuarioId);
        });

        mb.Entity<PublicacionImagen>(e =>
        {
            e.ToTable("publicacion_imagen");
            e.HasKey(x => x.ImagenId);
            e.Property(x => x.ImagenId).HasColumnName("imagen_id").UseIdentityByDefaultColumn();
            e.Property(x => x.Url).HasColumnName("url").HasMaxLength(256);
            e.Property(x => x.Orden).HasColumnName("orden");
            e.Property(x => x.TextoAlternativo).HasColumnName("texto_alternativo").HasMaxLength(128);
            e.Property(x => x.PublicacionId).HasColumnName("publicacion_id");
            e.HasOne(x => x.Publicacion).WithMany(p => p.Imagenes).HasForeignKey(x => x.PublicacionId);
        });

        mb.Entity<Item>(e =>
        {
            e.ToTable("item");
            e.HasKey(x => x.ItemId);
            e.Property(x => x.ItemId).HasColumnName("item_id").UseIdentityByDefaultColumn();
            e.Property(x => x.Precio).HasColumnName("precio");
            e.Property(x => x.Caracteristicas).HasColumnName("caracteristicas").HasColumnType("jsonb");
            e.Property(x => x.Estado).HasColumnName("estado").HasMaxLength(16);
            e.Property(x => x.PublicacionId).HasColumnName("publicacion_id");
            e.HasOne(x => x.Publicacion).WithMany(p => p.Items).HasForeignKey(x => x.PublicacionId);
        });

        mb.Entity<ItemProducto>(e =>
        {
            e.ToTable("item_producto");
            e.HasKey(x => x.ItemId);
            e.Property(x => x.ItemId).HasColumnName("item_id").ValueGeneratedNever();
            e.Property(x => x.Stock).HasColumnName("stock");
            e.HasOne(x => x.Item).WithOne(i => i.Producto).HasForeignKey<ItemProducto>(x => x.ItemId);
        });

        mb.Entity<Servicio>(e =>
        {
            e.ToTable("servicio");
            e.HasKey(x => x.ItemId);
            e.Property(x => x.ItemId).HasColumnName("item_id").ValueGeneratedNever();
            e.HasOne(x => x.Item).WithOne(i => i.Servicio).HasForeignKey<Servicio>(x => x.ItemId);
        });
    }
}
