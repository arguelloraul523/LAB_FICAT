<template>
  <div>
    <EncabezadoPagina titulo="Cotizaciones" icono="request_quote">
      <template #acciones>
        <q-input
          v-model="texto"
          dense
          outlined
          clearable
          debounce="200"
          label="Buscar número o PRE"
          class="q-mr-sm"
          style="min-width: 220px"
        >
          <template #prepend><q-icon name="search" /></template>
        </q-input>
        <q-btn v-if="puedeCotizar" color="primary" icon="add" label="Nueva cotización" no-caps @click="abrirNueva" />
      </template>
    </EncabezadoPagina>

    <TablaDatos :filas="filasVisibles" :columnas="columnas" :cargando="cargando" mensaje-vacio="No hay cotizaciones">
      <template #body-cell-estado="props">
        <q-td :props="props"><q-badge :color="colorEstado(props.value)" text-color="white">{{ props.value }}</q-badge></q-td>
      </template>
      <template #body-cell-valorTotal="props">
        <q-td :props="props"><span class="text-weight-medium">{{ props.row.exonerada ? 'Exonerada ($0)' : formatoCOP(props.value) }}</span></q-td>
      </template>
      <template #body-cell-acciones="props">
        <q-td :props="props">
          <q-btn
            v-if="props.row.estado === 'Enviada'"
            color="primary"
            label="Aceptar y firmar"
            no-caps
            dense
            @click="abrirFirma(props.row)"
          />
          <q-btn v-else-if="props.row.archivoPdf" flat dense color="primary" icon="download" label="PDF" no-caps @click="descargar(props.row)" />
        </q-td>
      </template>
    </TablaDatos>

    <!-- Diálogo de firma -->
    <q-dialog v-model="dialogo">
      <q-card style="width: 100%; max-width: 540px">
        <q-card-section>
          <div class="text-h6 text-weight-bold">Aceptar cotización</div>
          <div class="text-caption text-grey-7">{{ cotizacionSel?.numeroCotizacion }}</div>
        </q-card-section>
        <q-card-section>
          <q-form novalidate @submit="aceptar" class="q-gutter-md">
            <q-input v-model="form.nombreFirmante" label="Nombre del firmante" outlined dense lazy-rules :rules="[val => !!val || 'Obligatorio']" />
            <q-input v-model="form.documentoFirmante" label="Documento del firmante" outlined dense lazy-rules :rules="[val => !!val || 'Obligatorio']" />
            <div class="text-caption text-grey-7">Firma digital</div>
            <FirmaCanvas v-model="form.firmaImagen" />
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
        <q-card-section>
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
              :rules="[val => !!val || 'Obligatorio']"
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
              <q-chip v-for="e in examenesSolicitud" :key="String(e.examen?._id || e.examen)" dense size="sm" color="primary" text-color="white">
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
import EncabezadoPagina from '@/components/Encabezados/EncabezadoPagina.vue'
import TablaDatos from '@/components/Tables/TablaDatos.vue'
import { get, post } from '@/services/api.service'
import { useAuthStore } from '@/store/auth'
import FirmaCanvas from '@/components/Firma/FirmaCanvas.vue'
import { useNotificar } from '@/composables/useNotificar'
// Reglas de Quasar: el navegador no valida nada (sin type=number/min/required).
import { numeroObligatorio, aNumero } from '@/utils/reglas'

const { notificarOk, notificarError, notificarInfo, validacionFallida } = useNotificar()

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

const columnas = computed(() => [
  { name: 'numeroCotizacion', label: 'Número', field: 'numeroCotizacion', align: 'left' },
  { name: 'presolicitud', label: 'Pre-solicitud', field: 'presolicitud', align: 'left' },
  ...(auth.rol === 'Administrador'
    ? [{ name: 'cliente', label: 'Cliente', field: 'cliente', align: 'left' }]
    : []),
  { name: 'valorTotal', label: 'Valor', field: 'valorTotal', align: 'left' },
  { name: 'estado', label: 'Estado', field: 'estado', align: 'left' },
  { name: 'fecha', label: 'Fecha', field: 'fecha', align: 'left', format: (v) => (v ? new Date(v).toLocaleDateString('es-CO') : '—') },
  { name: 'acciones', label: 'Acciones', field: '', align: 'left' },
])

const texto = ref('')

// Filtro local por número, código de pre-solicitud o cliente.
const filasVisibles = computed(() => {
  const t = texto.value.trim().toLowerCase()
  return filas.value
    .map((c) => {
      const sol = c.solicitud || {}
      const u = sol.usuario || {}
      const nombre = `${u.nombres || ''} ${u.apellidos || ''}`.trim()
      return {
        ...c,
        presolicitud: sol.codigoPresolicitud || '—',
        cliente: nombre || u.correo || '—',
        fecha: c.createdAt,
      }
    })
    .filter((c) => !t || `${c.numeroCotizacion} ${c.presolicitud} ${c.cliente}`.toLowerCase().includes(t))
    // La cotización más reciente primero (queda de primeras tras generarla).
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
})

const form = reactive({ nombreFirmante: '', documentoFirmante: '', firmaImagen: '', aceptaTerminos: false })

function formatoCOP(v) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(v || 0)
}

function colorEstado(estado) {
  return { Enviada: 'info', Aceptada: 'positive', 'No aceptada': 'negative' }[estado] || 'grey-7'
}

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

// ===== Nueva cotización (Administrador) =====
async function abrirNueva() {
  dialogoNueva.value = true
  if (!solicitudes.value.length) {
    try {
      const data = await get('/solicitudes')
      // Solo se cotizan solicitudes en estado inicial (Pre-solicitud), la más reciente primero.
      solicitudes.value = (data.data || [])
        .filter((s) => s.estado === 'Pre-solicitud')
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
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
    solicitudes.value = [] // la usada ya no está "Pre-solicitud": recargar al abrir
    await cargar()
  } catch (e) {
    notificarError(e, 'No se pudo generar la cotización')
  } finally {
    guardando.value = false
  }
}

onMounted(cargar)
</script>