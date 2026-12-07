<template>
  <div>
    <EncabezadoPagina
      titulo="Informes de resultados"
      subtitulo="Sube y aprueba el informe (RF-25): el cliente solo lo descarga con la encuesta completa (RF-26)"
      icono="description"
    />

    <TablaDatos
      :filas="filas"
      :columnas="columnas"
      :cargando="cargando"
      mensaje-vacio="Aún no hay informes cargados"
    >
      <template #body-cell-codigo="props">
        <q-td :props="props">
          <span class="text-weight-medium">{{ props.row.muestra?.codigoMuestra || '—' }}</span>
        </q-td>
      </template>

      <template #body-cell-cliente="props">
        <q-td :props="props">{{ nombreCliente(props.row.muestra) }}</q-td>
      </template>

      <template #body-cell-presolicitud="props">
        <q-td :props="props">{{ props.row.muestra?.solicitud?.codigoPresolicitud || '—' }}</q-td>
      </template>

      <template #body-cell-estado="props">
        <q-td :props="props">
          <q-badge :color="props.value === 'Aprobado' ? 'positive' : 'warning'" text-color="white">
            {{ props.value }}
          </q-badge>
        </q-td>
      </template>

      <template #body-cell-fecha="props">
        <q-td :props="props">{{ formatDate(props.row.fechaValidacion || props.row.createdAt) }}</q-td>
      </template>

      <template #body-cell-acciones="props">
        <q-td :props="props">
          <q-btn
            v-if="props.row.estado !== 'Aprobado'"
            flat
            dense
            color="positive"
            icon="verified"
            @click="aprobar(props.row)"
          >
            <q-tooltip>Aprobar informe</q-tooltip>
          </q-btn>
          <q-btn
            v-if="props.row.estado === 'Aprobado'"
            flat
            dense
            color="primary"
            icon="download"
            @click="descargar(props.row)"
          >
            <q-tooltip>Descargar PDF</q-tooltip>
          </q-btn>
          <q-btn flat dense color="negative" icon="delete" @click="eliminar(props.row)">
            <q-tooltip>Eliminar</q-tooltip>
          </q-btn>
        </q-td>
      </template>

      <template #acciones-tabla>
        <q-btn color="primary" icon="upload_file" label="Subir informe" no-caps @click="abrir" />
      </template>

      <template #vacio>
        <q-btn
          color="primary"
          icon="upload_file"
          label="Subir el primer informe"
          no-caps
          @click="abrir"
        />
        <div class="text-caption text-grey-7 q-mt-sm">
          Antes necesitas una muestra recibida. Si no hay, créala en «Recepción».
        </div>
      </template>
    </TablaDatos>

    <q-dialog v-model="dialogo" persistent>
      <q-card style="width: 100%; max-width: 560px">
        <q-card-section>
          <div class="text-h6 text-weight-bold">Subir informe de resultados</div>
          <div class="text-caption text-grey-7">
            Nace "En revisión"; queda disponible para el cliente al aprobarlo.
          </div>
        </q-card-section>

        <q-card-section class="q-pt-none">
          <q-form novalidate class="q-gutter-md" @submit="guardar">
            <q-select
              v-model="form.muestra"
              :options="muestras"
              option-label="etiqueta"
              option-value="_id"
              emit-value
              map-options
              label="Muestra"
              outlined
              dense
              lazy-rules
              :rules="[(v) => !!v || 'Selecciona la muestra']"
              hint="El informe queda visible para el cliente dueño de la muestra."
            />

            <q-file
              v-model="form.archivoPdf"
              label="Informe en PDF (máx. 5 MB)"
              outlined
              dense
              accept=".pdf,application/pdf"
              lazy-rules
              :rules="[(v) => !!v || 'Adjunta el PDF']"
            >
              <template #prepend><q-icon name="picture_as_pdf" /></template>
            </q-file>

            <div class="row justify-end q-gutter-sm">
              <q-btn flat label="Cancelar" color="grey-7" v-close-popup no-caps />
              <q-btn type="submit" color="primary" label="Subir" :loading="guardando" no-caps />
            </div>
          </q-form>
        </q-card-section>
      </q-card>
    </q-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import EncabezadoPagina from '@/components/Encabezados/EncabezadoPagina.vue'
import TablaDatos from '@/components/Tables/TablaDatos.vue'
import { get, post, put, del } from '@/services/api.service'
import { useNotificar } from '@/composables/useNotificar'
import { useConfirmar } from '@/composables/useConfirmar'
import { formatDate } from '@/utils/formato'

const { notificarOk, notificarError } = useNotificar()
const { confirmar } = useConfirmar()

const filas = ref([])
const muestras = ref([])
const cargando = ref(false)
const guardando = ref(false)
const dialogo = ref(false)

const form = reactive({ muestra: null, archivoPdf: null })

const columnas = [
  { name: 'codigo', label: 'Muestra', field: 'muestra', align: 'left' },
  { name: 'cliente', label: 'Cliente', field: 'muestra', align: 'left' },
  { name: 'presolicitud', label: 'Pre-solicitud', field: 'muestra', align: 'left' },
  { name: 'estado', label: 'Estado', field: 'estado', align: 'left' },
  { name: 'fecha', label: 'Fecha de validación', field: 'fechaValidacion', align: 'left' },
  { name: 'acciones', label: 'Acciones', field: '', align: 'left' },
]

// Nombre visible del cliente dueño de la muestra (empresa o persona natural).
function nombreCliente(muestra) {
  const u = muestra?.solicitud?.usuario
  if (!u) return '—'
  return u.razonSocial || [u.nombres, u.apellidos].filter(Boolean).join(' ') || '—'
}

async function cargar() {
  cargando.value = true
  try {
    const data = await get('/informes')
    filas.value = data.data || []
  } catch (e) {
    notificarError(e, 'No se pudieron cargar los informes')
  } finally {
    cargando.value = false
  }
}

async function cargarMuestras() {
  try {
    const data = await get('/muestras')
    muestras.value = (data.data || []).map((m) => ({
      _id: m._id,
      etiqueta: `${m.codigoMuestra} · ${nombreCliente(m)} · ${
        m.solicitud?.codigoPresolicitud || '—'
      } · ${m.etapaActual}`,
    }))
  } catch (e) {
    notificarError(e, 'No se pudieron cargar las muestras')
  }
}

function abrir() {
  form.muestra = null
  form.archivoPdf = null
  dialogo.value = true
  if (!muestras.value.length) cargarMuestras()
}

async function guardar() {
  guardando.value = true
  try {
    const fd = new FormData()
    fd.append('muestra', form.muestra)
    fd.append('archivoPdf', form.archivoPdf)
    await post('/informes', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
    notificarOk('Informe subido en revisión. Apruébalo para que el cliente pueda verlo.')
    dialogo.value = false
    cargar()
  } catch (e) {
    notificarError(e, 'No se pudo subir el informe')
  } finally {
    guardando.value = false
  }
}

async function aprobar(row) {
  const ok = await confirmar({
    titulo: 'Aprobar informe',
    mensaje: `¿Aprobar el informe de la muestra ${row.muestra?.codigoMuestra || ''}?`,
    textoOk: 'Aprobar',
  })
  if (!ok) return
  try {
    await put(`/informes/${row._id}/aprobar`)
    notificarOk('Informe aprobado. El cliente ya puede responder la encuesta y descargarlo.')
    cargar()
  } catch (e) {
    notificarError(e, 'No se pudo aprobar el informe')
  }
}

async function descargar(row) {
  try {
    const blob = await get(`/informes/${row._id}/pdf`, { responseType: 'blob' })
    const url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `informe-${row.muestra?.codigoMuestra || row._id}.pdf`
    a.click()
    URL.revokeObjectURL(url)
  } catch (e) {
    notificarError(e, 'No se pudo descargar el informe')
  }
}

async function eliminar(row) {
  const ok = await confirmar({
    titulo: 'Eliminar informe',
    mensaje: 'Esta acción no se puede deshacer.',
    textoOk: 'Eliminar',
    color: 'negative',
  })
  if (!ok) return
  try {
    await del(`/informes/${row._id}`)
    notificarOk('Informe eliminado')
    cargar()
  } catch (e) {
    notificarError(e, 'No se pudo eliminar el informe')
  }
}

onMounted(cargar)
</script>
