using System.Security.Claims;
using backend.DTOs;
using backend.Helpers;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

/// <summary>CRUD del perfil Emprendedor: sus publicaciones. El catálogo y el detalle son públicos.</summary>
[ApiController]
[Route("api/publicaciones")]
[Authorize(Roles = Roles.Emprendedor)]
[Produces("application/json")]
public class PublicacionesController(IPublicacionService servicio) : ControllerBase
{
    /// <summary>Catálogo público de publicaciones activas (paginado).</summary>
    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<PaginaDto<PublicacionDto>>> Catalogo(
        [FromQuery] string? buscar, [FromQuery] int? categoriaId,
        [FromQuery] int pagina = 1, [FromQuery] int tamano = 20) =>
        Ok(await servicio.CatalogoAsync(buscar, categoriaId, pagina, tamano));

    /// <summary>Publicaciones del emprendedor autenticado (en cualquier estado, salvo eliminadas).</summary>
    [HttpGet("mias")]
    public async Task<ActionResult<List<PublicacionDto>>> Mias() => Ok(await servicio.MiasAsync(User.Run()));

    [HttpGet("{id:int}")]
    [AllowAnonymous]
    public async Task<ActionResult<PublicacionDto>> Obtener(int id)
    {
        var run = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return Ok(await servicio.ObtenerAsync(id, run, User.IsInRole(Roles.Admin)));
    }

    [HttpPost]
    [ProducesResponseType<PublicacionDto>(StatusCodes.Status201Created)]
    public async Task<ActionResult<PublicacionDto>> Crear(PublicacionCrearDto dto)
    {
        var creada = await servicio.CrearAsync(User.Run(), dto);
        return CreatedAtAction(nameof(Obtener), new { id = creada.Id }, creada);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<PublicacionDto>> Actualizar(int id, PublicacionEditarDto dto) =>
        Ok(await servicio.ActualizarAsync(User.Run(), id, dto));

    /// <summary>Elimina la publicación (baja lógica).</summary>
    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Eliminar(int id)
    {
        await servicio.EliminarAsync(User.Run(), id);
        return NoContent();
    }
}
