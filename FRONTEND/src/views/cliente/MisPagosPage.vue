<template>
  <div class="ui-pagina">
    <header class="ui-cabecera">
      <div>
        <h1 class="ui-titulo">Mis pagos</h1>
        <p class="ui-subtitulo">Reporta el comprobante y sigue su verificación.</p>
      </div>
      <q-btn color="primary" icon="add" label="Reportar pago" no-caps @click="abrir" />
    </header>

    <section class="estado">
      <div class="estado__banda">
        <div class="estado__foco">
          <span class="estado__rotulo">Por verificar</span>
          <strong class="mono estado__monto">{{ formatoCOP(totalPendiente) }}</strong>
          <span class="estado__nota">
            {{ filas.filter((p) => p.estado === 'Pendiente de verificación').length }} pago(s) en revisión
          </span>
        </div>
        <div class="estado__cifras">
          <div>
            <span class="estado__rotulo">Total reportado</span>
            <strong class="mono">{{ formatoCOP(totalReportado) }}</strong>
          </div>
          <div>
            <span class="estado__rotulo">Aprobado</span>
            <strong class="mono">{{ formatoCOP(totalAprobado) }}</strong>
          </div>
        </div>
      </div>

      <div class="libro">
        <div class="pago__cab">
          <span>Documento</span>
          <span>Fecha</span>
          <span>Método</span>
          <span class="num">Valor</span>
          <span>Estado</span>
          <span />
        </div>

        <div v-if="cargando" class="ui-vacio">Cargando pagos…</div>

        <div v-else-if="!filas.length" class="ui-vacio">
          <div>No tienes pagos registrados.</div>
          <q-btn class="q-mt-sm" size="sm" color="primary" no-caps label="Reportar el primero" @click="abrir" />
        </div>

        <template v-else>
          <div v-for="p in filas" :key="p._id" class="pago" :class="{ 'pago--abierto': abiertoId === p._id }">
            <button type="button" class="pago__fila" @click="alternar(p)">
              <span class="pago__doc">
                <span class="mono pago__ref">{{ refPago(p) }}</span>
                <span class="ui-dato-suave">{{ p.cupon?.cotizacion?.numeroCotizacion || 'Pago reportado' }}</span>
              </span>
              <span class="pago__fecha ui-dato-suave">{{ formatDate(p.fechaCarga) }}</span>
              <span class="pago__metodo ui-dato-suave">{{ p.metodo }}</span>
              <span class="pago__valor mono">{{ formatoCOP(p.valorReportado) }}</span>
              <EstadoBadge tipo="pago" :estado="p.estado" />
              <q-icon :name="abiertoId === p._id ? 'expand_less' : 'expand_more'" size="18px" color="grey-5" />
            </button>

            <div v-if="abiertoId === p._id" class="pago__detalle">
              <div class="pago__datos">
                <div><span class="ui-micro">Fecha del pago</span><span>{{ detalleFecha(p) }}</span></div>
                <div><span class="ui-micro">Reportado el</span><span>{{ formatDate(p.fechaCarga) }}</span></div>
                <div><span class="ui-micro">Método</span><span>{{ p.metodo }}</span></div>
                <div>
                  <span class="ui-micro">Comprobante</span>
                  <q-btn
                    v-if="p.archivoComprobante"
                    flat
                    dense
                    no-caps
                    color="primary"
                    icon="visibility"
                    label="Ver"
                    class="q-pa-none"
                    @click="verComprobante(p)"
                  />
                  <span v-else>Recibo de caja</span>
                </div>
              </div>

              <div class="ui-micro q-mt-md q-mb-sm">Historial</div>
              <ol class="linea">
                <li v-for="(h, i) in p.historial || []" :key="i" class="linea__item">
                  <span class="linea__punto" />
                  <div>
                    <EstadoBadge tipo="pago" :estado="h.estado" />
                    <div class="ui-dato-suave q-mt-xs">{{ h.observacion || 'Sin observación' }}</div>
                    <div class="ui-dato-suave">{{ formatDate(h.fecha) }}</div>
                  </div>
                </li>
              </ol>
              <div v-if="!p.historial?.length" class="ui-dato-suave">Sin movimientos registrados.</div>
            </div>
          </div>

          <div class="libro__pie">
            <span><em>Total reportado</em> <b class="mono">{{ formatoCOP(totalReportado) }}</b></span>
            <span><em>Aprobado</em> <b class="mono">{{ formatoCOP(totalAprobado) }}</b></span>
            <span><em>Por verificar</em> <b class="mono">{{ formatoCOP(totalPendiente) }}</b></span>
          </div>
        </template>
      </div>
    </section>

    <section class="datos-pago">
      <div class="ui-micro">Datos para tu pago</div>

      <div class="cuentas-grid">
        <div v-for="c in cuentas" :key="c._id" class="cuenta">
          <span class="cuenta__banco">{{ c.banco }}</span>
          <span class="mono cuenta__num">{{ c.numeroCuenta }}</span>
          <span class="ui-dato-suave">{{ c.tipoCuenta }} · {{ c.titular }}</span>
        </div>
        <div v-if="!cuentas.length" class="ui-dato-suave">Sin cuentas activas por ahora.</div>
      </div>

      <ol class="pasos">
        <li><span class="pasos__n">1</span><div><strong>Consigna</strong><p>Usa el cupón y la cuenta asignada.</p></div></li>
        <li><span class="pasos__n">2</span><div><strong>Reporta</strong><p>Adjunta el comprobante o el recibo de caja.</p></div></li>
        <li><span class="pasos__n">3</span><div><strong>Verificación</strong><p>El laboratorio aprueba y habilita tu muestra.</p></div></li>
      </ol>
    </section>

    <!-- Diálogo reportar pago -->
    <q-dialog v-model="dialogo">
      <q-card style="width: 100%; max-width: 520px">
        <q-card-section>
          <div class="text-h6 text-weight-bold">Reportar pago</div>
          <div class="text-caption text-grey-7 q-mt-xs">
            La verificación es manual: conserva el comprobante original.
          </div>
        </q-card-section>
        <q-card-section class="q-pt-none">
          <q-form novalidate @submit="reportar" class="q-gutter-md">
            <q-select v-model="form.cupon" label="Cupón de pago" outlined dense :options="cupones" option-label="codigoReferencia" option-value="_id" emit-value map-options lazy-rules :rules="[obligatorio()]" />
            <div v-if="cuponSel" class="ui-nota">
              <div class="ui-dato-fuerte">{{ cuponSel.codigoReferencia }}</div>
              <div class="ui-dato-suave">
                Valor de la cotización: {{ formatoCOP(cuponSel.cotizacion?.valorTotal) }}
                <template v-if="cuponSel.fechaLimitePago"> · Vence {{ formatDate(cuponSel.fechaLimitePago) }}</template>
              </div>
              <div v-if="cuponSel.cuentas?.length" class="ui-dato-suave">
                Paga en: {{ cuponSel.cuentas.map((c) => c.banco).join(' · ') }}
              </div>
            </div>
            <q-select v-model="form.metodo" label="Método de pago" outlined dense :options="metodos" lazy-rules :rules="[obligatorio()]" />
            <q-input v-model="form.valorReportado" type="text" inputmode="numeric" label="Valor reportado" outlined dense lazy-rules :rules="[numeroObligatorio, noNegativo]" />
            <FechaInput v-model="form.fechaPagoReportada" label="Fecha del pago" />
            <q-input v-if="form.metodo === 'Efectivo en caja SENA'" v-model="form.numeroReciboCaja" label="Número de recibo de caja" outlined dense lazy-rules :rules="[obligatorio('Obligatorio para efectivo')]" />
            <q-file v-else v-model="form.archivoComprobante" label="Comprobante (JPG, PNG o PDF)" outlined dense accept=".jpg,.png,.pdf" lazy-rules :rules="[obligatorio('El comprobante es obligatorio')]" />
            <div class="row justify-end q-gutter-sm">
              <q-btn flat label="Cancelar" color="grey-7" v-close-popup no-caps />
              <q-btn type="submit" color="primary" label="Enviar" :loading="guardando" no-caps />
            </div>
          </q-form>
        </q-card-section>
      </q-card>
    </q-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { get, post } from '@/services/api.service'
import { useNotificar } from '@/composables/useNotificar'
import { formatDate, formatoCOP } from '@/utils/formato'
import { numeroObligatorio, noNegativo, obligatorio } from '@/utils/reglas'
import FechaInput from '@/components/Forms/FechaInput.vue'
import EstadoBadge from '@/components/UI/EstadoBadge.vue'

const { notificarOk, notificarError } = useNotificar()

const filas = ref([])
const cupones = ref([])
const cuentas = ref([])
const cargando = ref(false)
const guardando = ref(false)
const dialogo = ref(false)
const abiertoId = ref(null)
const metodos = ['Consignación bancaria', 'Transferencia electrónica', 'Efectivo en caja SENA']

const form = reactive({
  cupon: null,
  metodo: 'Consignación bancaria',
  valorReportado: null,
  fechaPagoReportada: '',
  numeroReciboCaja: '',
  archivoComprobante: null,
})

const cuponSel = computed(() => cupones.value.find((c) => c._id === form.cupon) || null)
const refPago = (p) => p.cupon?.codigoReferencia || p.cupon?.cotizacion?.numeroCotizacion || 'Pago reportado'
const detalleFecha = (p) => (p.fechaPagoReportada ? formatDate(p.fechaPagoReportada) : '—')

const suma = (estado) =>
  filas.value.filter((p) => !estado || p.estado === estado).reduce((t, p) => t + (Number(p.valorReportado) || 0), 0)
const totalReportado = computed(() => suma())
const totalPendiente = computed(() => suma('Pendiente de verificación'))
const totalAprobado = computed(() => suma('Pagado'))

function alternar(p) {
  abiertoId.value = abiertoId.value === p._id ? null : p._id
}

async function cargar() {
  cargando.value = true
  try {
    const data = await get('/pagos/mis-pagos')
    filas.value = data.data || []
  } catch (e) {
    notificarError(e, 'No se pudieron cargar los pagos')
  } finally {
    cargando.value = false
  }
}

async function cargarCuentas() {
  try {
    const data = await get('/pagos/cuentas')
    cuentas.value = (data.data || []).filter((c) => c.activa !== false)
  } catch {
    /* el bloque de cuentas no bloquea la pantalla */
  }
}

async function verComprobante(p) {
  try {
    const blob = await get(`/pagos/${p._id}/comprobante`, { responseType: 'blob' })
    window.open(URL.createObjectURL(new Blob([blob])), '_blank', 'noopener')
  } catch (e) {
    notificarError(e, 'No se pudo abrir el comprobante')
  }
}

async function abrir() {
  try {
    if (!filas.value.length) await cargar()
    const data = await get('/pagos/cupones')
    cupones.value = data.data || []
    if (!cupones.value.length) {
      notificarError('No tienes cupones disponibles para pagar')
      return
    }
    Object.assign(form, { cupon: null, metodo: 'Consignación bancaria', valorReportado: null, fechaPagoReportada: '', numeroReciboCaja: '', archivoComprobante: null })
    dialogo.value = true
  } catch (e) {
    notificarError(e, 'No se pudieron cargar los cupones')
  }
}

async function reportar() {
  guardando.value = true
  try {
    const fd = new FormData()
    fd.append('cupon', form.cupon)
    fd.append('metodo', form.metodo)
    fd.append('valorReportado', form.valorReportado)
    fd.append('fechaPagoReportada', form.fechaPagoReportada)
    if (form.metodo === 'Efectivo en caja SENA') fd.append('numeroReciboCaja', form.numeroReciboCaja)
    else if (form.archivoComprobante) fd.append('archivoComprobante', form.archivoComprobante)

    await post('/pagos', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
    notificarOk('Pago reportado')
    dialogo.value = false
    await cargar()
  } catch (e) {
    notificarError(e, 'No se pudo reportar el pago')
  } finally {
    guardando.value = false
  }
}

onMounted(() => {
  cargar()
  cargarCuentas()
})
</script>

<style scoped>
.estado {
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius);
  overflow: hidden;
  background: var(--ui-surface);
}

/* Banda de resumen tipo encabezado de estado de cuenta */
.estado__banda {
  display: flex;
  align-items: stretch;
  justify-content: space-between;
  gap: 24px;
  padding: 20px 22px;
  background: #0b2238;
  color: #fff;
  flex-wrap: wrap;
}
.estado__foco { display: flex; flex-direction: column; gap: 2px; }
.estado__rotulo {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #9fb3c8;
}
.estado__monto { font-size: 30px; line-height: 1.1; font-weight: 700; color: #fff; }
.estado__nota { font-size: 11.5px; color: #9fb3c8; }
.estado__cifras { display: flex; gap: 30px; align-items: center; }
.estado__cifras > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-left: 22px;
  border-left: 1px solid rgba(255, 255, 255, 0.14);
}
.estado__cifras strong { font-size: 15px; font-weight: 700; color: #fff; }

/* Libro de pagos */
.libro { overflow: hidden; }
.pago__cab,
.pago__fila {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) 0.7fr 1.05fr 0.9fr auto 20px;
  align-items: center;
  gap: 14px;
  padding: 11px 18px;
}
.pago__cab {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: var(--ui-ink-soft);
  border-bottom: 1px solid var(--ui-line);
  background: var(--ui-surface-soft);
}
.pago__cab .num, .pago__valor { text-align: right; }
.pago { border-bottom: 1px solid var(--ui-line); }
.pago:last-of-type { border-bottom: 0; }
.pago__fila {
  width: 100%;
  min-height: 58px;
  border: 0;
  background: transparent;
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;
  border-left: 3px solid transparent;
  transition: background 0.15s ease, border-color 0.15s ease;
}
.pago__fila:hover { background: var(--ui-surface-soft); }
.pago--abierto .pago__fila { background: var(--ui-surface-soft); border-left-color: var(--ui-green); }
.pago__doc { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.pago__ref { font-size: 13px; font-weight: 700; color: var(--ui-ink); }
.pago__valor { font-size: 13px; font-weight: 700; color: var(--ui-ink); white-space: nowrap; }

/* Detalle integrado a la fila */
.pago__detalle {
  padding: 4px 18px 16px;
  border-top: 1px dashed var(--ui-line);
  background: var(--ui-surface);
}
.pago__datos {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  padding-top: 12px;
}
.pago__datos > div { display: flex; flex-direction: column; gap: 3px; font-size: 13px; color: var(--ui-ink); }

.linea { list-style: none; margin: 0; padding: 0 0 0 3px; }
.linea__item { position: relative; display: flex; gap: 12px; padding-bottom: 13px; }
.linea__punto {
  flex-shrink: 0;
  width: 9px;
  height: 9px;
  margin-top: 4px;
  border-radius: 50%;
  background: var(--ui-surface);
  border: 2px solid var(--ui-green);
}
.linea__item:not(:last-child)::before {
  content: '';
  position: absolute;
  left: 3.5px;
  top: 13px;
  bottom: 0;
  width: 2px;
  background: var(--ui-line);
}

/* Totales en una sola franja */
.libro__pie {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 26px;
  flex-wrap: wrap;
  padding: 12px 18px;
  border-top: 1px solid var(--ui-line);
  background: var(--ui-surface-soft);
  font-size: 12px;
}
.libro__pie span { display: flex; align-items: baseline; gap: 8px; }
.libro__pie em { font-style: normal; color: var(--ui-ink-soft); }
.libro__pie b { color: var(--ui-ink); }

/* Datos para el pago */
.datos-pago { display: flex; flex-direction: column; gap: 12px; }
.cuentas-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.cuenta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 12px 14px;
  background: var(--ui-surface);
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius);
}
.cuenta__banco { font-size: 13px; font-weight: 700; color: var(--ui-ink); }
.cuenta__num { font-size: 12.5px; color: var(--ui-ink); letter-spacing: 0.02em; }

.pasos {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}
.pasos li { display: flex; gap: 10px; }
.pasos__n {
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 700;
  color: var(--ui-green);
  border: 1px solid var(--ui-green);
}
.pasos strong { font-size: 12.5px; color: var(--ui-ink); }
.pasos p { margin: 1px 0 0; font-size: 12px; color: var(--ui-ink-soft); }

@media (max-width: 767px) {
  .estado__banda { gap: 16px; padding: 16px; }
  .estado__monto { font-size: 24px; }
  .estado__cifras { gap: 0; width: 100%; flex-wrap: wrap; }
  .estado__cifras > div { padding: 8px 16px 0 0; border-left: 0; }
  .pago__cab { display: none; }
  .pago__fila { grid-template-columns: minmax(0, 1fr) auto auto; gap: 10px; padding: 11px 14px; }
  .pago__fecha, .pago__metodo { display: none; }
  .pago__datos { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .libro__pie { justify-content: space-between; gap: 10px; font-size: 11px; }
  .cuentas-grid, .pasos { grid-template-columns: 1fr; }
}
</style>
