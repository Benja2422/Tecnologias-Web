using backend.DTOs;
using backend.Helpers;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

/// <summary>CRUD del perfil Cliente: direcciones de despacho del usuario autenticado.</summary>
[ApiController]
[Route("api/direcciones")]
[Authorize(Roles = Roles.Compradores)]
[Produces("application/json")]
public class DireccionesController(IDireccionService servicio) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<DireccionDto>>> Listar() => Ok(await servicio.ListarAsync(User.Run()));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<DireccionDto>> Obtener(int id) => Ok(await servicio.ObtenerAsync(User.Run(), id));

    [HttpPost]
    [ProducesResponseType<DireccionDto>(StatusCodes.Status201Created)]
    public async Task<ActionResult<DireccionDto>> Crear(DireccionGuardarDto dto)
    {
        var creada = await servicio.CrearAsync(User.Run(), dto);
        return CreatedAtAction(nameof(Obtener), new { id = creada.Id }, creada);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<DireccionDto>> Actualizar(int id, DireccionGuardarDto dto) =>
        Ok(await servicio.ActualizarAsync(User.Run(), id, dto));

    /// <summary>Da de baja la dirección. No se puede eliminar la única dirección activa.</summary>
    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Eliminar(int id)
    {
        await servicio.EliminarAsync(User.Run(), id);
        return NoContent();
    }
}

/// <summary>Comunas para los formularios de dirección (público).</summary>
[ApiController]
[Route("api/comunas")]
[AllowAnonymous]
[Produces("application/json")]
public class ComunasController(IDireccionService servicio) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<ComunaDto>>> Listar([FromQuery] int? regionId) =>
        Ok(await servicio.ComunasAsync(regionId));
}
