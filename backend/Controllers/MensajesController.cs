using backend.DTOs;
using backend.Helpers;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

/// <summary>Mensajes del usuario con clientes y vendedores.</summary>
[ApiController]
[Route("api/mensajes")]
[Authorize]
[Produces("application/json")]
public class MensajesController(IMensajeService servicio) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<MensajeDto>>> Mios() => Ok(await servicio.MisMensajesAsync(User.Run()));

    [HttpPost]
    public async Task<ActionResult<MensajeDto>> Enviar(MensajeCrearDto dto) => Ok(await servicio.EnviarAsync(User.Run(), dto));

    /// <summary>Marca como leídos los mensajes recibidos de un contacto.</summary>
    [HttpPut("{rut}/leidos")]
    public async Task<IActionResult> Leidos(string rut)
    {
        await servicio.MarcarLeidosAsync(User.Run(), rut);
        return NoContent();
    }

    [HttpGet("contactos/{rut}")]
    public async Task<ActionResult<InterlocutorDto>> Contacto(string rut) => Ok(await servicio.ContactoAsync(rut));
}
