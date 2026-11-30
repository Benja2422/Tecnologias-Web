using System.ComponentModel.DataAnnotations;

namespace backend.DTOs;

/// <summary>Mensaje (MENSAJE) visto por uno de sus participantes.</summary>
public class MensajeDto
{
    public int Id { get; set; }
    public string Contenido { get; set; } = "";
    /// <summary>Enviado, Entregado o Leido.</summary>
    public string Estado { get; set; } = "";
    public DateTime FechaEnvio { get; set; }
    public bool Mio { get; set; }
    public int? RespuestaA { get; set; }
    /// <summary>La otra persona de la conversación.</summary>
    public string OtroRut { get; set; } = "";
    public string OtroNombre { get; set; } = "";
    public string OtroRol { get; set; } = "";
}

public class MensajeCrearDto
{
    [Required(ErrorMessage = "Indica el destinatario")]
    public string Destinatario { get; set; } = "";

    [Required(ErrorMessage = "Escribe un mensaje"), MaxLength(500, ErrorMessage = "El mensaje admite hasta 500 caracteres")]
    public string Contenido { get; set; } = "";

    public int? RespuestaA { get; set; }
}

public class InterlocutorDto
{
    public string Rut { get; set; } = "";
    public string Nombre { get; set; } = "";
    public string Rol { get; set; } = "";
}
