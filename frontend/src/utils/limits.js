// Largos máximos de los campos de texto, iguales a los de la base de datos (create_tables).
// Si el formulario deja escribir más, la base rechaza el registro al guardarlo.
export const LIMITS = {
  personName: 40,        // USUARIO.Nombre / Apellido
  companyName: 32,       // EMPRESA.Nombre
  companyActivity: 100,  // EMPRESA.Giro_empresa
  website: 64,           // EMPRESA.Pagina_web
  email: 128,            // CORREO.Correo
  street: 64,            // DIRECCION.Calle
  streetNumber: 6,       // DIRECCION.Numero (solo dígitos)
  apartment: 32,         // DIRECCION.Depto
  sector: 64,            // DIRECCION.Sector
  reference: 128,        // DIRECCION.Referencia
  addressLabel: 32,      // DIRECCION.Etiqueta
  publicationName: 128,  // PUBLICACION.Nombre
  description: 512,      // PUBLICACION.Descripcion
  question: 128,         // PREGUNTA.Texto_pregunta
  answer: 128,           // PREGUNTA.Texto_respuesta
  review: 256,           // CALIFICACION_*.Comentario
  message: 500,          // MENSAJE.Contenido
  quoteMessage: 256,     // COTIZACION.Mensaje_cliente
  quoteReply: 256,       // COTIZACION.Respuesta_vendedor
  moderationNote: 80,    // va junto al motivo en Motivo_moderacion (128)
};
