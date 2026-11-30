using backend.DTOs;
using backend.Helpers;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

/// <summary>Lista de deseos del usuario autenticado.</summary>
[ApiController]
[Route("api/favoritos")]
[Authorize]
[Produces("application/json")]
public class FavoritosController(IFavoritoService servicio) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<ItemCatalogoDto>>> Listar() => Ok(await servicio.ListarAsync(User.Run()));

    [HttpPost("{itemId:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Agregar(int itemId)
    {
        await servicio.AgregarAsync(User.Run(), itemId);
        return NoContent();
    }

    [HttpDelete("{itemId:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Quitar(int itemId)
    {
        await servicio.QuitarAsync(User.Run(), itemId);
        return NoContent();
    }
}
