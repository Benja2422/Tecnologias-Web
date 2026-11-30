using System.Security.Claims;
using backend.DTOs;
using backend.Helpers;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

/// <summary>Inicio de sesión y registro. Devuelven un JWT que se envía en "Authorization: Bearer {token}".</summary>
[ApiController]
[Route("api/auth")]
[Produces("application/json")]
public class AuthController(IAuthService auth, IUsuarioService usuarios) : ControllerBase
{
    /// <summary>Inicia sesión con RUT y contraseña.</summary>
    [HttpPost("login")]
    [AllowAnonymous]
    [ProducesResponseType<LoginResponse>(StatusCodes.Status200OK)]
    public async Task<ActionResult<LoginResponse>> Login(LoginRequest req) => Ok(await auth.LoginAsync(req));

    /// <summary>Crea una cuenta de cliente (o de emprendedor si QuiereVender = true) e inicia sesión.</summary>
    [HttpPost("registro")]
    [AllowAnonymous]
    [ProducesResponseType<LoginResponse>(StatusCodes.Status201Created)]
    public async Task<ActionResult<LoginResponse>> Registro(RegistroRequest req)
    {
        var respuesta = await auth.RegistrarAsync(req);
        return CreatedAtAction(nameof(Perfil), respuesta);
    }

    /// <summary>Datos del usuario dueño del token.</summary>
    [HttpGet("perfil")]
    [Authorize]
    public async Task<ActionResult<UsuarioDto>> Perfil() => Ok(await usuarios.ObtenerAsync(User.Run()));
}
