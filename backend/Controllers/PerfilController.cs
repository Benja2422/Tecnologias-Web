using backend.DTOs;
using backend.Helpers;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

/// <summary>Perfil del usuario autenticado: datos personales, correos, teléfonos y contraseña.</summary>
[ApiController]
[Route("api/perfil")]
[Authorize]
[Produces("application/json")]
public class PerfilController(IPerfilService servicio) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PerfilDto>> Obtener() => Ok(await servicio.ObtenerAsync(User.Run()));

    [HttpPut]
    public async Task<ActionResult<PerfilDto>> Actualizar(PerfilEditarDto dto) => Ok(await servicio.ActualizarAsync(User.Run(), dto));

    [HttpPost("correos")]
    public async Task<ActionResult<PerfilDto>> AgregarCorreo(CorreoCrearDto dto) => Ok(await servicio.AgregarCorreoAsync(User.Run(), dto));

    [HttpPut("correos/{correo}/principal")]
    public async Task<ActionResult<PerfilDto>> PrincipalCorreo(string correo) => Ok(await servicio.PrincipalCorreoAsync(User.Run(), correo));

    [HttpDelete("correos/{correo}")]
    public async Task<ActionResult<PerfilDto>> EliminarCorreo(string correo) => Ok(await servicio.EliminarCorreoAsync(User.Run(), correo));

    [HttpPost("telefonos")]
    public async Task<ActionResult<PerfilDto>> AgregarTelefono(TelefonoCrearDto dto) => Ok(await servicio.AgregarTelefonoAsync(User.Run(), dto));

    [HttpPut("telefonos/{numero:int}/principal")]
    public async Task<ActionResult<PerfilDto>> PrincipalTelefono(int numero) => Ok(await servicio.PrincipalTelefonoAsync(User.Run(), numero));

    [HttpDelete("telefonos/{numero:int}")]
    public async Task<ActionResult<PerfilDto>> EliminarTelefono(int numero) => Ok(await servicio.EliminarTelefonoAsync(User.Run(), numero));

    /// <summary>Cambia la contraseña: verifica la actual con bcrypt y guarda el hash de la nueva.</summary>
    [HttpPut("contrasena")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> CambiarContrasena(CambioContrasenaDto dto)
    {
        await servicio.CambiarContrasenaAsync(User.Run(), dto);
        return NoContent();
    }
}
