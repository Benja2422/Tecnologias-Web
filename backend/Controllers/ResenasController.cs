using backend.DTOs;
using backend.Helpers;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

/// <summary>"Mis reseñas": productos recibidos por calificar y reseñas publicadas.</summary>
[ApiController]
[Route("api/resenas")]
[Authorize(Roles = Roles.Compradores)]
[Produces("application/json")]
public class ResenasController(IResenaService servicio) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<MisResenasDto>> Mias() => Ok(await servicio.MiasAsync(User.Run()));

    [HttpPost]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Crear(ResenaCrearDto dto)
    {
        await servicio.CrearAsync(User.Run(), dto);
        return NoContent();
    }
}
