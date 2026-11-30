using backend.DTOs;
using backend.Helpers;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

/// <summary>Panel del emprendedor: pedidos recibidos y su despacho, preguntas, reseñas y empresa.</summary>
[ApiController]
[Route("api/emprendedor")]
[Authorize(Roles = Roles.Emprendedor)]
[Produces("application/json")]
public class EmprendedorController(IPedidoService pedidos, IEmprendedorService servicio) : ControllerBase
{
    [HttpGet("pedidos")]
    public async Task<ActionResult<List<PedidoDto>>> Pedidos() => Ok(await pedidos.VentasAsync(User.Run()));

    /// <summary>Avanza el despacho de un pedido (F_AVANZAR_DESPACHO).</summary>
    [HttpPut("pedidos/{id:int}/despacho")]
    public async Task<ActionResult<PedidoDto>> Despacho(int id, DespachoEditarDto dto) =>
        Ok(await pedidos.ActualizarDespachoAsync(id, User.Run(), false, dto));

    [HttpGet("preguntas")]
    public async Task<ActionResult<List<PreguntaVendedorDto>>> Preguntas() => Ok(await servicio.PreguntasAsync(User.Run()));

    [HttpPut("preguntas/{id:int}/respuesta")]
    public async Task<ActionResult<PreguntaVendedorDto>> Responder(int id, RespuestaDto dto) =>
        Ok(await servicio.ResponderAsync(User.Run(), id, dto.Texto));

    [HttpGet("resenas")]
    public async Task<ActionResult<List<ResenaRecibidaDto>>> Resenas() => Ok(await servicio.ResenasAsync(User.Run()));

    [HttpGet("empresa")]
    public async Task<ActionResult<EmpresaDto?>> Empresa() => Ok(await servicio.EmpresaAsync(User.Run()));

    [HttpPut("empresa")]
    public async Task<ActionResult<EmpresaDto>> GuardarEmpresa(EmpresaEditarDto dto) => Ok(await servicio.GuardarEmpresaAsync(User.Run(), dto));
}
