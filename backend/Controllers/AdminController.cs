using backend.DTOs;
using backend.Helpers;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

/// <summary>Panel del administrador: cotizaciones, pedidos, empresas, moderación y consultas.</summary>
[ApiController]
[Route("api/admin")]
[Authorize(Roles = Roles.Admin)]
[Produces("application/json")]
public class AdminController(ICotizacionService cotizaciones, IReclamoService reclamos, IAdminService admin, IPedidoService pedidos) : ControllerBase
{
    // ---------- Publicaciones ----------
    [HttpGet("publicaciones")]
    public async Task<ActionResult<List<PublicacionAdminDto>>> Publicaciones() => Ok(await admin.PublicacionesAsync());

    [HttpPost("publicaciones")]
    public async Task<ActionResult<PublicacionAdminDto>> CrearPublicacion(PublicacionAdminCrearDto dto) => Ok(await admin.CrearPublicacionAsync(dto));

    [HttpPut("publicaciones/{id:int}")]
    public async Task<ActionResult<PublicacionAdminDto>> EditarPublicacion(int id, PublicacionAdminEditarDto dto) => Ok(await admin.EditarPublicacionAsync(id, dto));

    /// <summary>Suspende, reactiva, da de baja o restaura una publicación.</summary>
    [HttpPut("publicaciones/{id:int}/estado")]
    public async Task<ActionResult<PublicacionAdminDto>> ModerarPublicacion(int id, ModerarDto dto) => Ok(await admin.ModerarPublicacionAsync(id, dto));

    // ---------- Empresas ----------
    [HttpGet("empresas")]
    public async Task<ActionResult<List<EmpresaAdminDto>>> Empresas() => Ok(await admin.EmpresasAsync());

    [HttpPost("empresas")]
    public async Task<ActionResult<EmpresaAdminDto>> CrearEmpresa(EmpresaAdminGuardarDto dto) => Ok(await admin.GuardarEmpresaAsync(null, dto));

    [HttpPut("empresas/{rut}")]
    public async Task<ActionResult<EmpresaAdminDto>> EditarEmpresa(string rut, EmpresaAdminGuardarDto dto) => Ok(await admin.GuardarEmpresaAsync(rut, dto));

    [HttpPut("empresas/{rut}/suspender")]
    public async Task<ActionResult<EmpresaAdminDto>> SuspenderEmpresa(string rut, SuspenderDto dto) => Ok(await admin.SuspenderEmpresaAsync(rut, dto.Motivo));

    [HttpPut("empresas/{rut}/reactivar")]
    public async Task<ActionResult<EmpresaAdminDto>> ReactivarEmpresa(string rut) => Ok(await admin.SuspenderEmpresaAsync(rut, null));

    [HttpDelete("empresas/{rut}")]
    public async Task<IActionResult> EliminarEmpresa(string rut)
    {
        await admin.EliminarEmpresaAsync(rut);
        return NoContent();
    }

    // ---------- Pedidos ----------
    [HttpGet("pedidos")]
    public async Task<ActionResult<List<PedidoDto>>> Pedidos() => Ok(await pedidos.VentasAsync(null));

    [HttpPut("pedidos/{id:int}/despacho")]
    public async Task<ActionResult<PedidoDto>> Despacho(int id, DespachoEditarDto dto) => Ok(await pedidos.ActualizarDespachoAsync(id, User.Run(), true, dto));

    [HttpPut("pedidos/{id:int}/anular")]
    public async Task<ActionResult<PedidoDto>> Anular(int id, AnularPedidoDto dto) => Ok(await admin.AnularPedidoAsync(id, dto.Motivo));

    [HttpPut("pedidos/{id:int}/restaurar")]
    public async Task<ActionResult<PedidoDto>> Restaurar(int id) => Ok(await admin.AnularPedidoAsync(id, null));

    // ---------- Moderación (preguntas, mensajes y reseñas) ----------
    [HttpGet("moderacion")]
    public async Task<ActionResult<ModeracionDto>> Moderacion() => Ok(await admin.ModeracionAsync());

    /// <summary>Oculta (con motivo) o vuelve a mostrar contenido. tipo: pregunta | mensaje | resena.</summary>
    [HttpPut("moderacion/{tipo}/{id}")]
    public async Task<IActionResult> Ocultar(string tipo, string id, OcultarDto dto)
    {
        await admin.OcultarAsync(tipo, id, dto);
        return NoContent();
    }

    [HttpDelete("moderacion/{tipo}/{id}")]
    public async Task<IActionResult> EliminarContenido(string tipo, string id)
    {
        await admin.EliminarContenidoAsync(tipo, id);
        return NoContent();
    }

    [HttpGet("reclamos")]
    public async Task<ActionResult<List<ReclamoDto>>> Reclamos() => Ok(await reclamos.ListarAsync(null, null));

    [HttpPut("reclamos/{id:int}/items/{itemId:int}")]
    public async Task<ActionResult<ReclamoDto>> ResolverReclamo(int id, int itemId, ReclamoResolverDto dto) =>
        Ok(await reclamos.ResolverAsync(id, itemId, null, dto.Aprobar));

    [HttpGet("cotizaciones")]
    public async Task<ActionResult<List<CotizacionDto>>> Cotizaciones() => Ok(await cotizaciones.ListarAsync(null, null));

    [HttpPut("cotizaciones/{id:int}/estado")]
    public async Task<ActionResult<CotizacionDto>> EstadoCotizacion(int id, EstadoCotizacionDto dto) => Ok(await cotizaciones.CambiarEstadoAsync(id, dto.Estado));

    [HttpPut("cotizaciones/{id:int}/renovar")]
    public async Task<ActionResult<CotizacionDto>> RenovarCotizacion(int id) => Ok(await cotizaciones.RenovarAsync(id));

    [HttpDelete("cotizaciones/{id:int}")]
    public async Task<IActionResult> EliminarCotizacion(int id)
    {
        await cotizaciones.EliminarAsync(id);
        return NoContent();
    }

    /// <summary>Ejecuta F_GESTIONAR_COTIZACIONES: expira las vencidas, reajusta precios y elimina las de 45 días.</summary>
    [HttpPost("cotizaciones/gestionar")]
    public async Task<ActionResult<List<CotizacionDto>>> Gestionar()
    {
        await cotizaciones.GestionarAsync();
        return Ok(await cotizaciones.ListarAsync(null, null));
    }
}
