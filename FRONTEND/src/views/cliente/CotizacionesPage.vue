<template>
  <div class="ui-pagina">
    <header class="ui-cabecera">
      <div>
        <h1 class="ui-titulo">Cotizaciones</h1>
        <p class="ui-subtitulo">{{ resumen }}</p>
      </div>
      <div class="cabecera__acciones">
        <q-input v-model="texto" dense outlined clearable debounce="200" placeholder="Buscar número o PRE" class="buscador">
          <template #prepend><q-icon name="search" /></template>
        </q-input>
        <q-btn v-if="puedeCotizar" color="primary" icon="add" label="Nueva cotización" no-caps @click="abrirNueva" />
      </div>
    </header>

    <!-- Oferta en foco -->
    <section v-if="destacada" class="ui-panel oferta">
      <div class="oferta__cab">
        <div class="oferta__datos">
          <div class="ui-micro">{{ destacada.estado === 'Enviada' ? 'Oferta por firmar' : 'Última oferta' }}</div>
          <div class="oferta__linea">
            <span class="oferta__codigo mono">{{ destacada.numeroCotizacion }}</span>
            <EstadoBadge tipo="cotizacion" :estado="destacada.estado" />
          </div>
          <div class="oferta__meta">
            <template v-if="destacada.presolicitud !== '—'">Pre-solicitud {{ destacada.presolicitud }} · </template>
            Emitida el {{ formatDate(destacada.createdAt) }}
            <template v-if="destacada.entregaResultadosDias"> · Resultados en {{ destacada.entregaResultadosDias }} días</template>
          </div>
        </div>
        <div class="oferta__monto">
          <span class="ui-micro">{{ destacada.exonerada ? 'Exonerada SENA' : 'Total' }}</span>
          <span class="oferta__valor mono">{{ destacada.exonerada ? '$0' : formatoCOP(destacada.valorTotal) }}</span>
          <span v-if="destacada.validezOferta" class="ui-dato-suave">Válida hasta {{ formatDate(destacada.validezOferta) }}</span>
        </div>
      </div>

      <div v-if="destacada.detalles?.length" class="detalle">
        <div class="detalle__cab">
          <span>Ensayo</span>
          <span>Método</span>
          <span class="num">Cant.</span>
          <span class="num">Valor unitario</span>
        </div>
        <div v-for="(d, i) in destacada.detalles" :key="i" class="detalle__fila">
          <span class="ellipsis">{{ d.examen?.nombre || 'Ensayo' }}</span>
          <span class="ui-dato-suave ellipsis">{{ d.metodo || d.examen?.metodo || '—' }}</span>
          <span class="num">{{ d.cantidadMuestras }}</span>
          <span class="num">{{ formatoCOP(d.precioUnitario) }}</span>
        </div>
      </div>

      <div class="oferta__acciones">
        <q-btn v-if="destacada.archivoPdf" flat no-caps color="primary" icon="download" label="Descargar oferta" @click="descargar(destacada)" />
        <q-btn v-if="destacada.estado === 'Enviada'" no-caps unelevated color="primary" icon="draw" label="Aceptar y firmar" @click="abrirFirma(destacada)" />
        <span v-else class="ui-dato-suave">Sin acciones pendientes sobre esta oferta.</span>
      </div>
    </section>

    <!-- Historial -->
    <div class="historial-cab">
      <span class="ui-micro">Historial · {{ historial.length }}</span>
    </div>

    <div class="ui-panel">
      <div class="tabla-cab">
        <span>Cotización</span>
        <span>Pre-solicitud</span>
        <span class="num">Valor</span>
        <span>Emitida</span>
        <span>Estado</span>
        <span />
      </div>

      <div v-for="c in historial" :key="c._id" class="ui-fila fila">
        <span class="mono fila__codigo ellipsis">{{ c.numeroCotizacion }}</span>
        <span class="ui-dato-suave ellipsis">{{ c.presolicitud }}</span>
        <span class="num fila__valor">{{ c.exonerada ? '$0' : formatoCOP(c.valorTotal) }}</span>
        <span class="ui-dato-suave">{{ formatDate(c.createdAt) }}</span>
        <EstadoBadge tipo="cotizacion" :estado="c.estado" />
        <div class="fila__accion">
          <q-btn v-if="c.estado === 'Enviada'" color="primary" label="Firmar" no-caps dense @click="abrirFirma(c)" />
          <q-btn v-else-if="c.archivoPdf" flat dense color="primary" icon="download" label="PDF" no-caps @click="descargar(c)" />
        </div>
      </div>

      <EstadoVacio
        v-if="!historial.length && !cargando"
        icono="request_quote"
        :texto="filas.length ? 'No hay otras cotizaciones para mostrar.' : 'Aún no tienes cotizaciones.'"
      />
      <div v-if="cargando" class="ui-vacio">Cargando cotizaciones…</div>
    </div>

    <!-- Diálogo de firma -->
    <q-dialog v-model="dialogo">
      <q-card style="width: 100%; max-width: 540px">
        <q-card-section>
          <div class="text-h6 text-weight-bold">Aceptar cotización</div>
          <div class="text-caption text-grey-7 q-mt-xs">
            {{ cotizacionSel?.numeroCotizacion }} ·
            {{ cotizacionSel?.exonerada ? 'Exonerada ($0)' : formatoCOP(cotizacionSel?.valorTotal) }}
          </div>
        </q-card-section>
        <q-card-section class="q-pt-none">
          <q-form novalidate @submit="aceptar" class="q-gutter-md">
            <q-banner dense class="bg-grey-1 text-grey-9" style="border: 1px solid #e3e9ef; border-radius: 8px">
              Al firmar aceptas las condiciones de la oferta de servicios, incluidos sus anexos.
            </q-banner>
            <q-input v-model="form.nombreFirmante" label="Nombre del firmante" outlined dense lazy-rules :rules="[obligatorio()]" />
            <q-input v-model="form.documentoFirmante" label="Documento del firmante" outlined dense lazy-rules :rules="[obligatorio()]" />
            <div>
              <div class="ui-micro q-mb-xs">Firma digital</div>
              <FirmaCanvas v-model="form.firmaImagen" />
            </div>
            <q-checkbox v-model="form.aceptaTerminos" label="Acepto las condiciones del servicio descritas en la oferta (incluidos sus anexos)" />
            <div class="row justify-end q-gutter-sm">
              <q-btn flat label="Cancelar" color="grey-7" v-close-popup no-caps />
              <q-btn type="submit" color="primary" label="Firmar y aceptar" :loading="guardando" no-caps />
            </div>
          </q-form>
        </q-card-section>
      </q-card>
    </q-dialog>

    <!-- Diálogo: nueva cotización (Administrador) -->
    <q-dialog v-model="dialogoNueva">
      <q-card style="width: 100%; max-width: 560px">
        <q-card-section>
          <div class="text-h6 text-weight-bold">Nueva cotización</div>
        </q-card-section>
        <q-card-section class="q-pt-none">
          <q-form novalidate @submit="crearCotizacion" class="q-gutter-md">
            <q-select
              v-model="formNueva.solicitud"
              label="Solicitud (pre-solicitud)"
              outlined
              dense
              :options="solicitudes"
              option-label="codigoPresolicitud"
              option-value="_id"
              emit-value
              map-options
              lazy-rules
              :rules="[obligatorio()]"
              @update:model-value="onSolicitudChange"
            >
              <template #option="scope">
                <q-item v-bind="scope.itemProps">
                  <q-item-section>
                    <q-item-label>{{ scope.opt.codigoPresolicitud }}</q-item-label>
                    <q-item-label caption>{{ scope.opt.descripcionMuestra }}</q-item-label>
                  </q-item-section>
                </q-item>
              </template>
            </q-select>

            <div v-if="examenesSolicitud.length" class="text-caption text-grey-7">
              Análisis de la solicitud:
              <q-chip v-for="e in examenesSolicitud" :key="String(e.examen?._id || e.examen)" dense size="sm" color="grey-3" text-color="grey-9">
                {{ e.examen?.nombre || '—' }}
              </q-chip>
            </div>
            <div v-else-if="formNueva.solicitud" class="text-caption text-warning">
              Esta solicitud no tiene análisis seleccionados.
            </div>

            <q-input
              v-model="formNueva.cantidad"
              type="text"
              inputmode="numeric"
              label="Cantidad de muestras por análisis"
              outlined
              dense
              lazy-rules
              :rules="[numeroObligatorio, (val) => aNumero(val) >= 1 || 'Mínimo 1']"
            />

            <div class="row justify-end q-gutter-sm">
              <q-btn flat label="Cancelar" color="grey-7" v-close-popup no-caps />
              <q-btn type="submit" color="primary" label="Generar cotización" :loading="guardando" no-caps />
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
import { useAuthStore } from '@/store/auth'
import FirmaCanvas from '@/components/Firma/FirmaCanvas.vue'
import { useNotificar } from '@/composables/useNotificar'
import { formatDate, formatoCOP } from '@/utils/formato'
import { numeroObligatorio, aNumero, obligatorio } from '@/utils/reglas'
import EstadoBadge from '@/components/UI/EstadoBadge.vue'
import EstadoVacio from '@/components/UI/EstadoVacio.vue'

const { notificarOk, notificarError } = useNotificar()
const auth = useAuthStore()
const puedeCotizar = computed(() => auth.tieneRol(['Administrador']))

const filas = ref([])
const cargando = ref(false)
const guardando = ref(false)
const dialogo = ref(false)
const cotizacionSel = ref(null)
const dialogoNueva = ref(false)
const solicitudes = ref([])
const examenesSolicitud = ref([])
const formNueva = reactive({ solicitud: null, cantidad: 1 })
const texto = ref('')

// Lista normalizada con pre-solicitud y cliente.
const todas = computed(() =>
  filas.value.map((c) => {
    const sol = c.solicitud || {}
    const u = sol.usuario || {}
    const nombre = `${u.nombres || ''} ${u.apellidos || ''}`.trim()
    return {
      ...c,
      presolicitud: sol.codigoPresolicitud || '—',
      cliente: nombre || u.correo || '—',
    }
  })
)

const visibles = computed(() => {
  const t = texto.value.trim().toLowerCase()
  if (!t) return todas.value
  return todas.value.filter((c) =>
    `${c.numeroCotizacion} ${c.presolicitud} ${c.cliente}`.toLowerCase().includes(t)
  )
})

// Foco: la oferta pendiente de firma más reciente o, si no hay, la última.
const destacada = computed(() => {
  const orden = [...todas.value].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  return orden.find((c) => c.estado === 'Enviada') || orden[0] || null
})

const historial = computed(() => visibles.value.filter((c) => c._id !== destacada.value?._id))

const resumen = computed(() => {
  const total = filas.value.length
  if (!total) return 'Revisa, firma y descarga la oferta de servicios.'
  const porFirmar = filas.value.filter((c) => c.estado === 'Enviada').length
  const base = total === 1 ? '1 cotización' : `${total} cotizaciones`
  return porFirmar ? `${base} · ${porFirmar} por firmar` : `${base} · ninguna pendiente`
})

const form = reactive({ nombreFirmante: '', documentoFirmante: '', firmaImagen: '', aceptaTerminos: false })

async function cargar() {
  cargando.value = true
  try {
    const data = await get('/cotizaciones')
    filas.value = data.data || []
  } catch (e) {
    notificarError(e, 'No se pudieron cargar las cotizaciones')
  } finally {
    cargando.value = false
  }
}

function abrirFirma(cot) {
  cotizacionSel.value = cot
  Object.assign(form, { nombreFirmante: '', documentoFirmante: '', firmaImagen: '', aceptaTerminos: false })
  dialogo.value = true
}

async function aceptar() {
  if (!form.firmaImagen) {
    notificarError('Debes dibujar tu firma')
    return
  }
  guardando.value = true
  try {
    await post(`/cotizaciones/${cotizacionSel.value._id}/aceptar`, { ...form })
    notificarOk('Cotización aceptada')
    dialogo.value = false
    await cargar()
  } catch (e) {
    notificarError(e, 'No se pudo aceptar la cotización')
  } finally {
    guardando.value = false
  }
}

async function descargar(cot) {
  try {
    const res = await get(`/cotizaciones/${cot._id}/pdf`, { responseType: 'blob' })
    const url = window.URL.createObjectURL(new Blob([res]))
    const a = document.createElement('a')
    a.href = url
    a.download = `${cot.numeroCotizacion}.pdf`
    a.click()
    window.URL.revokeObjectURL(url)
  } catch (e) {
    notificarError(e, 'No se pudo descargar el PDF')
  }
}

async function abrirNueva() {
  dialogoNueva.value = true
  if (!solicitudes.value.length) {
    try {
      const data = await get('/solicitudes')
      solicitudes.value = (data.data || []).filter((s) => s.estado === 'Pre-solicitud')
    } catch (e) {
      notificarError(e, 'No se pudieron cargar las solicitudes')
    }
  }
}

function onSolicitudChange(id) {
  const sol = solicitudes.value.find((s) => s._id === id)
  examenesSolicitud.value = sol?.examenes || []
}

async function crearCotizacion() {
  if (!formNueva.solicitud) return
  if (!examenesSolicitud.value.length) {
    notificarError('La solicitud no tiene análisis para cotizar')
    return
  }
  guardando.value = true
  try {
    const sol = solicitudes.value.find((s) => s._id === formNueva.solicitud)
    const examenes = examenesSolicitud.value.map((e) => ({
      examen: e.examen?._id || e.examen,
      cantidadMuestras: aNumero(formNueva.cantidad) || 1,
    }))
    const res = await post('/cotizaciones', { solicitud: formNueva.solicitud, examenes })
    const numero = res?.data?.numeroCotizacion || 'Cotización'
    notificarOk(`${numero} generada${sol?.codigoPresolicitud ? ` para ${sol.codigoPresolicitud}` : ''}`)
    dialogoNueva.value = false
    Object.assign(formNueva, { solicitud: null, cantidad: 1 })
    examenesSolicitud.value = []
    solicitudes.value = []
    await cargar()
  } catch (e) {
    notificarError(e, 'No se pudo generar la cotización')
  } finally {
    guardando.value = false
  }
}

onMounted(cargar)
</script>

<style scoped>
.cabecera__acciones {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.buscador { flex: 0 1 300px; min-width: 220px; }

/* Oferta en foco */
.oferta { padding: 20px 22px 16px; }
.oferta__cab {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
}
.oferta__datos { min-width: 0; }
.oferta__linea {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 4px;
}
.oferta__codigo { font-size: 21px; font-weight: 700; color: var(--ui-ink); }
.oferta__meta { margin-top: 4px; font-size: 12px; color: var(--ui-ink-soft); }
.oferta__monto {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  text-align: right;
  flex: 0 0 auto;
}
.oferta__valor { font-size: 22px; font-weight: 700; color: var(--ui-ink); letter-spacing: -0.01em; }

/* Detalle de la oferta */
.detalle { margin-top: 18px; border-top: 1px solid var(--ui-line); }
.detalle__cab,
.detalle__fila {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr) 70px 120px;
  align-items: center;
  gap: 14px;
  padding: 8px 0;
  font-size: 12.5px;
}
.detalle__cab {
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ui-ink-soft);
  border-bottom: 1px solid var(--ui-line);
}
.detalle__fila { border-bottom: 1px solid var(--ui-line); color: var(--ui-ink); }
.detalle__fila:last-child { border-bottom: 0; }
.num { text-align: right; }

.oferta__acciones {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
  padding-top: 12px;
}

/* Historial */
.historial-cab { display: flex; align-items: center; margin-top: 4px; }
.tabla-cab,
.fila {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr) 120px 104px 112px 88px;
  align-items: center;
  gap: 14px;
}
.tabla-cab {
  padding: 10px 16px;
  border-bottom: 1px solid var(--ui-line);
  font-size: 10.5px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  font-weight: 700;
  color: var(--ui-ink-soft);
}
.fila__codigo { font-size: 13px; font-weight: 600; color: var(--ui-ink); }
.fila__valor { font-size: 13px; font-weight: 600; color: var(--ui-ink); }
.fila__accion { display: flex; justify-content: flex-end; }

@media (max-width: 899px) {
  .tabla-cab { display: none; }
  .fila {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 12px;
  }
  .fila__codigo { flex: 1 1 auto; }
  .fila__valor { order: 2; }
  .fila :deep(.estado) { order: 3; margin-left: auto; }
  .fila > .ui-dato-suave { order: 4; font-size: 11.5px; }
  .fila__accion { order: 5; }
  .detalle__cab,
  .detalle__fila { grid-template-columns: minmax(0, 1.5fr) 60px 96px; }
  .detalle__cab span:nth-child(2),
  .detalle__fila span:nth-child(2) { display: none; }
  .oferta__monto { align-items: flex-start; text-align: left; }
}
</style>
