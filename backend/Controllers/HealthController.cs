using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

/// <summary>Endpoint de prueba para verificar que la API responde (ping desde otra máquina).</summary>
[ApiController]
[Route("api/[controller]")]
public class HealthController : ControllerBase
{
    [HttpGet]
    public IActionResult Get() => Ok(new
    {
        status = "ok",
        servicio = "TodoMart API",
        fecha = DateTime.UtcNow
    });
}
