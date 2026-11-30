using backend.Data;
using backend.DTOs;
using backend.Helpers;
using Microsoft.EntityFrameworkCore;

namespace backend.Services;

public interface IAdminService
{
    Task<List<PublicacionAdminDto>> PublicacionesAsync();
    Task<PublicacionAdminDto> CrearPublicacionAsync(PublicacionAdminCrearDto dto);
    Task<PublicacionAdminDto> EditarPublicacionAsync(int id, PublicacionAdminEditarDto dto);
    Task<PublicacionAdminDto> ModerarPublicacionAsync(int id, ModerarDto dto);
    Task<List<EmpresaAdminDto>> EmpresasAsync();
    Task<EmpresaAdminDto> GuardarEmpresaAsync(string? rutActual, EmpresaAdminGuardarDto dto);
    Task<EmpresaAdminDto> SuspenderEmpresaAsync(string rut, string? motivo);
    Task EliminarEmpresaAsync(string rut);
    Task<PedidoDto> AnularPedidoAsync(int id, string? motivo);
    Task<ModeracionDto> ModeracionAsync();
    Task OcultarAsync(string tipo, string id, OcultarDto dto);
    Task EliminarContenidoAsync(string tipo, string id);
}

/// <summary>
/// Operaciones del administrador sobre toda la plataforma. Las reglas siguen en la base: TRG_SUSPENSION_PUBLICACIONES,
/// TRG_BLOQUEAR_SUSPENDIDOS, TRG_ORDEN_INMUTABLE (una orden pagada no cambia sus montos), CHECK de motivos, etc.
/// </summary>
public class AdminService(TodoMartContext db, IPublicacionService publicaciones, IPedidoService pedidos) : IAdminService
{
    // Nombre visible de un vendedor: su (primera) empresa o su nombre
    private const string Vend = "COALESCE((SELECT e.nombre FROM empresa e WHERE e.usuario_id = {0} ORDER BY e.rut LIMIT 1), {1}.nombre || ' ' || {1}.apellido)";
    private static string V(string run, string alias) => string.Format(Vend, run, alias);

    // SQL fijo armado una sola vez (sin datos del usuario; los valores van como parámetros @p0)
    private static readonly string SqlPublicaciones = $"""
        SELECT p.publicacion_id AS "Id", p.nombre AS "Nombre", p.estado AS "Estado", p.motivo_moderacion AS "MotivoModeracion",
               CASE WHEN c.tipo = 'S' THEN 'Servicio' ELSE 'Producto' END AS "Tipo", p.categoria_id AS "CategoriaId",
               COALESCE(i.precio, 0) AS "Precio", CASE WHEN i.item_id IS NULL THEN 0 ELSE F_PRECIO_VIGENTE(i.item_id) END AS "PrecioVigente", ip.stock AS "Stock",
               (SELECT COUNT(*) FROM item x WHERE x.publicacion_id = p.publicacion_id AND x.estado <> 'Eliminado')::INT AS "Variantes",
               (SELECT im.url FROM publicacion_imagen im WHERE im.publicacion_id = p.publicacion_id ORDER BY im.orden LIMIT 1) AS "Imagen",
               p.fecha AS "Fecha", p.usuario_id AS "VendedorRut", {V("p.usuario_id", "u")} AS "Vendedor",
               (u.estado = 'Suspendido' OR EXISTS (SELECT 1 FROM empresa e WHERE e.usuario_id = p.usuario_id AND e.estado = 'Suspendida')) AS "VendedorSuspendido"
        FROM publicacion p
        JOIN categoria c ON c.categoria_id = p.categoria_id
        JOIN usuario u ON u.run = p.usuario_id
        LEFT JOIN LATERAL (SELECT * FROM item x WHERE x.publicacion_id = p.publicacion_id ORDER BY x.item_id LIMIT 1) i ON TRUE
        LEFT JOIN item_producto ip ON ip.item_id = i.item_id
        WHERE (@p0::int IS NULL OR p.publicacion_id = @p0::int)
        ORDER BY p.publicacion_id DESC
        """;

    private static readonly string SqlPreguntas = $"""
        SELECT q.pregunta_id AS "Id", q.fecha_pregunta AS "Fecha", uc.nombre || ' ' || uc.apellido AS "Cliente",
               {V("p.usuario_id", "uv")} AS "Vendedor", p.usuario_id AS "VendedorRut", p.nombre AS "Producto",
               q.texto_pregunta AS "Texto", q.texto_respuesta AS "Respuesta", q.fecha_respuesta AS "FechaRespuesta",
               q.oculta AS "Oculta", q.motivo_moderacion AS "Motivo"
        FROM pregunta q JOIN publicacion p ON p.publicacion_id = q.publicacion_id
        JOIN usuario uc ON uc.run = q.usuario_id JOIN usuario uv ON uv.run = p.usuario_id
        ORDER BY q.fecha_pregunta DESC
        """;

    private static readonly string SqlMensajes = $"""
        SELECT m.mensaje_id AS "Id", m.fecha_envio AS "Fecha", m.contenido AS "Contenido",
               r.run AS "RemitenteRut", {V("r.run", "r")} AS "Remitente", (r.tipo IN ('V', 'A')) AS "RemitenteVende",
               d.run AS "DestinatarioRut", {V("d.run", "d")} AS "Destinatario", (d.tipo IN ('V', 'A')) AS "DestinatarioVende",
               CASE WHEN EXISTS (SELECT 1 FROM empresa e WHERE e.usuario_id IN (r.run, d.run)) THEN 'Empresa' ELSE 'Emprendedor' END AS "RolVendedor",
               m.oculto AS "Oculto", m.motivo_moderacion AS "Motivo"
        FROM mensaje m JOIN usuario r ON r.run = m.remitente_id JOIN usuario d ON d.run = m.destinatario_id
        ORDER BY m.fecha_envio, m.mensaje_id
        """;

    private static readonly string SqlResenas = $"""
        SELECT 'i-' || ci.usuario_id || '-' || ci.item_id AS "Id", ci.fecha AS "Fecha", uc.nombre || ' ' || uc.apellido AS "Cliente",
               {V("p.usuario_id", "uv")} AS "Vendedor", p.nombre AS "Objetivo", ci.puntaje AS "Puntaje", ci.comentario AS "Comentario",
               ci.oculta AS "Oculta", ci.motivo_moderacion AS "Motivo"
        FROM calificacion_item ci JOIN item i ON i.item_id = ci.item_id JOIN publicacion p ON p.publicacion_id = i.publicacion_id
        JOIN usuario uc ON uc.run = ci.usuario_id JOIN usuario uv ON uv.run = p.usuario_id
        UNION ALL
        SELECT 'v-' || cv.usuario_calificador_id || '-' || cv.usuario_calificado_id, cv.fecha, uc.nombre || ' ' || uc.apellido,
               {V("uv.run", "uv")}, 'Tienda ' || {V("uv.run", "uv")}, cv.puntaje, cv.comentario, cv.oculta, cv.motivo_moderacion
        FROM calificacion_vendedor cv JOIN usuario uc ON uc.run = cv.usuario_calificador_id JOIN usuario uv ON uv.run = cv.usuario_calificado_id
        ORDER BY 2 DESC
        """;

    // ---------- Publicaciones ----------
    public Task<List<PublicacionAdminDto>> PublicacionesAsync() => CargarPublicaciones(null);

    private Task<List<PublicacionAdminDto>> CargarPublicaciones(int? id) => db.Database.SqlQueryRaw<PublicacionAdminDto>(SqlPublicaciones, (object?)id ?? DBNull.Value).ToListAsync();

    private async Task<PublicacionAdminDto> Publicacion(int id) =>
        (await CargarPublicaciones(id)).FirstOrDefault() ?? throw ApiException.NoEncontrado("La publicación no existe");

    public async Task<PublicacionAdminDto> CrearPublicacionAsync(PublicacionAdminCrearDto dto)
    {
        var run = Rut.Normalizar(dto.VendedorRut);
        var vendedor = await db.Usuarios.FirstOrDefaultAsync(u => u.Run == run) ?? throw ApiException.NoEncontrado("El emprendedor no existe");
        if (vendedor.Tipo != "V") throw ApiException.Invalido("La publicación debe pertenecer a un emprendedor");
        var p = await publicaciones.CrearAsync(run, new PublicacionCrearDto
        {
            Nombre = dto.Nombre, CategoriaId = dto.CategoriaId, Precio = dto.Precio, Stock = dto.Stock ?? 0, Condicion = "Nuevo", EdadMinima = 0,
        });
        return await Publicacion(p.Id);
    }

    public async Task<PublicacionAdminDto> EditarPublicacionAsync(int id, PublicacionAdminEditarDto dto)
    {
        var actual = await publicaciones.ObtenerAsync(id, null, true);
        if (actual.Estado == "Suspendido") throw ApiException.Invalido("Reactiva la publicación antes de editarla");
        await publicaciones.ActualizarAsync(actual.VendedorRut, id, new PublicacionEditarDto
        {
            Nombre = dto.Nombre, Descripcion = actual.Descripcion, Condicion = actual.Condicion, CategoriaId = dto.CategoriaId,
            EdadMinima = actual.EdadMinima, Precio = dto.Precio, Stock = dto.Stock ?? actual.Stock ?? 0, Estado = actual.Estado == "Inactivo" ? "Inactivo" : "Activo",
        });
        return await Publicacion(id);
    }

    public async Task<PublicacionAdminDto> ModerarPublicacionAsync(int id, ModerarDto dto)
    {
        var motivo = dto.Estado == "Activo" ? null : string.IsNullOrWhiteSpace(dto.Motivo) ? null : dto.Motivo.Trim();
        if (dto.Estado == "Suspendido" && motivo is null) throw ApiException.Invalido("Indica el motivo de la suspensión");
        await using var tx = await db.Database.BeginTransactionAsync();
        var n = await db.Database.ExecuteSqlAsync($"""
            UPDATE publicacion SET estado = {dto.Estado}, motivo_moderacion = {motivo} WHERE publicacion_id = {id}
            """);
        if (n == 0) throw ApiException.NoEncontrado("La publicación no existe");
        // Dar de baja o restaurar también afecta a sus ítems (variantes)
        if (dto.Estado == "Eliminado")
            await db.Database.ExecuteSqlAsync($"UPDATE item SET estado = 'Eliminado' WHERE publicacion_id = {id}");
        else
            await db.Database.ExecuteSqlAsync($"UPDATE item SET estado = 'Activo' WHERE publicacion_id = {id} AND estado = 'Eliminado'");
        await tx.CommitAsync();
        return await Publicacion(id);
    }

    // ---------- Empresas ----------
    public Task<List<EmpresaAdminDto>> EmpresasAsync() => CargarEmpresas(null);

    private Task<List<EmpresaAdminDto>> CargarEmpresas(string? rut) => db.Database.SqlQueryRaw<EmpresaAdminDto>("""
        SELECT e.rut AS "Rut", e.nombre AS "Nombre", e.giro_empresa AS "Giro", e.pagina_web AS "PaginaWeb", e.estado AS "Estado",
               e.motivo_suspension AS "MotivoSuspension",
               (SELECT c.correo FROM correo c WHERE c.empresa_id = e.rut ORDER BY c.es_principal DESC LIMIT 1) AS "Correo",
               (SELECT t.telefono FROM telefono t WHERE t.empresa_id = e.rut ORDER BY t.es_principal DESC LIMIT 1) AS "Telefono",
               u.run AS "DuenoRut", u.nombre || ' ' || u.apellido AS "Dueno",
               (SELECT c.correo FROM correo c WHERE c.usuario_id = u.run ORDER BY c.es_principal DESC LIMIT 1) AS "DuenoCorreo",
               u.fecha_nacimiento AS "DuenoNacimiento", u.fecha_registro AS "FechaRegistro",
               (SELECT COUNT(*) FROM publicacion p WHERE p.usuario_id = u.run AND p.estado <> 'Eliminado')::INT AS "Publicaciones",
               COALESCE(o.pedidos, 0)::INT AS "Pedidos", COALESCE(o.ventas90, 0)::BIGINT AS "Ventas90", o.ultima AS "UltimaVenta",
               ROUND(cv.promedio, 2) AS "Calificacion", COALESCE(cv.total, 0)::INT AS "Resenas"
        FROM empresa e
        JOIN usuario u ON u.run = e.usuario_id
        LEFT JOIN LATERAL (
            SELECT COUNT(*) AS pedidos, SUM(x.total) FILTER (WHERE x.fecha >= LOCALTIMESTAMP - INTERVAL '90 days') AS ventas90, MAX(x.fecha) AS ultima
            FROM orden x WHERE x.vendedor_id = u.run AND x.estado = 'Completada') o ON TRUE
        LEFT JOIN LATERAL (
            SELECT AVG(r.puntaje) AS promedio, COUNT(*) AS total FROM calificacion_vendedor r
            WHERE r.usuario_calificado_id = u.run AND NOT r.oculta) cv ON TRUE
        WHERE (@p0::text IS NULL OR e.rut = @p0::text)
        ORDER BY e.nombre
        """, (object?)rut ?? DBNull.Value).ToListAsync();

    private async Task<EmpresaAdminDto> Empresa(string rut) =>
        (await CargarEmpresas(rut)).FirstOrDefault() ?? throw ApiException.NoEncontrado("La empresa no existe");

    public async Task<EmpresaAdminDto> GuardarEmpresaAsync(string? rutActual, EmpresaAdminGuardarDto dto)
    {
        var rut = Rut.Normalizar(dto.Rut);
        if (Rut.Error(rut) is string error) throw ApiException.Invalido(error);
        var dueno = Rut.Normalizar(dto.DuenoRut);
        var usuario = await db.Usuarios.FirstOrDefaultAsync(u => u.Run == dueno) ?? throw ApiException.NoEncontrado("El emprendedor no existe");
        if (usuario.Tipo != "V") throw ApiException.Invalido("El dueño debe ser un emprendedor");
        string? giro = string.IsNullOrWhiteSpace(dto.Giro) ? null : dto.Giro.Trim(), web = string.IsNullOrWhiteSpace(dto.PaginaWeb) ? null : dto.PaginaWeb.Trim();

        if (rutActual is null)
            await db.Database.ExecuteSqlAsync($"""
                INSERT INTO empresa (rut, nombre, pagina_web, giro_empresa, estado, usuario_id) VALUES ({rut}, {dto.Nombre.Trim()}, {web}, {giro}, 'Activa', {dueno})
                """);
        else if (await db.Database.ExecuteSqlAsync($"""
                UPDATE empresa SET rut = {rut}, nombre = {dto.Nombre.Trim()}, pagina_web = {web}, giro_empresa = {giro}, usuario_id = {dueno}
                WHERE rut = {Rut.Normalizar(rutActual)}
                """) == 0)
            throw ApiException.NoEncontrado("La empresa no existe");
        return await Empresa(rut);
    }

    public async Task<EmpresaAdminDto> SuspenderEmpresaAsync(string rut, string? motivo)
    {
        var r = Rut.Normalizar(rut);
        var estado = motivo is null ? "Activa" : "Suspendida";
        if (await db.Database.ExecuteSqlAsync($"UPDATE empresa SET estado = {estado}, motivo_suspension = {motivo} WHERE rut = {r}") == 0)
            throw ApiException.NoEncontrado("La empresa no existe");
        return await Empresa(r);
    }

    public async Task EliminarEmpresaAsync(string rut)
    {
        var r = Rut.Normalizar(rut);
        await db.Database.ExecuteSqlAsync($"DELETE FROM correo WHERE empresa_id = {r}");
        await db.Database.ExecuteSqlAsync($"DELETE FROM telefono WHERE empresa_id = {r}");
        if (await db.Database.ExecuteSqlAsync($"DELETE FROM empresa WHERE rut = {r}") == 0) throw ApiException.NoEncontrado("La empresa no existe");
    }

    // ---------- Pedidos ----------
    /// <summary>Anula (motivo) o restaura (motivo null) un pedido. Los montos no cambian (TRG_ORDEN_INMUTABLE).</summary>
    public async Task<PedidoDto> AnularPedidoAsync(int id, string? motivo)
    {
        var actual = await pedidos.ObtenerAsync(id, "", true);
        var nota = actual.Nota ?? "";
        var limpia = nota.Contains("Anulado: ") ? nota[..nota.IndexOf("Anulado: ", StringComparison.Ordinal)].TrimEnd(' ', '|') : nota;
        if (motivo is null)
        {
            var pagada = await db.Database.SqlQuery<int>($"SELECT COUNT(*)::INT AS \"Value\" FROM pago WHERE orden_id = {id} AND estado = 'Aprobado'").ToListAsync();
            var estado = pagada[0] > 0 ? "Completada" : "Pendiente";
            string? n = limpia.Length == 0 ? null : limpia;
            await db.Database.ExecuteSqlAsync($"UPDATE orden SET estado = {estado}, nota = {n} WHERE orden_id = {id}");
        }
        else
        {
            var n = (limpia.Length > 0 ? limpia + " | " : "") + "Anulado: " + motivo.Trim();
            await db.Database.ExecuteSqlAsync($"UPDATE orden SET estado = 'Cancelada', nota = {n[..Math.Min(n.Length, 256)]} WHERE orden_id = {id}");
        }
        return await pedidos.ObtenerAsync(id, "", true);
    }

    // ---------- Moderación ----------
    public async Task<ModeracionDto> ModeracionAsync() => new()
    {
        Preguntas = await db.Database.SqlQueryRaw<PreguntaAdminDto>(SqlPreguntas).ToListAsync(),
        Mensajes = await db.Database.SqlQueryRaw<MensajeAdminDto>(SqlMensajes).ToListAsync(),
        Resenas = await db.Database.SqlQueryRaw<ResenaAdminDto>(SqlResenas).ToListAsync(),
    };

    /// <summary>tipo: pregunta | mensaje | resena. Ocultar exige motivo (CHECK de la base en MENSAJE).</summary>
    public async Task OcultarAsync(string tipo, string id, OcultarDto dto)
    {
        var motivo = dto.Ocultar ? (string.IsNullOrWhiteSpace(dto.Motivo) ? "Moderación" : dto.Motivo.Trim()) : null;
        var n = tipo switch
        {
            "pregunta" => await db.Database.ExecuteSqlAsync($"UPDATE pregunta SET oculta = {dto.Ocultar}, motivo_moderacion = {motivo} WHERE pregunta_id = {Entero(id)}"),
            "mensaje" => await db.Database.ExecuteSqlAsync($"UPDATE mensaje SET oculto = {dto.Ocultar}, motivo_moderacion = {motivo} WHERE mensaje_id = {Entero(id)}"),
            "resena" => await Resena(id,
                (u, item) => db.Database.ExecuteSqlAsync($"UPDATE calificacion_item SET oculta = {dto.Ocultar}, motivo_moderacion = {motivo} WHERE usuario_id = {u} AND item_id = {item}"),
                (u, v) => db.Database.ExecuteSqlAsync($"UPDATE calificacion_vendedor SET oculta = {dto.Ocultar}, motivo_moderacion = {motivo} WHERE usuario_calificador_id = {u} AND usuario_calificado_id = {v}")),
            _ => throw ApiException.Invalido("Tipo de contenido no válido"),
        };
        if (n == 0) throw ApiException.NoEncontrado("El contenido no existe");
    }

    public async Task EliminarContenidoAsync(string tipo, string id)
    {
        var n = tipo switch
        {
            "pregunta" => await db.Database.ExecuteSqlAsync($"DELETE FROM pregunta WHERE pregunta_id = {Entero(id)}"),
            "mensaje" => await EliminarMensaje(Entero(id)),
            "resena" => await Resena(id,
                (u, item) => db.Database.ExecuteSqlAsync($"DELETE FROM calificacion_item WHERE usuario_id = {u} AND item_id = {item}"),
                (u, v) => db.Database.ExecuteSqlAsync($"DELETE FROM calificacion_vendedor WHERE usuario_calificador_id = {u} AND usuario_calificado_id = {v}")),
            _ => throw ApiException.Invalido("Tipo de contenido no válido"),
        };
        if (n == 0) throw ApiException.NoEncontrado("El contenido no existe");
    }

    private async Task<int> EliminarMensaje(int id)
    {
        await db.Database.ExecuteSqlAsync($"UPDATE mensaje SET mensaje_respuesta_a_id = NULL WHERE mensaje_respuesta_a_id = {id}");
        return await db.Database.ExecuteSqlAsync($"DELETE FROM mensaje WHERE mensaje_id = {id}");
    }

    private static int Entero(string id) => int.TryParse(id, out var n) ? n : throw ApiException.Invalido("Id no válido");

    private static Task<int> Resena(string id, Func<string, int, Task<int>> deItem, Func<string, string, Task<int>> deVendedor)
    {
        var partes = id.Split('-');
        if (partes.Length < 4) throw ApiException.Invalido("Id de reseña no válido");
        // i-12345678-9-716  ·  v-12345678-9-87654321-K
        var autor = partes[1] + "-" + partes[2];
        return partes[0] switch
        {
            "i" => deItem(autor, Entero(partes[3])),
            "v" when partes.Length == 5 => deVendedor(autor, partes[3] + "-" + partes[4]),
            _ => throw ApiException.Invalido("Id de reseña no válido"),
        };
    }
}
