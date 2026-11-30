using backend.DTOs;
using backend.Helpers;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

/// <summary>Cotizaciones del cliente: solicitar, ver, aceptar o rechazar.</summary>
[ApiController]
[Route("api/cotizaciones")]
[Authorize(Roles = Roles.Compradores)]
[Produces("application/json")]
public class CotizacionesController(ICotizacionService servicio) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<CotizacionDto>>> Mias() => Ok(await servicio.ListarAsync(User.Run(), null));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<CotizacionDto>> Obtener(int id)
    {
        var c = await servicio.ObtenerAsync(id);
        return c.ClienteRut == User.Run() ? Ok(c) : throw ApiException.NoEncontrado("La cotización no existe");
    }

    [HttpPost]
    [ProducesResponseType<CotizacionDto>(StatusCodes.Status201Created)]
    public async Task<ActionResult<CotizacionDto>> Crear(CotizacionCrearDto dto)
    {
        var c = await servicio.CrearAsync(User.Run(), dto);
        return CreatedAtAction(nameof(Obtener), new { id = c.Id }, c);
    }

    /// <summary>Acepta o rechaza una cotización respondida (F_DECIDIR_COTIZACION).</summary>
    [HttpPut("{id:int}/decision")]
    public async Task<ActionResult<CotizacionDto>> Decidir(int id, CotizacionDecisionDto dto) =>
        Ok(await servicio.DecidirAsync(id, User.Run(), dto.Aceptar));
}
