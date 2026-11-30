using backend.DTOs;
using backend.Helpers;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

/// <summary>Catálogo público de la tienda: listado (inicio, categorías, búsqueda) y detalle de producto o servicio.</summary>
[ApiController]
[Route("api/catalogo")]
[AllowAnonymous]
[Produces("application/json")]
public class CatalogoController(ICatalogoService servicio) : ControllerBase
{
    /// <summary>Publicaciones activas. tipo = Producto | Servicio; categoriaId incluye sus subcategorías; ids = 1,2,3.</summary>
    [HttpGet]
    public async Task<ActionResult<List<ItemCatalogoDto>>> Listar(
        [FromQuery] string? tipo, [FromQuery] int? categoriaId, [FromQuery] string? buscar, [FromQuery] string? ids)
    {
        int[]? lista = string.IsNullOrWhiteSpace(ids) ? null
            : ids.Split(',', StringSplitOptions.RemoveEmptyEntries).Select(s => int.TryParse(s, out var n) ? n : 0).Where(n => n > 0).ToArray();
        return Ok(await servicio.ListarAsync(tipo, categoriaId, buscar, lista));
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<PublicacionDetalleDto>> Detalle(int id) => Ok(await servicio.DetalleAsync(id));

    /// <summary>Publica una pregunta sobre la publicación (requiere sesión).</summary>
    [HttpPost("{id:int}/preguntas")]
    [Authorize]
    [ProducesResponseType<PreguntaDto>(StatusCodes.Status201Created)]
    public async Task<ActionResult<PreguntaDto>> Preguntar(int id, PreguntaCrearDto dto)
    {
        var creada = await servicio.PreguntarAsync(id, User.Run(), dto.Texto);
        return StatusCode(StatusCodes.Status201Created, creada);
    }
}
