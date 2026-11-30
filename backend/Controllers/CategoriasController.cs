using backend.DTOs;
using backend.Helpers;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

/// <summary>CRUD del perfil Administrador: categorías. Consultarlas es público; modificarlas solo el Admin.</summary>
[ApiController]
[Route("api/categorias")]
[Authorize(Roles = Roles.Admin)]
[Produces("application/json")]
public class CategoriasController(ICategoriaService servicio) : ControllerBase
{
    /// <summary>Lista las categorías. tipo = Producto | Servicio (opcional).</summary>
    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<List<CategoriaDto>>> Listar([FromQuery] string? tipo) =>
        Ok(await servicio.ListarAsync(tipo));

    [HttpGet("{id:int}")]
    [AllowAnonymous]
    public async Task<ActionResult<CategoriaDto>> Obtener(int id) => Ok(await servicio.ObtenerAsync(id));

    [HttpPost]
    [ProducesResponseType<CategoriaDto>(StatusCodes.Status201Created)]
    public async Task<ActionResult<CategoriaDto>> Crear(CategoriaGuardarDto dto)
    {
        var creada = await servicio.CrearAsync(dto);
        return CreatedAtAction(nameof(Obtener), new { id = creada.Id }, creada);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<CategoriaDto>> Actualizar(int id, CategoriaGuardarDto dto) =>
        Ok(await servicio.ActualizarAsync(id, dto));

    /// <summary>Elimina la categoría si no tiene subcategorías ni publicaciones.</summary>
    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Eliminar(int id)
    {
        await servicio.EliminarAsync(id);
        return NoContent();
    }
}
