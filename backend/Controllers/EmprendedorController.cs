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
public class EmprendedorController(IPedidoService pedidos, IEmprendedorService servicio, ICotizacionService cotizaciones, IReclamoService reclamos) : ControllerBase
{
    [HttpGet("pedidos")]
    public async Task<ActionResult<List<PedidoDto>>> Pedidos() => Ok(await pedidos.VentasAsync(User.Run()));

    /// <summary>Avanza el despacho de un pedido (F_AVANZAR_DESPACHO).</summary>
    [HttpPut("pedidos/{id:int}/despacho")]
    public async Task<ActionResult<PedidoDto>> Despacho(int id, DespachoEditarDto dto) =>
        Ok(await pedidos.ActualizarDespachoAsync(id, User.Run(), false, dto));

    [HttpGet("cotizaciones")]
    public async Task<ActionResult<List<CotizacionDto>>> Cotizaciones() => Ok(await cotizaciones.ListarAsync(null, User.Run()));

    /// <summary>Responde una cotización solicitada, con precios ajustados opcionales (F_RESPONDER_COTIZACION).</summary>
    [HttpPut("cotizaciones/{id:int}/respuesta")]
    public async Task<ActionResult<CotizacionDto>> ResponderCotizacion(int id, CotizacionRespuestaDto dto) =>
        Ok(await cotizaciones.ResponderAsync(id, User.Run(), dto));

    [HttpGet("reclamos")]
    public async Task<ActionResult<List<ReclamoDto>>> Reclamos() => Ok(await reclamos.ListarAsync(null, User.Run()));

    /// <summary>Aprueba o rechaza una línea de un reclamo (F_RESOLVER_ITEM_RECLAMO); al aprobar, la base genera el reembolso.</summary>
    [HttpPut("reclamos/{id:int}/items/{itemId:int}")]
    public async Task<ActionResult<ReclamoDto>> ResolverReclamo(int id, int itemId, ReclamoResolverDto dto) =>
        Ok(await reclamos.ResolverAsync(id, itemId, User.Run(), dto.Aprobar));

    [HttpGet("ofertas")]
    public async Task<ActionResult<List<OfertaDto>>> Ofertas() => Ok(await servicio.OfertasAsync(User.Run()));

    [HttpPost("ofertas")]
    public async Task<ActionResult<OfertaDto>> CrearOferta(OfertaCrearDto dto) => Ok(await servicio.CrearOfertaAsync(User.Run(), dto));

    /// <summary>Termina una oferta antes de tiempo.</summary>
    [HttpPut("ofertas/{id:int}/terminar")]
    public async Task<ActionResult<OfertaDto>> TerminarOferta(int id) => Ok(await servicio.TerminarOfertaAsync(User.Run(), id));

    [HttpGet("tarifas")]
    public async Task<ActionResult<TarifasDto>> Tarifas() => Ok(await servicio.TarifasAsync(User.Run()));

    /// <summary>Reemplaza las tarifas de despacho del vendedor (TARIFA_ENVIO).</summary>
    [HttpPut("tarifas")]
    public async Task<ActionResult<TarifasDto>> GuardarTarifas(TarifasDto dto) => Ok(await servicio.GuardarTarifasAsync(User.Run(), dto));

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
