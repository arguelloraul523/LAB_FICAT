import asyncHandler from '../utils/asyncHandler.js';
import path from 'path';
import crudFactory from '../utils/crudFactory.js';
import crudConAuditoria from '../utils/crudConAuditoria.js';
import { emitirCupon } from '../services/cupones.service.js';
import { registrarPago, verificarPago, bandejaPendientes, misPagos } from '../services/pagos.service.js';
import { abrirLectura, nombreArchivo } from '../services/storage.service.js';
import { esCliente } from '../middlewares/propietario.middleware.js';
import CuentaRecaudo from '../models/CuentaRecaudo.js';
import Cotizacion from '../models/Cotizacion.js';
import CuponPago from '../models/CuponPago.js';
import Pago from '../models/Pago.js';

// ===== Cupones de pago =====
// Las reglas (cotización aceptada, valor > 0, un solo cupón, cuentas activas
// y fecha límite desde ParametroSistema) viven en services/cupones.service.js.
const crearCupon = asyncHandler(async (req, res) => {
  const cotizacion = await Cotizacion.findById(req.body.cotizacion);
  if (!cotizacion) return res.status(404).json({ ok: false, mensaje: 'Registro no encontrado' });

  const cupon = await emitirCupon({
    cotizacion,
    cuentas: req.body.cuentas,
    fechaLimitePago: req.body.fechaLimitePago,
  });
  res.status(201).json({ ok: true, data: cupon });
});

const cupones = {
  ...crudFactory(CuponPago, ['cotizacion', 'cuentas']),
  crear: crearCupon,
};

// ===== Pagos =====
const pagos = {
  ...crudFactory(Pago, ['cupon']),
  // Reportar un pago (comprobante o recibo de caja) - RF-08, RF-33
  crear: asyncHandler(async (req, res) => {
    const pago = await registrarPago({
      body: req.body,
      file: req.file,
      usuario: req.usuario,
      esCliente: esCliente(req),
    });
    res.status(201).json({ ok: true, data: pago });
  }),
  // Verifica (aprueba o rechaza) un pago reportado - RF-09
  verificar: asyncHandler(async (req, res) => {
    const { pago, solicitud } = await verificarPago({
      id: req.params.id,
      aprobar: req.body.aprobar,
      observacion: req.body.observacion,
      usuario: req.usuario,
    });
    res.json({ ok: true, data: pago, solicitud });
  }),
  // Bandeja de pendientes ordenada por antigüedad (más viejo primero)
  pendientes: asyncHandler(async (req, res) => {
    const resultado = await bandejaPendientes({ pagina: req.query.pagina, limite: req.query.limite });
    res.json({ ok: true, ...resultado });
  }),
  // "Mis pagos" del cliente, con su historial de cambios
  misPagos: asyncHandler(async (req, res) => {
    const { total, data } = await misPagos(req.alcance || {});
    res.json({ ok: true, total, data });
  }),
  // Comprobante subido: stream desde GridFS (solo Admin o el dueño del pago).
  comprobante: asyncHandler(async (req, res) => {
    const pago = await Pago.findById(req.params.id).select('archivoComprobante');
    if (!pago) return res.status(404).json({ ok: false, mensaje: 'Registro no encontrado' });
    if (!pago.archivoComprobante) {
      return res.status(404).json({ ok: false, mensaje: 'El pago no tiene comprobante adjunto' });
    }

    // Tipo de contenido según la extensión con que se guardó (JPG/PNG/PDF).
    const nombre = (await nombreArchivo(pago.archivoComprobante)) || '';
    const ext = path.extname(nombre).toLowerCase();
    const tipos = {
      '.pdf': 'application/pdf',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
    };

    res.setHeader('Content-Type', tipos[ext] || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename="comprobante${ext || ''}"`);
    const stream = abrirLectura(pago.archivoComprobante);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.status(404).json({ ok: false, mensaje: 'El comprobante no está disponible' });
      } else {
        res.end();
      }
    });
    stream.pipe(res);
  }),
};

const cuentasRecaudo = crudConAuditoria(CuentaRecaudo, { entidad: 'CuentaRecaudo' });

export { cuentasRecaudo, cupones, pagos };
