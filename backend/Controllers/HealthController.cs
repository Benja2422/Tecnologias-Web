using backend.Data;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

/// <summary>Prueba de vida de la API y de la conexión con la base (para el ping desde otra máquina).</summary>
[ApiController]
[Route("api/[controller]")]
public class HealthController(TodoMartContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Get() => Ok(new
    {
        status = "ok",
        servicio = "TodoMart API",
        baseDeDatos = await db.Database.CanConnectAsync() ? "conectada" : "sin conexión",
        maquina = Environment.MachineName,
        fecha = DateTime.UtcNow,
    });
}
