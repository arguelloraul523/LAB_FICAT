import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import PDFDocument from 'pdfkit';
import { guardar } from './storage.service.js';
import ParametroSistema from '../models/ParametroSistema.js';

// ============================================================
// Generación de PDFs (cotización RF-06 y acta de rechazo RF-20).
// El PDF se genera en MEMORIA (buffer) y se guarda en GridFS
// (services/storage.service.js): persiste en MongoDB Atlas y
// sobrevive a los deploys de Render. Se descarga por los endpoints
// autorizados (nunca por /uploads).
// ============================================================

const formatoCOP = (valor) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(
    valor || 0
  );

const formatoFecha = (valor) =>
  valor ? new Date(valor).toLocaleDateString('es-CO', { timeZone: 'UTC' }) : '—';

// Lee un parámetro del sistema (clave-valor) con un valor por defecto.
const leerParametro = async (clave, defecto) => {
  const parametro = await ParametroSistema.findOne({ clave });
  return parametro?.valor ?? defecto;
};

// Datos institucionales del laboratorio (formulario LABFICAT). Se leen de los
// parámetros del sistema; si no existen, se usan los valores del formulario.
const leerDatosLaboratorio = async () => ({
  nombre: await leerParametro('nombreLaboratorio', 'LABFICAT'),
  descripcion:
    (await leerParametro(
      'descripcionLaboratorio',
      'Laboratorio de Caracterización Fisicoquímica de Alimentos del Centro Agroturístico de San Gil, Santander'
    )) || '',
  nit: await leerParametro('nit', '899.999.034-1'),
  direccion: await leerParametro('direccion', 'Calle 22 No. 09 – 82, San Gil, Santander'),
  correo: await leerParametro('correoInstitucional', 'labficat@sena.edu.co'),
  codigoFormato: await leerParametro('codigoFormatoCotizacion', 'CAT-ST-OC-F-002'),
  responsable:
    (await leerParametro(
      'responsableLaboratorio',
      'Manuel Fernando Córdoba Porras — Ing. Químico, MSc — Responsable de la Gestión Técnica y Administrativa del Laboratorio'
    )) || '',
});

// Genera el PDF como buffer (helper común).
const pdfABuffer = (construir, margin = 50) =>
  new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin, size: 'LETTER' });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    construir(doc);
    doc.end();
  });

// ===== Textos EXACTOS del formato "Oferta de servicios" CAT–ST–OC–F–002 =====
const OBS_SERVICIO = [
  '1. Las muestras deben ser recolectadas por el cliente.',
  '2. En caso de solicitar alguna modificación o inclusión al servicio se debe actualizar la versión de la cotización.',
  '3. El laboratorio se abstiene de emitir declaraciones de conformidad, opiniones e interpretaciones.',
];

const SECCIONES_TEXTO = [
  ['Aceptación del servicio', [
    '- El cliente es responsable de suministrar la información de los parámetros a analizar de acuerdo a sus requerimientos normativos.',
    '- Si el cliente presenta alguna inconformidad con los términos de la cotización deberá manifestarlo antes de iniciar los análisis, con el fin de realizar las modificaciones necesarias y actualizar la versión de la cotización, para proceder a la aceptación de la misma.',
    '- Se considera que el cliente acepta la oferta de servicios si firma (manuscrita o electrónicamente) la Oferta de servicios CAT–ST–OC–F–002, responde confirmando la aceptación vía WhatsApp o correo electrónico institucional labficat@sena.edu.co o mediante la firma del formato Recepción de muestras CAT–ST–MI–F–002 al momento de hacer la entrega de muestras en el laboratorio LABFICAT.',
    '- La aceptación de la oferta de servicios implica que el cliente esta de acuerdo con todas las condiciones aquí descritas, incluyendo que las muestras se analicen por las técnicas, métodos y limites de cuantificación indicados para cada uno de los ensayos.',
    '- El cliente se compromete a no ejercer presiones indebidas sobre el laboratorio y su personal con la intención de acelerar el proceso de análisis o modificar los resultados del servicio.',
  ]],
  ['Condiciones comerciales', [
    '- Forma de Pago: se debe realizar la totalidad del pago de la presente oferta de servicios como máximo antes de emitir el informe de resultados.',
    '- Para realizar el pago podrá acercarse al área de producción de centro y solicitar Prefactura y cupón de pago el cual podrá cancelar en cualquier corresponsal Bancolombia.',
    '- Únicamente se dará por cancelado el servicio cuando se envíe el comprobante de pago vía WhatsApp o correo electrónico institucional labficat@sena.edu.co y se verifique el pago con el área de producción de centro.',
    '- La recepción y procesamiento de las muestras se realizara en días hábiles de Lunes a Viernes en los horarios de 08:00 am - 12:00 pm y 02:00 pm - 05:00 pm.',
    '- La fecha de entrega de resultados mencionada en la presente oferta está contemplada desde la fecha de recepción de las muestras al laboratorio, teniendo en cuenta solo días hábiles.',
    '- El informe de resultados se entregara de acuerdo a las condiciones pactadas en la presente oferta, una vez sean analizadas las muestras y realizado el respectivo informe de resultados.',
  ]],
  ['Condiciones técnicas', [
    '- El laboratorio LABFICAT no es responsable de la recolección ni del transporte de las muestras ya que el servicio de muestreo debe ser realizado por el cliente.',
    '- El laboratorio LABFICAT solo se hace responsable del ítem de ensayo desde el momento de la recepción de la muestra y no garantiza los criterios de calidad considerados durante la recolección del ítem de ensayo.',
    '- Solo se guardaran remanentes de las muestras cuando el cliente lo solicite por escrito y deberá quedar constancia en la aceptación del servicio a través de correo electrónico institucional labficat@sena.edu.co.',
    '- Aquellos resultados cuestionados por el cliente serán tratados de acuerdo al procedimiento de Quejas CAT-ST-QJ-P-001. De requerir reanálisis se realizarán sobre la misma muestra que el cliente suministro inicialmente y que se encuentra bajo la custodia del laboratorio LABFICAT, si los resultados del reanálisis confirman los datos originales, el cliente asumirá los costos adicionales asociados al reanálisis.',
  ]],
  ['Garantía del servicio', [
    '- El laboratorio LABFICAT garantiza la protección de la confidencialidad de la información y de los derechos de propiedad que los clientes tienen sobre sus resultados, asimismo, garantiza la imparcialidad e integridad operativa en las actividades de la Organización.',
    '- El laboratorio LABFICAT reconoce que la información del cliente es confidencial y esta solo será revelada si la ley o el mismo lo disponen. Cuando la información sea solicitada por la ley, se notificará mediante correo electrónico institucional al cliente que la información será divulgada siempre y cuando la ley no lo prohíba, de acuerdo a lo estipulado en el Procedimiento de imparcialidad y confidencialidad CAT–ST–IC–P–001.',
  ]],
  ['Calidad del servicio', [
    '- El laboratorio LABFICAT se encuentra inscrito en la Red Nacional de Laboratorios (RELAB) con el còdigo NULAB LRD686790000387, y ha sido visitado por la Secretaría de Salud Departamental (SSD) para la verificación de la aplicación de estándares de calidad de acuerdo a la Resolución 1619:2015 en la matriz alimentos mediante circular con radicado No. 20250194818.',
    '- El laboratorio LABFICAT participa en Pruebas de Desempeño conforme a lo establecido en el inciso a) del numeral 7.7.2. Aseguramiento de la validez de los resultados de la norma NTC ISO/IEC 17025:2017.',
  ]],
];

const ASSETS_COT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'cotizacion');
const VERDE = '#39A900';
const iso = (v) => (v ? new Date(v).toISOString().slice(0, 10) : '—');
const pesos = (v) => `$ ${new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(v || 0)}`;
const cant = (v) => new Intl.NumberFormat('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v || 0);

// Cotización de análisis (RF-06): réplica fiel de la plantilla "Oferta de servicios"
// (CAT–ST–OC–F–002), una sola página carta. Devuelve el id GridFS del PDF.
const generarPdfCotizacion = async (cotizacion, solicitud) => {
  const lab = await leerDatosLaboratorio();
  const aprobacion = await leerParametro('aprobacionFormatoCotizacion', '2025-03-25');
  const versionFormato = await leerParametro('versionFormatoCotizacion', '5');
  const cliente = solicitud?.usuario || {};
  const nombreCliente =
    cliente.razonSocial || [cliente.nombres, cliente.apellidos].filter(Boolean).join(' ') || '—';
  const detalles = cotizacion.detalles || [];
  const [respNombre, respTitulo, respCargo] = String(lab.responsable || '').split(/\s+[—–-]\s+/);
  const hayTercerizado = detalles.some((d) => d.examen?.tercerizado);

  const W = 551; // ancho útil (pt)
  const C = [0, 53, 159, 243, 330, 418, 462, 507, 551]; // columnas de la tabla de ensayos
  const FS = 5.4;
  const LH = 7; // alto de fila estándar

  const buffer = await pdfABuffer((doc) => {
    const fit = (txt, w, size, font) => {
      doc.font(font);
      let s = size;
      while (s > 3 && doc.fontSize(s).widthOfString(txt) > w) s -= 0.2;
      return s;
    };

    const pasada = (dibujar) => {
      let y = 0;
      const ln = (x1, y1, x2, y2) => dibujar && doc.moveTo(x1, y1).lineTo(x2, y2).lineWidth(0.4).strokeColor('#000').stroke();
      const celda = (x, w, h, txt, o = {}) => {
        if (!dibujar) return;
        doc.rect(x, y, w, h).lineWidth(0.4);
        if (o.fill) doc.fillAndStroke(VERDE, '#000'); else doc.strokeColor('#000').stroke();
        if (txt === undefined || txt === null || txt === '') return;
        const font = o.bold ? (o.italic ? 'Helvetica-BoldOblique' : 'Helvetica-Bold') : o.italic ? 'Helvetica-Oblique' : 'Helvetica';
        const size = fit(String(txt), w - 5, o.size || FS, font);
        doc.font(font).fontSize(size).fillColor(o.fill ? '#fff' : o.color || '#000');
        doc.text(String(txt), x + 1.5, y + (h - size * 1.15) / 2 + 0.4, { width: w - 3, align: o.align || 'center', lineBreak: false });
      };
      const banda = (txt, x = 0, w = W, h = LH) => { celda(x, w, h, txt, { fill: true, bold: true, italic: true }); };
      const parrafos = (lineas, extra = {}) => {
        doc.font('Helvetica').fontSize(FS);
        const alturas = lineas.map((t) => doc.heightOfString(t, { width: W - 4, lineGap: 0.9 }));
        const h = alturas.reduce((a, b) => a + b, 0) + (extra.pad ?? 16);
        if (dibujar) {
          ln(0, y, 0, y + h); ln(W, y, W, y + h);
          let ty = y + (extra.pad ?? 16) / 2;
          lineas.forEach((t, i) => {
            doc.font('Helvetica').fontSize(FS).fillColor('#000').text(t, 2, ty, { width: W - 4, lineGap: 0.9 });
            ty += alturas[i];
          });
        }
        y += h;
      };

      // ===== Encabezado =====
      const HH = 59;
      if (dibujar) {
        ln(0, y, 0, y + HH); ln(W, y, W, y + HH); ln(331, y, W, y);
        const logo = path.join(ASSETS_COT, 'logo-sena.png');
        if (fs.existsSync(logo)) doc.image(logo, 5, y + 5, { width: 49 });
        doc.font('Helvetica-BoldOblique').fontSize(10.5).fillColor('#000')
          .text('Oferta de servicios', 60, y + 3, { width: 260, align: 'center', underline: true, lineBreak: false });
        const lineas = [
          lab.descripcion.replace(' del Centro Agroturístico de San Gil, Santander', ' del Centro Agroturístico'),
          '“LABFICAT” de San Gil, Santander',
          `NIT: ${lab.nit}`,
          `Dirección: ${lab.direccion}`,
          `Correo electrónico: ${lab.correo}`,
        ];
        lineas.forEach((t, i) => {
          const s = fit(t, 170, 4.6, 'Helvetica-BoldOblique');
          doc.font('Helvetica-BoldOblique').fontSize(s).text(t, 60, y + 25 + i * 6.3, { width: 260, align: 'center', lineBreak: false });
        });
        doc.font('Helvetica-BoldOblique').fontSize(7).text('Cotización No.', 337, y + 3.5, { width: 140, align: 'center', lineBreak: false });
        doc.fillColor('#FF0000').font('Helvetica-Bold').fontSize(6.4).text(cotizacion.numeroCotizacion, 337, y + 19, { width: 140, align: 'center', lineBreak: false });
        doc.fillColor('#000').font('Helvetica-BoldOblique').fontSize(7).text('Fecha de emisión:', 337, y + 31, { width: 140, align: 'center', lineBreak: false });
        doc.fillColor('#FF0000').font('Helvetica-Bold').fontSize(6.4).text(iso(cotizacion.fechaEmision), 337, y + 46, { width: 140, align: 'center', lineBreak: false });
        doc.fillColor('#000').font('Helvetica-Bold').fontSize(4.6);
        [['Código', 4], [lab.codigoFormato.replace(/-/g, '–'), 10], ['Aprobación', 22], [aprobacion, 29], ['Versión', 42], [String(versionFormato), 48]].forEach(([t, dy]) =>
          doc.text(t, 482, y + dy, { width: 69, align: 'center', lineBreak: false }));
      }
      y += HH;

      // ===== 1. Datos del cliente =====
      banda('1. Datos del cliente', 0, W, 10);
      y += 10;
      const filas = [
        ['Cliente', nombreCliente, 'Departamento', cliente.departamento],
        ['NIT / C.C.', cliente.numeroDocumento, 'Persona de contacto', cliente.personaContacto],
        ['Dirección', cliente.direccion, 'Clasificación/Tipología', cliente.tipologia?.nombre],
        ['Ciudad', cliente.ciudad, 'Correo electrónico', cliente.correo],
        ['Cargo', cliente.cargo, 'Celular y/o Teléfono', cliente.telefono],
        ['Validez de la oferta', iso(cotizacion.validezOferta), 'Entrega de resultados',
          `${cotizacion.entregaResultadosDias ?? 15} días hábiles contados a partir de la fecha de recepción de la muestra`],
      ];
      filas.forEach(([a, b, c, d]) => {
        celda(0, 53, LH, a, { fill: true, bold: true });
        celda(53, 190 + 0, LH, b ?? '—');
        celda(243, 87, LH, c, { fill: true, bold: true });
        celda(330, 221, LH, d ?? '—');
        y += LH;
      });

      // ===== 2. Propuesta técnica y económica =====
      banda('2. Propuesta técnica y económica', 0, W, 8.5); y += 8.5;
      banda('Ítem 1 - Descripción de la muestra a ensayar', 0, W, 7); y += 7;
      const cab = ['Código de referencia', 'Ensayo', 'Unidades', 'Método', 'Técnica', 'Cantidad', 'Valor unitario', 'Costo del ensayo'];
      cab.forEach((t, i) => celda(C[i], C[i + 1] - C[i], 13, t, { fill: true, bold: true }));
      y += 13;
      detalles.forEach((d, i) => {
        const ex = d.examen || {};
        const h = i === 0 ? 13 : LH;
        const nombre = ex.nombre || String(d.examen || '—');
        const marca = ex.tercerizado ? '**' : '';
        const vals = [
          ex.tercerizado ? '*' : String(i + 1), `${nombre}${marca}`, '%', d.metodo || ex.metodo || '—',
          d.tecnica || ex.tecnica || '—', cant(d.cantidadMuestras), pesos(d.precioUnitario), pesos(d.precioUnitario * d.cantidadMuestras),
        ];
        vals.forEach((v, k) => celda(C[k], C[k + 1] - C[k], h, v));
        if (dibujar && ex.estandarCalidad && !ex.tercerizado) {
          const s = fit(nombre, C[2] - C[1] - 3, FS, 'Helvetica');
          doc.font('Helvetica').fontSize(s);
          const tx = C[1] + (C[2] - C[1]) / 2 + doc.widthOfString(nombre) / 2;
          doc.fillColor('#FF0000').text('°', tx, y + (h - s * 1.15) / 2 - 0.2, { lineBreak: false });
        }
        y += h;
      });
      // Totales
      const tot = pesos(cotizacion.valorTotal);
      const filaTot = (izq, etiqueta, valor, opts = {}) => {
        if (opts.nota) celda(0, C[6], LH, izq, { bold: true, align: 'left', size: 4.9 });
        else celda(0, C[6], LH, izq, { fill: true, bold: true, italic: true });
        celda(C[6], C[7] - C[6], LH, etiqueta, { fill: true, bold: true });
        celda(C[7], C[8] - C[7], LH, valor);
        y += LH;
      };
      filaTot('', 'Costo del ítem', tot);
      filaTot('Observaciones de la propuesta técnica y económica', 'Subtotal', tot);
      filaTot(hayTercerizado
        ? '**Los parámetros ofertados se tercerizan con laboratorio externo. - El cliente asume los costos  y se hace responsable del envio de muestras tanto a laboratorio interno como externo.'
        : '', 'Total', tot, { nota: true });
      banda('Observaciones del servicio'); y += LH;

      // ===== Observaciones del servicio =====
      parrafos([...OBS_SERVICIO, '4. Simbología: ° Ensayo con aplicación de estándares de calidad de acuerdo a la Resolución 1619:2015 ante la Secretaria de Salud Departamental (SSD).'], { pad: 17 });
      banda('Elaborada y emitida por'); y += LH;

      // ===== Firma del responsable =====
      const FH = 90;
      if (dibujar) {
        ln(0, y, 0, y + FH); ln(W, y, W, y + FH);
        const firma = path.join(ASSETS_COT, 'firma-responsable.png');
        if (fs.existsSync(firma)) doc.image(firma, W / 2 - 25, y + 30, { width: 50 });
        doc.fillColor('#000').font('Helvetica-Bold').fontSize(5.4);
        doc.text('______________________________', 0, y + 62, { width: W, align: 'center', lineBreak: false });
        [respNombre, respTitulo, respCargo].forEach((t, i) => t && doc.text(t, 0, y + 69 + i * 7, { width: W, align: 'center', lineBreak: false }));
      }
      y += FH;
      banda('Acepto las condiciones del servicio descritas en la presente oferta incluidos sus anexos'); y += LH;
      [['Nombre', nombreCliente], ['Firma de aceptación', ''], ['C.C.', cliente.numeroDocumento || '']].forEach(([a, b]) => {
        celda(0, 159, LH, a, { fill: true, bold: true });
        celda(159, W - 159, LH, b);
        y += LH;
      });

      // ===== 3. Anexo de cotizaciones =====
      banda('3. Anexo de cotizaciones', 0, W, 9); y += 9;
      SECCIONES_TEXTO.forEach(([titulo, textos]) => {
        banda(titulo); y += LH;
        parrafos(textos, { pad: 17 });
      });
      if (dibujar) ln(0, y, W, y);
      return y;
    };

    const altoTotal = pasada(false);
    const escala = Math.min(1, 705 / altoTotal);
    doc.save();
    doc.translate(30, 57.6).scale(escala);
    pasada(true);
    doc.restore();
    doc.font('Helvetica').fontSize(5.4).fillColor('#000').text('1 de 1', 0, 775, { width: 582, align: 'right', lineBreak: false });
  }, 0);

  return guardar(buffer, `cotizaciones/${cotizacion.numeroCotizacion}.pdf`);
};

// ============================================================
// Acta de rechazo de muestra (RF-20).
// La genera el SERVIDOR (nadie la sube): código de la muestra,
// motivo parametrizado, observaciones y firmas del personal.
// Devuelve el id GridFS del PDF.
// ============================================================
const generarPdfActaRechazo = async ({ muestra, motivo, observaciones, registradoPor }) => {
  const lab = await leerDatosLaboratorio();
  const buffer = await pdfABuffer((doc) => {
    doc.fontSize(13).text(lab.nombre, { align: 'center' });
    doc.fontSize(8).text(lab.descripcion, { align: 'center' });
    doc.moveDown(0.3);
    doc.fontSize(13).text('ACTA DE RECHAZO DE MUESTRA', { align: 'center' });
    doc.moveDown();

    doc.fontSize(11);
    doc.text(`Código de muestra: ${muestra.codigoMuestra || '—'}`);
    doc.text(`Prioridad: ${muestra.prioridad || '—'}   Turno: ${muestra.numeroTurno ?? '—'}`);
    doc.text(`Fecha y hora: ${new Date().toLocaleString('es-CO')}`);
    doc.text(`Pre-solicitud: ${muestra.solicitud?.codigoPresolicitud || '—'}`);
    doc.moveDown();

    doc.fontSize(11).text('Motivo del rechazo', { underline: true });
    doc.moveDown(0.3);
    doc.text(String(motivo?.nombre || '—'));
    doc.moveDown(0.3);
    if (observaciones) {
      doc.text(`Observaciones: ${observaciones}`);
      doc.moveDown(0.3);
    }
    doc.text(
      `Registrado por: ${[registradoPor?.nombres, registradoPor?.apellidos].filter(Boolean).join(' ') || '—'}`
    );
    doc.moveDown();

    doc
      .fontSize(10)
      .fillColor('#555555')
      .text(
        'El ciclo técnico de la muestra queda cancelado. El cliente puede reenviar una nueva muestra ' +
          'o recoger la personalmente en recepción; para ello debe responder la notificación con su ' +
          'decisión (Reenviar / Recoger).',
        { align: 'justify' }
      );
  });

  return guardar(buffer, `rechazos/acta-${muestra.codigoMuestra || muestra._id}.pdf`);
};

// Acta de recepción de muestras (formato CAT-ST-MI-F-002, RF-17).
// Se genera bajo demanda desde la muestra (no se almacena): los datos ya
// viven en MongoDB y el PDF se descarga por un endpoint autorizado.
const MOTIVOS_RECEPCION = [
  'Recipientes de recolección inadecuados.',
  'Envase roto, abierto o agujereado.',
  'Evidencias visibles de microorganismos.',
  'Evidencias de fermentación.',
  'Cantidad de muestra insuficiente.',
  'Falta de información o incongruencias en la identificación de los recipientes.',
  'Otro (explique la situación presentada).',
];

const generarPdfRecepcion = async ({ muestra, solicitud, cotizacion }) => {
  const lab = await leerDatosLaboratorio();
  const cliente = solicitud?.usuario || {};
  const nombreCliente =
    cliente.razonSocial || [cliente.nombres, cliente.apellidos].filter(Boolean).join(' ') || '—';
  const recepcionista =
    [muestra.recepcionista?.nombres, muestra.recepcionista?.apellidos].filter(Boolean).join(' ') || '—';
  const examenes = (muestra.examenes || [])
    .map((item) => item.examen?.nombre)
    .filter(Boolean)
    .join(', ');
  const fecha = (valor) => (valor ? new Date(valor).toLocaleString('es-CO') : '—');

  const buffer = await pdfABuffer((doc) => {
    const campo = (etiqueta, valor) =>
      doc
        .font('Helvetica')
        .fontSize(9)
        .fillColor('#000000')
        .text(`${etiqueta}: ${valor !== undefined && valor !== null && valor !== '' ? valor : '—'}`);

    // ===== Encabezado institucional =====
    doc.font('Helvetica-Bold').fontSize(13).text('RECEPCIÓN DE MUESTRAS', { align: 'center' });
    doc.font('Helvetica').fontSize(8).text(lab.descripcion, { align: 'center' });
    doc.text('Código: CAT-ST-MI-F-002    Aprobación: 2022-04-01    Versión: 2', { align: 'center' });
    doc.moveDown(0.6);

    // ===== 1. Datos del solicitante =====
    doc.font('Helvetica-Bold').fontSize(10).text('Datos del solicitante', { underline: true });
    doc.moveDown(0.2);
    campo('Solicitante', nombreCliente);
    campo('NIT / C.C.', cliente.numeroDocumento);
    campo('Dirección', cliente.direccion);
    campo('Ciudad', cliente.ciudad || solicitud?.usuario?.ciudad);
    campo('Departamento', cliente.departamento);
    campo('Teléfono', cliente.telefono);
    campo('Correo electrónico', cliente.correo);
    campo('Persona de contacto', cliente.personaContacto);
    doc.moveDown(0.4);

    // ===== 2. Datos de la muestra =====
    doc.font('Helvetica-Bold').fontSize(10).text('Datos de la muestra', { underline: true });
    doc.moveDown(0.2);
    campo('Código de muestra', muestra.codigoMuestra);
    campo('Pre-solicitud', solicitud?.codigoPresolicitud);
    campo('Cotización', cotizacion?.numeroCotizacion);
    campo('Ítem de la cotización', muestra.itemCotizacion);
    campo('Tipo de muestra', solicitud?.tipoMuestra?.nombre);
    campo('Matriz de la muestra', muestra.matrizMuestra);
    campo('Municipio de recolección', muestra.municipioRecoleccion);
    campo('Departamento de recolección', muestra.departamento);
    campo('Dirección de toma de muestra', muestra.direccionTomaMuestra);
    campo('Lugar de toma de muestra', muestra.lugarTomaMuestra);
    campo('Muestra recolectada por', muestra.recolectadaPor);
    campo('Procedimiento de muestreo', muestra.procedimientoMuestreo);
    campo('Fecha y hora de recolección', fecha(muestra.fechaHoraRecoleccion));
    campo('Cantidad recibida', `${muestra.cantidadRecibida ?? '—'} ${muestra.unidadMedida || ''}`.trim());
    campo('Estado del empaque', muestra.estadoEmpaque);
    campo('Temperatura de recepción', muestra.temperaturaRecepcion != null ? `${muestra.temperaturaRecepcion} °C` : '—');
    campo('Ensayos', examenes);
    doc.moveDown(0.4);

    // ===== 3. Observaciones preestablecidas =====
    doc.font('Helvetica-Bold').fontSize(10).text('Observaciones', { underline: true });
    doc.moveDown(0.2);
    doc.font('Helvetica').fontSize(8.5);
    MOTIVOS_RECEPCION.forEach((motivo) => doc.text(`(   )  ${motivo}`));
    doc.moveDown(0.2);
    doc.fontSize(9).text(`Observaciones: ${muestra.observaciones || 'No Reporta'}`);
    doc.moveDown(0.4);

    // ===== 4. Condiciones del servicio =====
    doc.font('Helvetica-Bold').fontSize(10).text('Condiciones del servicio', { underline: true });
    doc.moveDown(0.2);
    doc.font('Helvetica').fontSize(8).fillColor('#333333');
    doc.text(
      'El solicitante al firmar la presente acta de recepción de muestras acepta lo siguiente:',
      { align: 'justify' }
    );
    doc.moveDown(0.15);
    doc.text(
      '1. Que a las muestras se le realicen todos los ensayos de acuerdo al ítem de la cotización indicado y los ' +
        'mismos sean reportados en el respectivo informe de resultados.',
      { align: 'justify' }
    );
    doc.moveDown(0.12);
    doc.text(
      '2. Que la totalidad de la información registrada a las muestras sea reportada en el respectivo informe de resultados.',
      { align: 'justify' }
    );
    doc.moveDown(0.12);
    doc.text(
      '3. Todas las observaciones y anexos descritos en el formato Oferta de servicios CAT-ST-OC-F-002 ' +
        'correspondiente a la versión de la cotización aceptada.',
      { align: 'justify' }
    );
    doc.moveDown(0.8);

    // ===== 5. Firmas =====
    doc.font('Helvetica').fontSize(9).fillColor('#000000');
    doc.text('_______________________________          _______________________________');
    doc.text(`Quien entrega: ${muestra.entregadoPor || '—'}          Quien recibe: ${recepcionista}`);
    doc.moveDown(0.3);
    doc.text(`Fecha y hora de recepción: ${fecha(muestra.fechaIngreso)}`);
    doc.moveDown(0.5);
    doc.fontSize(8).fillColor('#555555').text(`Laboratorio: ${lab.nombre} · ${lab.correo}`);
  });

  return buffer;
};

export { generarPdfCotizacion, generarPdfActaRechazo, generarPdfRecepcion, pdfABuffer };
