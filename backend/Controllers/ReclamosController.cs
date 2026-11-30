using backend.DTOs;
using backend.Helpers;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

/// <summary>Reclamos del cliente: devoluciones (D) y reembolsos (R) sobre pedidos completados.</summary>
[ApiController]
[Route("api/reclamos")]
[Authorize(Roles = Roles.Compradores)]
[Produces("application/json")]
public class ReclamosController(IReclamoService servicio) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<ReclamoDto>>> Mios() => Ok(await servicio.ListarAsync(User.Run(), null));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<ReclamoDto>> Obtener(int id)
    {
        var r = await servicio.ObtenerAsync(id);
        return r.ClienteRut == User.Run() ? Ok(r) : throw ApiException.NoEncontrado("El reclamo no existe");
    }

    /// <summary>Abre un reclamo con sus productos (F_ABRIR_RECLAMO + F_AGREGAR_ITEM_RECLAMO).</summary>
    [HttpPost]
    [ProducesResponseType<ReclamoDto>(StatusCodes.Status201Created)]
    public async Task<ActionResult<ReclamoDto>> Crear(ReclamoCrearDto dto)
    {
        var r = await servicio.CrearAsync(User.Run(), dto);
        return CreatedAtAction(nameof(Obtener), new { id = r.Id }, r);
    }
}
