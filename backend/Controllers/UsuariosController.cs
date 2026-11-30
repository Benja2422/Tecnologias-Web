using backend.DTOs;
using backend.Helpers;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

/// <summary>CRUD del perfil Administrador: cuentas de usuario.</summary>
[ApiController]
[Route("api/usuarios")]
[Authorize(Roles = Roles.Admin)]
[Produces("application/json")]
public class UsuariosController(IUsuarioService servicio) : ControllerBase
{
    /// <summary>Lista paginada. Filtros: buscar (nombre, RUT o correo), rol (Cliente|Emprendedor|Admin), estado (Activo|Suspendido).</summary>
    [HttpGet]
    public async Task<ActionResult<PaginaDto<UsuarioDto>>> Listar(
        [FromQuery] string? buscar, [FromQuery] string? rol, [FromQuery] string? estado,
        [FromQuery] int pagina = 1, [FromQuery] int tamano = 20) =>
        Ok(await servicio.ListarAsync(buscar, rol, estado, pagina, tamano));

    [HttpGet("{rut}")]
    public async Task<ActionResult<UsuarioDto>> Obtener(string rut) => Ok(await servicio.ObtenerAsync(rut));

    [HttpPost]
    [ProducesResponseType<UsuarioDto>(StatusCodes.Status201Created)]
    public async Task<ActionResult<UsuarioDto>> Crear(UsuarioCrearDto dto)
    {
        var creado = await servicio.CrearAsync(dto);
        return CreatedAtAction(nameof(Obtener), new { rut = creado.Rut }, creado);
    }

    /// <summary>Edita datos, rol y estado. Para suspender: Estado = "Suspendido" con MotivoSuspension.</summary>
    [HttpPut("{rut}")]
    public async Task<ActionResult<UsuarioDto>> Actualizar(string rut, UsuarioEditarDto dto) =>
        Ok(await servicio.ActualizarAsync(rut, dto, User.Run()));

    /// <summary>Elimina una cuenta sin pedidos ni publicaciones.</summary>
    [HttpDelete("{rut}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Eliminar(string rut)
    {
        await servicio.EliminarAsync(rut, User.Run());
        return NoContent();
    }
}
