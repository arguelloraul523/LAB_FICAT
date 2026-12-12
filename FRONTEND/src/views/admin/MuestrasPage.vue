<template>
  <div>
    <EncabezadoPagina titulo="Muestras (gestión)" icono="biotech">
      <template #acciones>
        <q-btn flat color="primary" icon="refresh" label="Actualizar" no-caps @click="cargar" />
      </template>
    </EncabezadoPagina>

    <TablaDatos :filas="filas" :columnas="columnas" :cargando="cargando" mensaje-vacio="No hay muestras para gestionar">
      <template #body-cell-prioridad="props">
        <q-td :props="props"><span :class="props.value === 'A1' ? 'prioridad-a1' : 'prioridad-a2'">{{ props.value }}</span></q-td>
      </template>
      <template #body-cell-etapaActual="props">
        <q-td :props="props"><q-badge color="secondary" text-color="white">{{ props.value }}</q-badge></q-td>
      </template>
      <template #body-cell-estado="props">
        <q-td :props="props"><q-badge :color="colorEstado(props.value)" text-color="white">{{ props.value }}</q-badge></q-td>
      </template>
      <template #body-cell-acciones="props">
        <q-td :props="props">
          <q-btn flat dense round color="primary" icon="update" @click="abrirEtapa(props.row)">
            <q-tooltip>Cambiar etapa</q-tooltip>
          </q-btn>
          <q-btn flat dense round color="info" icon="send" @click="abrirObservaciones(props.row)">
            <q-tooltip>Enviar observaciones al cliente</q-tooltip>
          </q-btn>
          <q-btn flat dense round color="secondary" icon="picture_as_pdf" @click="verActa(props.row)">
            <q-tooltip>Acta de recepción (PDF)</q-tooltip>
          </q-btn>
          <q-btn v-if="props.row.estado !== 'Rechazada'" flat dense round color="negative" icon="block" @click="abrirRechazo(props.row)">
            <q-tooltip>Rechazar muestra</q-tooltip>
          </q-btn>
          <q-btn flat dense round color="secondary" icon="visibility" @click="abrirIdentidad(props.row)">
            <q-tooltip>Ver identidad del cliente</q-tooltip>
          </q-btn>
        </q-td>
      </template>
    </TablaDatos>

    <!-- Diálogo: cambiar etapa -->
    <q-dialog v-model="dialogoEtapa">
      <q-card style="width: 100%; max-width: 480px">
        <q-card-section>
          <div class="text-h6 text-weight-bold">Cambiar etapa</div>
          <div class="text-caption text-grey-7">Muestra {{ muestraSel?.codigoMuestra }}</div>
        </q-card-section>
        <q-card-section>
          <q-form novalidate @submit="guardarEtapa" class="q-gutter-md">
            <q-select v-model="formEtapa.etapaActual" label="Nueva etapa" outlined dense :options="etapas" lazy-rules :rules="[v => !!v || 'Obligatorio']" />
            <q-input v-model="formEtapa.justificacion" label="Justificación (obligatoria para Re-ensayo)" outlined dense type="textarea" />
            <div class="row justify-end q-gutter-sm">
              <q-btn flat label="Cancelar" color="grey-7" v-close-popup no-caps />
              <q-btn type="submit" color="primary" label="Guardar" :loading="guardando" no-caps />
            </div>
          </q-form>
        </q-card-section>
      </q-card>
    </q-dialog>

    <!-- Diálogo: enviar observaciones al cliente -->
    <q-dialog v-model="dialogoObs">
      <q-card style="width: 100%; max-width: 480px">
        <q-card-section>
          <div class="text-h6 text-weight-bold">Enviar observaciones al cliente</div>
          <div class="text-caption text-grey-7">Muestra {{ muestraSel?.codigoMuestra }}</div>
        </q-card-section>
        <q-card-section>
          <q-form novalidate @submit="enviarObservaciones" class="q-gutter-md">
            <q-input v-model="formObs.asunto" label="Asunto" outlined dense lazy-rules :rules="[v => !!v || 'Obligatorio']" />
            <q-input v-model="formObs.contenido" label="Observaciones" outlined dense type="textarea" autogrow lazy-rules :rules="[v => !!v || 'Obligatorio']" />
            <div class="row justify-end q-gutter-sm">
              <q-btn flat label="Cancelar" color="grey-7" v-close-popup no-caps />
              <q-btn type="submit" color="info" label="Enviar" :loading="guardando" no-caps />
            </div>
          </q-form>
        </q-card-section>
      </q-card>
    </q-dialog>
    <!-- Diálogo: rechazar muestra -->
    <q-dialog v-model="dialogoRechazo">
      <q-card style="width: 100%; max-width: 480px">
        <q-card-section>
          <div class="text-h6 text-weight-bold">Rechazar muestra</div>
          <div class="text-caption text-grey-7">Muestra {{ muestraSel?.codigoMuestra }}</div>
        </q-card-section>
        <q-card-section>
          <q-form novalidate @submit="rechazar" class="q-gutter-md">
            <q-select
              v-model="formRechazo.motivo"
              label="Motivo de rechazo"
              outlined
              dense
              :options="motivos"
              option-label="nombre"
              option-value="_id"
              emit-value
              map-options
              lazy-rules
              :rules="[v => !!v || 'Obligatorio']"
            />
            <q-input v-model="formRechazo.observaciones" label="Observaciones" outlined dense type="textarea" autogrow />
            <div class="row justify-end q-gutter-sm">
              <q-btn flat label="Cancelar" color="grey-7" v-close-popup no-caps />
              <q-btn type="submit" color="negative" label="Rechazar muestra" :loading="guardando" no-caps />
            </div>
          </q-form>
        </q-card-section>
      </q-card>
    </q-dialog>
    <!-- Diálogo: revelar identidad del cliente (RF-29, reautenticación + motivo auditado) -->
    <q-dialog v-model="dialogoIdentidad">
      <q-card style="width: 100%; max-width: 480px">
        <q-card-section>
          <div class="text-h6 text-weight-bold">Revelar identidad del cliente</div>
          <div class="text-caption text-grey-7">Muestra {{ muestraSel?.codigoMuestra }}</div>
        </q-card-section>
        <q-card-section>
          <template v-if="!clienteRevelado">
            <q-form novalidate @submit="revelarIdentidad" class="q-gutter-md">
              <q-input v-model="formIdentidad.contrasena" type="password" label="Tu contraseña" outlined dense lazy-rules :rules="[obligatorio('Obligatoria')]" />
              <q-input v-model="formIdentidad.motivo" label="Motivo de la consulta" outlined dense type="textarea" autogrow lazy-rules :rules="[obligatorio('Obligatorio')]" />
              <div class="row justify-end q-gutter-sm">
                <q-btn flat label="Cancelar" color="grey-7" v-close-popup no-caps />
                <q-btn type="submit" color="primary" label="Revelar" :loading="guardando" no-caps />
              </div>
            </q-form>
          </template>
          <template v-else>
            <q-list dense bordered class="rounded-borders">
              <q-item><q-item-section>Nombre</q-item-section><q-item-section side>{{ clienteRevelado.nombres }} {{ clienteRevelado.apellidos }}</q-item-section></q-item>
              <q-item><q-item-section>Documento</q-item-section><q-item-section side>{{ clienteRevelado.tipoDocumento }} {{ clienteRevelado.numeroDocumento }}</q-item-section></q-item>
              <q-item><q-item-section>Correo</q-item-section><q-item-section side>{{ clienteRevelado.correo }}</q-item-section></q-item>
              <q-item><q-item-section>Teléfono</q-item-section><q-item-section side>{{ clienteRevelado.telefono || '—' }}</q-item-section></q-item>
            </q-list>
            <div class="row justify-end q-mt-md">
              <q-btn flat color="grey-7" label="Cerrar" v-close-popup no-caps />
            </div>
          </template>
        </q-card-section>
      </q-card>
    </q-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import EncabezadoPagina from '@/components/Encabezados/EncabezadoPagina.vue'
import TablaDatos from '@/components/Tables/TablaDatos.vue'
import { get, post, put } from '@/services/api.service'
import { useNotificar } from '@/composables/useNotificar'
import { obligatorio } from '@/utils/reglas'

const { notificarOk, notificarError, notificarInfo, validacionFallida } = useNotificar()

const filas = ref([])
const cargando = ref(false)
const guardando = ref(false)
const dialogoEtapa = ref(false)
const dialogoObs = ref(false)
const dialogoRechazo = ref(false)
const dialogoIdentidad = ref(false)
const muestraSel = ref(null)
const motivos = ref([])

// 'Cancelada' la escribe solo el servidor al rechazar (no se selecciona).
const etapas = ['Recepción', 'Análisis', 'Observaciones', 'Resultados', 'Validación', 'Re-ensayo', 'Finalizada']

const columnas = [
  { name: 'codigoMuestra', label: 'Código', field: 'codigoMuestra', align: 'left', style: 'white-space: nowrap' },
  { name: 'prioridad', label: 'Prioridad', field: 'prioridad', align: 'center', style: 'width: 90px' },
  { name: 'numeroTurno', label: 'Turno', field: 'numeroTurno', align: 'center', style: 'width: 80px' },
  { name: 'etapaActual', label: 'Etapa', field: 'etapaActual', align: 'center' },
  { name: 'estado', label: 'Estado', field: 'estado', align: 'center' },
  { name: 'acciones', label: 'Acciones', field: '', align: 'right', style: 'width: 190px' },
]

// Color del badge de estado (el estado lo fija el servidor).
const COLOR_ESTADO = {
  Aceptada: 'positive',
  'En observación': 'warning',
  Rechazada: 'negative',
  Recibida: 'grey-6',
}
const colorEstado = (estado) => COLOR_ESTADO[estado] || 'grey-6'

const formEtapa = reactive({ etapaActual: '', justificacion: '' })
const formObs = reactive({ asunto: '', contenido: '' })
const formRechazo = reactive({ motivo: null, observaciones: '' })
const formIdentidad = reactive({ contrasena: '', motivo: '' })
const clienteRevelado = ref(null)

// Acta de recepción CAT-ST-MI-F-002 en PDF (se abre en otra pestaña).
async function verActa(row) {
  try {
    const blob = await get(`/muestras/${row._id}/acta-recepcion`, { responseType: 'blob' })
    const url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }))
    window.open(url, '_blank')
  } catch (e) {
    notificarError(e, 'No se pudo generar el acta de recepción')
  }
}

async function cargar() {
  cargando.value = true
  try {
    const data = await get('/muestras')
    filas.value = data.data || []
  } catch (e) {
    notificarError(e, 'No se pudieron cargar las muestras')
  } finally {
    cargando.value = false
  }
}

function abrirEtapa(fila) {
  muestraSel.value = fila
  Object.assign(formEtapa, { etapaActual: fila.etapaActual, justificacion: '' })
  dialogoEtapa.value = true
}

async function guardarEtapa() {
  guardando.value = true
  try {
    await put(`/muestras/${muestraSel.value._id}/cambiar-etapa`, formEtapa)
    notificarOk('Etapa actualizada')
    dialogoEtapa.value = false
    await cargar()
  } catch (e) {
    notificarError(e, 'No se pudo cambiar la etapa')
  } finally {
    guardando.value = false
  }
}

function abrirObservaciones(fila) {
  muestraSel.value = fila
  Object.assign(formObs, {
    asunto: `Observaciones de tu muestra ${fila.codigoMuestra || ''}`.trim(),
    contenido: '',
  })
  dialogoObs.value = true
}

async function enviarObservaciones() {
  const clienteId = muestraSel.value?.solicitud?.usuario
  if (!clienteId) {
    notificarError('No se encontró el cliente de esta muestra')
    return
  }
  guardando.value = true
  try {
    await post('/notificaciones/enviar-correo', {
      usuario: clienteId,
      asunto: formObs.asunto,
      contenido: formObs.contenido,
    })
    notificarOk('Observaciones enviadas al cliente')
    dialogoObs.value = false
  } catch (e) {
    notificarError(e, 'No se pudieron enviar las observaciones')
  } finally {
    guardando.value = false
  }
}

async function abrirRechazo(fila) {
  muestraSel.value = fila
  Object.assign(formRechazo, { motivo: null, observaciones: '' })
  if (!motivos.value.length) {
    try {
      const data = await get('/rechazos/motivos')
      motivos.value = data.data || []
    } catch (e) {
      notificarError(e, 'No se pudieron cargar los motivos de rechazo')
    }
  }
  dialogoRechazo.value = true
}

async function rechazar() {
  guardando.value = true
  try {
    await post('/rechazos', {
      muestra: muestraSel.value._id,
      motivo: formRechazo.motivo,
      observaciones: formRechazo.observaciones,
    })
    notificarOk('Muestra rechazada; se notificó al cliente (App + correo)')
    dialogoRechazo.value = false
    await cargar()
  } catch (e) {
    notificarError(e, 'No se pudo rechazar la muestra')
  } finally {
    guardando.value = false
  }
}

function abrirIdentidad(fila) {
  muestraSel.value = fila
  Object.assign(formIdentidad, { contrasena: '', motivo: '' })
  clienteRevelado.value = null
  dialogoIdentidad.value = true
}

async function revelarIdentidad() {
  guardando.value = true
  try {
    const data = await put(`/muestras/${muestraSel.value._id}/datos-cliente`, {
      contrasena: formIdentidad.contrasena,
      motivo: formIdentidad.motivo,
    })
    clienteRevelado.value = data.data?.cliente || null
    notificarOk('Identidad revelada; la consulta quedó auditada')
  } catch (e) {
    notificarError(e, 'No se pudo revelar la identidad')
  } finally {
    guardando.value = false
  }
}

onMounted(cargar)
</script>