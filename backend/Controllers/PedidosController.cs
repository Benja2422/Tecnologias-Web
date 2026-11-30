using backend.DTOs;
using backend.Helpers;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

/// <summary>Compras del cliente: costo de envío, confirmar el pedido (con pago y despacho) y "Mis pedidos".</summary>
[ApiController]
[Route("api/pedidos")]
[Authorize]
[Produces("application/json")]
public class PedidosController(IPedidoService servicio) : ControllerBase
{
    /// <summary>Costo de envío del vendedor a una comuna (null = no despacha con ese método).</summary>
    [HttpGet("envio")]
    public async Task<ActionResult<CotizacionEnvioDto>> Envio([FromQuery] string vendedor, [FromQuery] int comunaId, [FromQuery] int subtotal) =>
        Ok(await servicio.CotizarEnvioAsync(Rut.Normalizar(vendedor), comunaId, subtotal));

    /// <summary>Confirma la compra de un vendedor: crea la orden, la paga y crea su despacho.</summary>
    [HttpPost]
    [Authorize(Roles = Roles.Compradores)]
    [ProducesResponseType<PedidoDto>(StatusCodes.Status201Created)]
    public async Task<ActionResult<PedidoDto>> Crear(PedidoCrearDto dto)
    {
        var pedido = await servicio.CrearAsync(User.Run(), dto);
        return CreatedAtAction(nameof(Obtener), new { id = pedido.Id }, pedido);
    }

    [HttpGet]
    public async Task<ActionResult<List<PedidoDto>>> Mios() => Ok(await servicio.MisPedidosAsync(User.Run()));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<PedidoDto>> Obtener(int id) =>
        Ok(await servicio.ObtenerAsync(id, User.Run(), User.IsInRole(Roles.Admin)));
}
