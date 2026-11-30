using backend.Data;
using backend.DTOs;
using backend.Helpers;
using Microsoft.EntityFrameworkCore;

namespace backend.Services;

public interface IPedidoService
{
    Task<CotizacionEnvioDto> CotizarEnvioAsync(string vendedorRut, int comunaId, int subtotal);
    Task<PedidoDto> CrearAsync(string run, PedidoCrearDto dto);
    Task<List<PedidoDto>> MisPedidosAsync(string run);
    Task<PedidoDto> ObtenerAsync(int id, string run, bool esAdmin);
    Task<List<PedidoDto>> VentasAsync(string? vendedor);
    Task<PedidoDto> ActualizarDespachoAsync(int id, string run, bool esAdmin, DespachoEditarDto dto);
}

/// <summary>
/// Compras. Usa las funciones de la base: F_CREAR_ORDEN, F_AGREGAR_ITEM_ORDEN (precio vigente, un solo vendedor,
/// edad mínima), F_COSTO_ENVIO_ZONA (tarifa del vendedor) y F_CONFIRMAR_ORDEN (descuenta el stock).
/// </summary>
public class PedidoService(TodoMartContext db, ICotizacionService cotizaciones) : IPedidoService
{
    public async Task<CotizacionEnvioDto> CotizarEnvioAsync(string vendedorRut, int comunaId, int subtotal)
    {
        var r = await db.Database.SqlQuery<CotizacionEnvioDto>($"""
            SELECT F_COSTO_ENVIO_ZONA({vendedorRut}, {comunaId}, 'Estándar', {subtotal}, 0) AS "Estandar",
                   F_COSTO_ENVIO_ZONA({vendedorRut}, {comunaId}, 'Express', {subtotal}, 0) AS "Express"
            """).ToListAsync();
        return r[0];
    }

    public async Task<PedidoDto> CrearAsync(string run, PedidoCrearDto dto)
    {
        // Pagar una cotización aceptada: se compran sus líneas a los precios cotizados
        CotizacionDto? cot = null;
        if (dto.CotizacionId is int cid)
        {
            cot = await cotizaciones.ObtenerAsync(cid);
            if (cot.ClienteRut != run) throw ApiException.NoEncontrado("La cotización no existe");
            if (cot.Estado != "Aceptada por el cliente") throw ApiException.Invalido("Solo se puede pagar una cotización aceptada");
            if (cot.OrdenId is not null) throw ApiException.Conflicto($"Esta cotización ya se pagó con el pedido #{cot.OrdenId}");
            dto.Items = cot.Items.Select(l => new LineaPedidoDto { ItemId = l.ItemId, Cantidad = l.Cantidad }).ToList();
        }
        if (dto.Items.Count == 0) throw ApiException.Invalido("El pedido no tiene productos");

        var itemIds = dto.Items.Select(i => i.ItemId).Distinct().ToArray();
        if (itemIds.Length != dto.Items.Count) throw ApiException.Invalido("Hay ítems repetidos en el pedido");
        var productos = await db.ItemProductos.Where(p => itemIds.Contains(p.ItemId)).CountAsync();
        var conDespacho = productos > 0 && dto.MetodoEnvio is not null;

        Models.Direccion? direccion = null;
        if (conDespacho)
        {
            direccion = await db.Direcciones.AsNoTracking()
                .FirstOrDefaultAsync(d => d.DireccionId == dto.DireccionId && d.UsuarioId == run && d.Estado == "Activo")
                ?? throw ApiException.Invalido("Elige una dirección de despacho válida");
        }

        await using var tx = await db.Database.BeginTransactionAsync();

        var ordenId = (await db.Database.SqlQuery<int>($"SELECT F_CREAR_ORDEN({run}) AS \"Value\"").ToListAsync())[0];
        foreach (var l in dto.Items)
            await db.Database.ExecuteSqlAsync($"SELECT F_AGREGAR_ITEM_ORDEN({ordenId}, {l.ItemId}, {l.Cantidad})");

        if (cot is not null)
        {
            // TRG_PRECIO_VIGENTE fija el precio vigente; la rebaja cotizada queda como descuento de la línea
            foreach (var l in cot.Items)
                await db.Database.ExecuteSqlAsync($"""
                    UPDATE item_orden SET descuento_aplicado = GREATEST(0, (precio - {l.Precio}) * cantidad)
                    WHERE orden_id = {ordenId} AND item_id = {l.ItemId}
                    """);
            var nota = CotizacionService.NotaPago(cot.Id);
            await db.Database.ExecuteSqlAsync($"UPDATE orden SET nota = {nota} WHERE orden_id = {ordenId}");
        }

        if (conDespacho)
        {
            var o = (await db.Database.SqlQuery<OrdenFila>($"""
                SELECT vendedor_id AS "VendedorId", subtotal AS "Subtotal" FROM orden WHERE orden_id = {ordenId}
                """).ToListAsync())[0];
            var tarifa = (await db.Database.SqlQuery<int?>($"""
                SELECT F_COSTO_ENVIO_ZONA({o.VendedorId}, {direccion!.ComunaId}, {dto.MetodoEnvio}, {o.Subtotal}, 0) AS "Value"
                """).ToListAsync())[0]
                ?? throw ApiException.Invalido($"El vendedor no hace envíos {dto.MetodoEnvio} a esa comuna. Elige otro método o dirección");
            await db.Database.ExecuteSqlAsync($"UPDATE orden SET tarifa_envio = {tarifa} WHERE orden_id = {ordenId}");
        }

        var total = (await db.Database.SqlQuery<int>($"SELECT F_CONFIRMAR_ORDEN({ordenId}) AS \"Value\"").ToListAsync())[0];

        var p = dto.Pago!;
        var tarjeta = p.Metodo != "Transferencia";
        if (tarjeta && (string.IsNullOrWhiteSpace(p.Marca) || p.Digitos is null))
            throw ApiException.Invalido("Indica la marca y los últimos 4 dígitos de la tarjeta");
        var codigo = $"TM-{DateTime.Now:yyyyMMddHHmmss}-{ordenId}";
        await db.Database.ExecuteSqlAsync($"""
            INSERT INTO pago (metodo, banco, marca_tarjeta, digitos_tarjeta, codigo_transaccion, fecha, estado, monto, orden_id)
            VALUES ({p.Metodo}, {(tarjeta ? null : p.Banco ?? "Transferencia bancaria")}, {(tarjeta ? p.Marca : null)},
                    {(tarjeta ? p.Digitos : null)}, {codigo}, CURRENT_DATE, 'Aprobado', {total}, {ordenId})
            """);

        if (conDespacho)
            await db.Database.ExecuteSqlAsync($"""
                INSERT INTO despacho (estado, direccion_id, orden_id, metodo_envio)
                VALUES ('En Preparación', {direccion!.DireccionId}, {ordenId}, {dto.MetodoEnvio})
                """);

        await tx.CommitAsync();
        return await ObtenerAsync(ordenId, run, false);
    }

    public async Task<List<PedidoDto>> MisPedidosAsync(string run) => await Cargar(run, null);

    /// <summary>Pedidos recibidos por un emprendedor (o todos, para el administrador, con vendedor = null).</summary>
    public async Task<List<PedidoDto>> VentasAsync(string? vendedor) => await Cargar(null, null, vendedor ?? "*");

    /// <summary>
    /// Avanza el despacho con F_AVANZAR_DESPACHO. TRG_DESPACHO_ESTADO impide retroceder y exige empresa y
    /// número de seguimiento para "Enviado" / "Entregado".
    /// </summary>
    public async Task<PedidoDto> ActualizarDespachoAsync(int id, string run, bool esAdmin, DespachoEditarDto dto)
    {
        var pedido = await ObtenerAsync(id, run, esAdmin);
        if (!esAdmin && pedido.VendedorRut != run) throw ApiException.Prohibido("Solo el vendedor del pedido puede actualizar su despacho");
        var despachoId = (await db.Database.SqlQuery<int?>($"""
            SELECT MAX(despacho_id) AS "Value" FROM despacho WHERE orden_id = {id}
            """).ToListAsync())[0] ?? throw ApiException.Invalido("Este pedido no tiene despacho (retiro en tienda o solo servicios)");
        var estado = dto.Estado switch
        {
            "En preparación" => "En Preparación",
            "Enviado" => "Despachado",
            "En reparto" => "En reparto",
            "Entregado" => "Entregado",
            _ => throw ApiException.Invalido("Estado de despacho no válido"),
        };
        var empresa = string.IsNullOrWhiteSpace(dto.Empresa) ? null : dto.Empresa.Trim();
        var codigo = string.IsNullOrWhiteSpace(dto.Codigo) ? null : dto.Codigo.Trim();
        await db.Database.ExecuteSqlAsync($"SELECT F_AVANZAR_DESPACHO({despachoId}, {estado}, {empresa}, {codigo})");
        return await ObtenerAsync(id, run, true);
    }

    public async Task<PedidoDto> ObtenerAsync(int id, string run, bool esAdmin)
    {
        var p = (await Cargar(null, id)).FirstOrDefault() ?? throw ApiException.NoEncontrado("El pedido no existe");
        if (!esAdmin && p.ClienteRut != run && p.VendedorRut != run) throw ApiException.NoEncontrado("El pedido no existe");
        return p;
    }

    /// <summary>Pedidos completados o cancelados (los carritos pendientes no se muestran).</summary>
    private async Task<List<PedidoDto>> Cargar(string? cliente, int? id, string? vendedor = null)
    {
        if (vendedor == "*") vendedor = null; // administrador: todos los pedidos
        var pedidos = await db.Database.SqlQuery<PedidoDto>($"""
            SELECT o.orden_id AS "Id", o.fecha AS "Fecha", v.estado_pedido AS "EstadoPedido", o.estado AS "EstadoOrden",
                   o.subtotal AS "Subtotal", o.descuento_total AS "Descuento", o.iva AS "Iva", o.tarifa_envio AS "Envio",
                   o.total AS "Total", o.nota AS "Nota",
                   o.usuario_id AS "ClienteRut", uc.nombre || ' ' || uc.apellido AS "Cliente",
                   o.vendedor_id AS "VendedorRut",
                   COALESCE((SELECT e.nombre FROM empresa e WHERE e.usuario_id = o.vendedor_id ORDER BY e.rut LIMIT 1), uv.nombre || ' ' || uv.apellido) AS "Vendedor",
                   v.metodo_envio AS "MetodoEnvio", d.estado AS "EstadoDespacho", v.empresa_transporte AS "EmpresaTransporte",
                   v.codigo_seguimiento AS "CodigoSeguimiento", v.fecha_despacho AS "FechaDespacho", v.fecha_entrega AS "FechaEntrega",
                   d.direccion_id AS "DireccionId",
                   pg.metodo AS "MetodoPago", pg.marca_tarjeta AS "MarcaTarjeta", pg.digitos_tarjeta AS "DigitosTarjeta",
                   pg.banco AS "Banco", pg.codigo_transaccion AS "CodigoTransaccion"
            FROM orden o
            JOIN v_estado_pedido v ON v.orden_id = o.orden_id
            JOIN usuario uc ON uc.run = o.usuario_id
            LEFT JOIN usuario uv ON uv.run = o.vendedor_id
            LEFT JOIN LATERAL (SELECT * FROM despacho de WHERE de.orden_id = o.orden_id ORDER BY de.despacho_id DESC LIMIT 1) d ON TRUE
            LEFT JOIN LATERAL (SELECT * FROM pago pa WHERE pa.orden_id = o.orden_id ORDER BY pa.pago_id DESC LIMIT 1) pg ON TRUE
            WHERE o.estado <> 'Pendiente'
              AND ({cliente}::text IS NULL OR o.usuario_id = {cliente}::text)
              AND ({id}::int IS NULL OR o.orden_id = {id}::int)
              AND ({vendedor}::text IS NULL OR o.vendedor_id = {vendedor}::text)
            ORDER BY o.fecha DESC, o.orden_id DESC
            """).ToListAsync();
        if (pedidos.Count == 0) return pedidos;

        var ids = pedidos.Select(p => p.Id).ToArray();
        var lineas = await db.Database.SqlQuery<LineaFila>($"""
            SELECT io.orden_id AS "OrdenId", io.item_id AS "ItemId", p.publicacion_id AS "PublicacionId", p.nombre AS "Nombre",
                   CASE WHEN c.tipo = 'S' THEN 'Servicio' ELSE 'Producto' END AS "Tipo",
                   COALESCE((SELECT string_agg(initcap(replace(k, '_', ' ')) || ': ' || v, ' · ') FROM jsonb_each_text(i.caracteristicas) AS j(k, v)
                             WHERE k NOT IN ('sku', 'sku_variante', 'stock_minimo', 'largo_cm', 'ancho_cm', 'alto_cm', 'material', 'unidad', 'duracion')), '') AS "Detalle",
                   io.cantidad AS "Cantidad", io.precio AS "PrecioLista",
                   ROUND((io.precio * io.cantidad - io.descuento_aplicado)::NUMERIC / NULLIF(io.cantidad, 0))::INT AS "Precio"
            FROM item_orden io JOIN item i ON i.item_id = io.item_id
            JOIN publicacion p ON p.publicacion_id = i.publicacion_id JOIN categoria c ON c.categoria_id = p.categoria_id
            WHERE io.orden_id = ANY({ids})
            ORDER BY io.orden_id, io.item_id
            """).ToListAsync();
        var dirIds = pedidos.Where(p => p.DireccionId != null).Select(p => p.DireccionId!.Value).Distinct().ToList();
        var direcciones = await db.Direcciones.Where(d => dirIds.Contains(d.DireccionId)).Select(d => new DireccionDto
        {
            Id = d.DireccionId, Calle = d.Calle, Numero = d.Numero, Depto = d.Depto, Sector = d.Sector, Referencia = d.Referencia,
            Etiqueta = d.Etiqueta, EsPrincipal = d.EsPrincipal, ComunaId = d.ComunaId, Comuna = d.Comuna.Nombre,
            Region = d.Comuna.Provincia.Region.Nombre,
        }).ToDictionaryAsync(d => d.Id);

        foreach (var p in pedidos)
        {
            p.Items = lineas.Where(l => l.OrdenId == p.Id).Select(l => new LineaPedidoDetalleDto
            {
                ItemId = l.ItemId, PublicacionId = l.PublicacionId, Nombre = l.Nombre, Tipo = l.Tipo, Detalle = l.Detalle,
                Cantidad = l.Cantidad, Precio = l.Precio, PrecioLista = l.PrecioLista,
            }).ToList();
            if (p.DireccionId is int dir && direcciones.TryGetValue(dir, out var d)) p.Direccion = d;
        }
        return pedidos;
    }

    private class OrdenFila
    {
        public string VendedorId { get; set; } = "";
        public int Subtotal { get; set; }
    }

    private class LineaFila
    {
        public int OrdenId { get; set; }
        public int ItemId { get; set; }
        public int PublicacionId { get; set; }
        public string Nombre { get; set; } = "";
        public string Tipo { get; set; } = "";
        public string Detalle { get; set; } = "";
        public int Cantidad { get; set; }
        public int Precio { get; set; }
        public int PrecioLista { get; set; }
    }
}
