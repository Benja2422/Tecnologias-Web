// Empresas y emprendedores de la plataforma (vista del administrador). La empresa del panel de emprendedor
// ("Comercial SpA") viene de SellerContext. Reemplazar por src/services cuando exista el backend.
import { formatRut } from './validators';
import { companyId } from './companiesAdmin';

// RUT con su dígito verificador correcto
const rut = (body) => {
  let s = 0; let m = 2;
  for (const d of String(body).split('').reverse()) { s += Number(d) * m; m = m === 7 ? 2 : m + 1; }
  const r = 11 - (s % 11);
  return formatRut(`${body}${r === 11 ? '0' : r === 10 ? 'K' : r}`);
};
const store = (id, name, street, number, commune, region) => ({ id, name, street, number, commune, region });
const day = (y, m, d) => new Date(y, m - 1, d, 10).toISOString();

// [nombre, rut, giro, correo, web, teléfono, dueño, run, nacimiento, tiendas, alta]
const RAW = [
  ['TechStore', 76123450, 'Venta de computadores y accesorios', 'ventas@techstore.cl', 'www.techstore.cl', '2 2555 0101', 'Andrés Olivares Riquelme', 13456789, '12/05/1982', [store('t1', 'Local Providencia', 'Av. Providencia', '1550', 'Providencia', 'Metropolitana de Santiago')], day(2025, 3, 2)],
  ['ElectroHogar SpA', 76234561, 'Venta de electrodomésticos', 'contacto@electrohogar.cl', 'electrohogar.cl', '2 2444 8800', 'Patricia Lagos Muñoz', 11234567, '03/09/1975', [store('e1', 'Sala de ventas', 'Avenida Los Leones', '1200', 'Providencia', 'Metropolitana de Santiago'), store('e2', 'Sucursal Concepción', "Av. O'Higgins", '640', 'Concepción', 'Biobío')], day(2025, 1, 15)],
  ['Muebles del Sur', 76345672, 'Fabricación y venta de muebles', 'hola@mueblesdelsur.cl', null, '65 225 4410', 'Héctor Barría Cárcamo', 9876543, '28/02/1961', [store('m1', 'Taller y sala de ventas', 'Camino a Chinquihue km 3', '120', 'Puerto Montt', 'Los Lagos')], day(2024, 11, 20)],
  ['TecnoPlus Ltda.', 76456783, 'Comercio de equipos tecnológicos', 'ventas@tecnoplus.cl', 'www.tecnoplus.cl', '55 245 9000', 'Rodrigo Castillo Vera', 15678901, '19/07/1987', [], day(2025, 6, 8)],
  ['Libros Austral', 76567894, 'Librería', 'libros@austral.cl', null, '63 221 3344', 'Marta Ojeda Paredes', 8765432, '11/11/1958', [store('l1', 'Librería', 'General Lagos', '1460', 'Valdivia', 'Los Ríos')], day(2024, 9, 1)],
  ['CleanPro SpA', 76678905, 'Servicios de limpieza', 'agenda@cleanpro.cl', 'cleanpro.cl', '9 7654 3210', 'Daniela Pérez Soto', 17890123, '05/03/1991', [], day(2025, 4, 11)],
  ['Lex Asesorías', 76789016, 'Asesoría jurídica', 'contacto@lexasesorias.cl', 'www.lexasesorias.cl', '2 2333 1200', 'Felipe Correa Ibáñez', 14567890, '22/10/1979', [store('x1', 'Oficina', 'Huérfanos', '1117', 'Santiago', 'Metropolitana de Santiago')], day(2025, 2, 27)],
  ['Profe en Casa', 76890127, 'Servicios educativos', 'profeencasa@gmail.com', null, '9 8877 6655', 'Ramón Gallardo Pinto', 6543210, '14/06/1957', [], day(2025, 7, 3)],
  ['KineSalud', 76901238, 'Servicios de kinesiología', 'reservas@kinesalud.cl', 'kinesalud.cl', '41 222 1010', 'Camila Henríquez Toro', 18901234, '30/01/1993', [store('k1', 'Centro', 'Caupolicán', '518', 'Concepción', 'Biobío')], day(2025, 8, 19)],
  ['Bienestar Activo', 77012349, 'Clases de yoga y bienestar', 'hola@bienestaractivo.cl', null, '9 6655 4433', 'Valeria Mansilla Ruiz', 19012345, '09/12/1995', [], day(2025, 9, 6)],
  ['ElectroFix Chile', 77123450, 'Reparación de equipos computacionales', 'soporte@electrofix.cl', 'electrofix.cl', '2 2777 9900', 'Cristián Navarro Lillo', 16789012, '17/04/1989', [store('f1', 'Servicio técnico', 'Av. Vicuña Mackenna', '3421', 'San Joaquín', 'Metropolitana de Santiago')], day(2025, 5, 23)],
  ['Estudio Creativo', 77234561, 'Diseño gráfico', 'estudio@creativo.cl', 'www.estudiocreativo.cl', '9 5544 3322', 'Josefina Aravena Díaz', 20123456, '25/08/1998', [], day(2025, 10, 2)],
  ['CleanPro Sur', 77345672, 'Servicios de limpieza', 'sur@cleanpro.cl', null, '65 233 4455', 'Daniela Pérez Soto', 17890123, '05/03/1991', [], day(2026, 2, 14)],
  ['VerdeVivo SpA', 77456783, 'Paisajismo y jardinería', 'contacto@verdevivo.cl', 'verdevivo.cl', '9 4433 2211', 'Tomás Riquelme Fuentes', 12345670, '02/02/1976', [store('v1', 'Vivero', 'Camino Lo Barnechea', '1890', 'Lo Barnechea', 'Metropolitana de Santiago')], day(2025, 3, 30)],
  ['Cuidado Feliz', 77567894, 'Cuidado de mascotas', 'hola@cuidadofeliz.cl', null, '9 3322 1100', 'Ana María Leiva', 15432109, '13/09/1985', [], day(2025, 11, 12)],
  ['Taller Mecánico Central', 77678905, 'Mantención automotriz', 'taller@mecanicocentral.cl', null, '2 2688 1234', 'Luis Alarcón Vega', 7654321, '20/03/1960', [store('c1', 'Taller', 'Av. Matta', '640', 'Santiago', 'Metropolitana de Santiago')], day(2024, 12, 5)],
  ['Banquetería Doña Rosa', 77789016, 'Banquetería y eventos', 'eventos@donarosa.cl', 'donarosa.cl', '9 2211 0099', 'Rosa Contreras Mella', 5432109, '08/05/1955', [store('r1', 'Cocina', 'Avenida Argentina', '220', 'Valparaíso', 'Valparaíso')], day(2025, 1, 9)],
  ['Hogar & Diseño', 76234567, 'Decoración y mobiliario', 'ventas@hogardiseno.cl', 'hogardiseno.cl', '2 2900 1122', 'Francisca Moya Saavedra', 16543210, '27/11/1988', [store('h1', 'Showroom', 'Av. Italia', '1440', 'Providencia', 'Metropolitana de Santiago')], day(2025, 2, 2)],
  ['TecnoMarket', 76345678, 'Comercio de componentes computacionales', 'contacto@tecnomarket.cl', 'tecnomarket.cl', '2 2211 3344', 'Gonzalo Pino Arancibia', 14321098, '15/01/1981', [], day(2025, 4, 4)],
  ['Papel & Más', 76456789, 'Librería y útiles de oficina', 'ventas@papelymas.cl', null, '51 221 7788', 'Carmen Gloria Rojas', 10987654, '06/06/1968', [store('p1', 'Local', 'Balmaceda', '540', 'La Serena', 'Coquimbo')], day(2024, 10, 10)],
  ['Oficina Pro', 76567890, 'Muebles y artículos de oficina', 'contacto@oficinapro.cl', 'www.oficinapro.cl', '2 2345 0000', 'Ignacio Bravo Fuentealba', 13579135, '29/09/1984', [], day(2025, 6, 21)],
  ['Casa Nórdica', 76678901, 'Decoración de estilo nórdico', 'hola@casanordica.cl', 'casanordica.cl', '9 9988 7766', 'Ingrid Sandoval Hott', 18765432, '18/02/1994', [store('n1', 'Tienda', 'Calle Freire', '850', 'Osorno', 'Los Lagos')], day(2025, 7, 30)],
  // Sin ventas ni publicaciones todavía (se pueden eliminar)
  ['Artesanías Chiloé', 77890127, 'Artesanía en lana y madera', 'artesaniaschiloe@gmail.com', null, '9 1122 3344', 'Gladys Vargas Millalonco', 6789012, '04/04/1959', [store('a1', 'Taller', 'Pedro Montt', '120', 'Castro', 'Los Lagos')], day(2026, 10, 28)],
  ['Panadería La Espiga', 77901238, 'Panadería y pastelería', 'laespiga@gmail.com', null, '9 2233 4455', 'Mauricio Soto Barría', 17123456, '21/07/1990', [], day(2026, 11, 20)],
];

/** Empresas de ejemplo: { id, name, rut, giro, email, website, phone, description, owner: { name, run, email, birthDate }, stores, createdAt } */
export const platformCompanies = RAW.map(([name, r, giro, email, website, phone, owner, run, birthDate, stores, createdAt]) => ({
  id: companyId(name),
  name, rut: rut(r), giro, email, website, phone, description: '',
  owner: { name: owner, run: rut(run), email, birthDate }, stores, createdAt,
}));
