<template>
  <div>
    <EncabezadoPagina
      titulo="Recepción de muestras"
      subtitulo="Busca la solicitud pagada y registra el ingreso (RF-17). Sin pago aprobado no se recibe (RF-09)"
      icono="inbox"
    />

    <!-- Pasos: se resaltan solos según el avance -->
    <div class="pasos q-mb-md">
      <div v-for="(p, i) in PASOS" :key="p" class="paso-chip" :class="{ activo: paso === i, hecho: paso > i }">
        <span class="n"><q-icon v-if="paso > i" name="check" size="14px" /><template v-else>{{ i + 1 }}</template></span>
        {{ p }}
      </div>
    </div>

    <!-- 1. Buscar -->
    <q-card flat bordered class="card-suave">
      <q-card-section>
        <div class="text-subtitle2 text-weight-bold">1. Busca la solicitud</div>
        <div class="text-caption text-grey-7 q-mb-sm">
          El código PRE-AAAA-NNNN aparece en la cotización aceptada y en el correo con las
          instrucciones de muestra. También puedes elegirla de la lista de abajo.
        </div>
        <q-form class="fila-buscar" @submit.prevent="buscar">
          <q-input
            v-model="codigo"
            outlined
            dense
            class="campo-buscar"
            placeholder="PRE-2026-0001"
          >
            <template #prepend><q-icon name="search" /></template>
          </q-input>
          <q-btn
            type="submit"
            color="primary"
            label="Buscar"
            no-caps
            :loading="buscando"
            class="btn-buscar"
          />
        </q-form>
      </q-card-section>
    </q-card>

    <!-- Solicitudes con pago aprobado esperando recepción -->
    <q-card flat bordered class="card-suave q-mt-md">
      <q-card-section class="row items-center justify-between">
        <div>
          <div class="text-subtitle2 text-weight-bold">Solicitudes listas para recibir</div>
          <div class="text-caption text-grey-7">Solo aparecen las que ya tienen el pago aprobado.</div>
        </div>
        <q-btn flat dense icon="refresh" label="Actualizar" no-caps :loading="cargando" @click="cargarListas" />
      </q-card-section>
      <q-table
        :rows="listas"
        :columns="columnas"
        row-key="_id"
        :loading="cargando"
        :rows-per-page-options="[5, 10, 25, 0]"
        no-data-label="No hay solicitudes pagadas esperando recepción"
        flat
        dense
      >
        <template #body-cell-cliente="props">
          <q-td :props="props">{{ nombreCompleto(props.row.usuario) || '—' }}</q-td>
        </template>
        <template #body-cell-examenes="props">
          <q-td :props="props">{{ props.row.examenes?.length || 0 }}</q-td>
        </template>
        <template #body-cell-acciones="props">
          <q-td :props="props">
            <q-btn flat dense color="primary" icon="inbox" label="Recibir" no-caps @click="elegir(props.row)" />
          </q-td>
        </template>
      </q-table>
    </q-card>

    <!-- 2. Resultado de la búsqueda -->
    <q-card v-if="resultado" flat bordered class="card-suave q-mt-md">
      <q-card-section>
        <div class="row items-center justify-between">
          <div>
            <div class="text-subtitle2 text-weight-bold">2. Revisa la solicitud</div>
            <div class="text-caption text-grey-7">
              {{ resultado.solicitud?.codigoPresolicitud }} ·
              {{ nombreCompleto(resultado.solicitud?.usuario) || 'Cliente' }}
            </div>
          </div>
          <q-badge :color="resultado.aptaRecepcion ? 'positive' : 'negative'" text-color="white">
            {{ resultado.aptaRecepcion ? 'Pago aprobado' : 'No apta' }}
          </q-badge>
        </div>

        <div v-if="resultado.solicitud?.descripcionMuestra" class="text-caption q-mt-sm">
          {{ resultado.solicitud.descripcionMuestra }}
        </div>

        <div class="q-mt-sm">
          <q-chip v-for="e in examenes" :key="e.value" dense outline color="primary" :icon="e.icono">
            {{ e.label }}
          </q-chip>
        </div>

        <div v-if="!resultado.aptaRecepcion" class="aviso q-mt-sm">
          <q-icon name="info" color="warning" />
          {{ resultado.motivo }}
          <div class="text-caption q-mt-xs">
            Revisa el pago en <b>Dashboard → Pagos pendientes</b>. Cuando se apruebe, la
            solicitud aparecerá aquí como apta.
          </div>
        </div>

        <div v-if="resultado.muestras?.length" class="aviso aviso-info q-mt-sm">
          <q-icon name="warning" color="info" />
          Esta solicitud ya tiene {{ resultado.muestras.length }} muestra(s) registrada(s):
          <b>{{ resultado.muestras.map((m) => m.codigoMuestra).join(', ') }}</b>.
          Solo recibe de nuevo si la anterior fue rechazada.
        </div>

        <div v-if="resultado.aptaRecepcion" class="q-mt-md">
          <q-btn color="primary" icon="inbox" label="3. Registrar recepción" no-caps @click="abrirRecibir" />
        </div>
      </q-card-section>
    </q-card>

    <!-- Formulario de recepción -->
    <q-dialog v-model="dialogo" persistent>
      <q-card style="width: 100%; max-width: 560px">
        <q-card-section>
          <div class="text-h6 text-weight-bold">Registrar recepción</div>
          <div class="text-caption text-grey-7">
            {{ resultado?.solicitud?.codigoPresolicitud }} · al guardar se asigna el código A1/A2 y el turno del día.
          </div>
        </q-card-section>

        <q-card-section class="q-pt-none">
          <q-form novalidate class="q-gutter-y-md" @submit="recibir">
            <div class="text-subtitle2 text-weight-bold">Datos de la entrega</div>

            <q-input
              v-model="form.entregadoPor"
              label="Quién entrega la muestra"
              outlined
              dense
              lazy-rules
              :rules="[(v) => !!v || 'Obligatorio']"
            />

            <FechaHoraInput
              v-model="form.fechaHoraEntrega"
              label="Fecha y hora de entrega"
              requerido
            />

            <div class="row q-col-gutter-md">
              <q-input
                v-model="form.cantidadRecibida"
                type="text"
                inputmode="decimal"
                label="Cantidad recibida"
                outlined
                dense
                class="col-12 col-sm-6"
                lazy-rules
                :rules="[numeroObligatorio]"
              />
              <q-input
                v-model="form.unidadMedida"
                label="Unidad (g, mL, unidad…)"
                outlined
                dense
                class="col-12 col-sm-6"
                lazy-rules
                :rules="[(v) => !!v || 'Obligatorio']"
              />
            </div>

            <div class="row q-col-gutter-md">
              <q-select
                v-model="form.estadoEmpaque"
                label="Estado del empaque"
                outlined
                dense
                class="col-12 col-sm-6"
                :options="['Buen estado', 'Malas condiciones']"
              />
              <q-select
                v-model="form.estadoInicial"
                label="Resultado de la revisión"
                outlined
                dense
                class="col-12 col-sm-6"
                :options="['Aceptada', 'En observación']"
              />
            </div>
            <div class="text-caption text-grey-7">
              «En observación» deja la muestra pendiente de decisión.
            </div>

            <q-input
              v-model="form.temperaturaRecepcion"
              type="text"
              inputmode="decimal"
              :label="requiereTemperatura ? 'Temperatura de recepción (°C) — obligatoria' : 'Temperatura de recepción (°C, opcional)'"
              outlined
              dense
              lazy-rules
              :rules="[requiereTemperatura ? numeroObligatorio : numero]"
              :hint="requiereTemperatura ? 'Algún análisis cotizado exige conservación en frío' : ''"
            />

            <q-select
              v-model="form.itemCotizacion"
              :options="examenes"
              option-label="label"
              option-value="label"
              emit-value
              map-options
              label="Ítem de la cotización que se recibe"
              outlined
              dense
            />

            <q-expansion-item icon="place" label="Datos de recolección (opcional)" dense>
              <div class="q-gutter-y-md q-pt-sm">
                <div class="row q-col-gutter-md">
                  <q-select
                    v-model="form.departamento"
                    label="Departamento"
                    outlined
                    dense
                    use-input
                    :options="departamentos"
                    class="col-12 col-sm-6"
                  />
                  <q-input
                    v-model="form.municipioRecoleccion"
                    label="Municipio"
                    outlined
                    dense
                    class="col-12 col-sm-6"
                  />
                </div>
                <q-input v-model="form.direccionTomaMuestra" label="Dirección de toma" outlined dense />
                <q-input v-model="form.lugarTomaMuestra" label="Lugar de toma" outlined dense />
                <q-input v-model="form.recolectadaPor" label="Recolectada por" outlined dense />
                <q-input v-model="form.procedimientoMuestreo" label="Procedimiento de muestreo" outlined dense />
                <q-input v-model="form.matrizMuestra" label="Matriz de la muestra" outlined dense />
                <FechaHoraInput v-model="form.fechaHoraRecoleccion" label="Fecha y hora de recolección" />
              </div>
            </q-expansion-item>

            <div class="row justify-end q-gutter-sm">
              <q-btn flat label="Cancelar" color="grey-7" v-close-popup no-caps />
              <q-btn type="submit" color="primary" label="Recibir muestra" :loading="guardando" no-caps />
            </div>
          </q-form>
        </q-card-section>
      </q-card>
    </q-dialog>

    <!-- Confirmación con el código asignado -->
    <q-dialog v-model="exito">
      <q-card style="width: 100%; max-width: 420px">
        <q-card-section class="text-center">
          <q-icon name="check_circle" color="positive" size="42px" />
          <div class="text-h6 text-weight-bold q-mt-sm">Muestra recibida</div>
          <div class="text-body2 q-mt-xs">
            Código <b>{{ creada?.codigoMuestra }}</b>
            <span v-if="creada?.prioridad"> · Prioridad {{ creada.prioridad }}</span>
            <span v-if="creada?.numeroTurno"> · Turno {{ creada.numeroTurno }}</span>
          </div>
          <div class="text-caption text-grey-7 q-mt-xs">
            El cliente ya recibe las notificaciones del avance.
          </div>
        </q-card-section>
        <q-card-actions vertical class="q-pa-md q-gutter-sm">
          <q-btn color="primary" icon="print" label="Imprimir rótulo" no-caps :loading="imprimiendo" @click="imprimirRotulo" />
          <q-btn outline color="primary" icon="picture_as_pdf" label="Acta de recepción" no-caps :loading="imprimiendo" @click="imprimirActa" />
          <q-btn outline color="primary" icon="assessment" label="Ver en Muestras (gestión)" no-caps :to="{ name: 'muestras-admin' }" />
          <q-btn flat label="Recibir otra" color="grey-7" no-caps @click="cerrarExito" />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import EncabezadoPagina from '@/components/Encabezados/EncabezadoPagina.vue'
import FechaHoraInput from '@/components/Forms/FechaHoraInput.vue'
import { get, post } from '@/services/api.service'
import { useNotificar } from '@/composables/useNotificar'
import { nombreCompleto, fechaHoraLocal, aISO } from '@/utils/formato'
// Reglas de Quasar: el navegador no valida nada (sin type=number/required).
import { numero, numeroObligatorio } from '@/utils/reglas'

const { notificarOk, notificarError } = useNotificar()

const PASOS = ['Buscar', 'Verificar pago', 'Registrar recepción']
const paso = ref(0)

const codigo = ref('')
const resultado = ref(null)
const listas = ref([])
const cargando = ref(false)
const buscando = ref(false)
const dialogo = ref(false)
const exito = ref(false)
const guardando = ref(false)
const imprimiendo = ref(false)
const creada = ref(null)

const columnas = [
  { name: 'codigoPresolicitud', label: 'Solicitud', field: 'codigoPresolicitud', align: 'left' },
  { name: 'cliente', label: 'Cliente', field: 'usuario', align: 'left' },
  { name: 'examenes', label: 'Exámenes', field: 'examenes', align: 'center' },
  { name: 'acciones', label: '', field: '', align: 'right' },
]

// Departamentos de Colombia para el origen de la muestra (CAT-ST-MI-F-002).
const departamentos = ['Amazonas', 'Antioquia', 'Arauca', 'Atlántico', 'Bolívar', 'Boyacá', 'Caldas', 'Caquetá', 'Casanare', 'Cauca', 'Cesar', 'Chocó', 'Córdoba', 'Cundinamarca', 'Guainía', 'Guaviare', 'Huila', 'La Guajira', 'Magdalena', 'Meta', 'Nariño', 'Norte de Santander', 'Putumayo', 'Quindío', 'Risaralda', 'San Andrés', 'Santander', 'Sucre', 'Tolima', 'Valle del Cauca', 'Vaupés', 'Vichada']

const formVacio = () => ({
  entregadoPor: '',
  fechaHoraEntrega: '',
  cantidadRecibida: null,
  unidadMedida: '',
  estadoEmpaque: 'Buen estado',
  estadoInicial: 'Aceptada',
  temperaturaRecepcion: null,
  departamento: 'Santander',
  municipioRecoleccion: '',
  direccionTomaMuestra: '',
  lugarTomaMuestra: '',
  recolectadaPor: '',
  procedimientoMuestreo: '',
  matrizMuestra: '',
  fechaHoraRecoleccion: '',
  itemCotizacion: '',
})

const form = reactive(formVacio())

// Exámenes de la solicitud (el ítem de la cotización ya no se escribe a mano).
const examenes = computed(() =>
  (resultado.value?.solicitud?.examenes || []).map((detalle) => {
    const e = detalle.examen || {}
    return {
      label: `${e.nombre || 'Examen'}${e.metodo ? ` · ${e.metodo}` : ''}`,
      unidadMedida: e.unidadMedida || '',
      requiereTemperatura: !!e.requiereTemperatura,
      icono: e.requiereTemperatura ? 'ac_unit' : 'science',
    }
  })
)

const requiereTemperatura = computed(() => examenes.value.some((e) => e.requiereTemperatura))

async function cargarListas() {
  cargando.value = true
  try {
    const data = await get('/solicitudes')
    listas.value = (data.data || []).filter((s) => s.estado === 'Pagada')
  } catch (e) {
    notificarError(e, 'No se pudieron cargar las solicitudes')
  } finally {
    cargando.value = false
  }
}

async function buscar() {
  resultado.value = null
  if (!codigo.value.trim()) return
  buscando.value = true
  try {
    const data = await get('/muestras/buscar', { params: { codigo: codigo.value.trim() } })
    resultado.value = data
    paso.value = 1
  } catch (e) {
    notificarError(e, 'No se encontró la solicitud')
  } finally {
    buscando.value = false
  }
}

async function elegir(solicitud) {
  codigo.value = solicitud.codigoPresolicitud
  await buscar()
}

function abrirRecibir() {
  Object.assign(form, formVacio())
  const primero = examenes.value[0]
  form.entregadoPor = nombreCompleto(resultado.value?.solicitud?.usuario)
  form.unidadMedida = primero?.unidadMedida || ''
  form.itemCotizacion = primero?.label || ''
  // La recepción es presencial: por defecto la entrega es "ahora".
  form.fechaHoraEntrega = fechaHoraLocal()
  dialogo.value = true
  paso.value = 2
}

async function recibir() {
  // Fecha de entrega obligatoria (el backend la exige en ISO 8601).
  const entrega = aISO(form.fechaHoraEntrega)
  if (!entrega) {
    notificarError('Revisa la fecha y hora de entrega (AAAA-MM-DD HH:MM)')
    return
  }

  guardando.value = true
  try {
    const payload = { solicitud: resultado.value.solicitud._id, ...form }
    payload.fechaHoraEntrega = entrega

    // La recolección es opcional: vacía no se envía (el validador no acepta "").
    const recoleccion = aISO(form.fechaHoraRecoleccion)
    if (recoleccion) payload.fechaHoraRecoleccion = recoleccion
    else delete payload.fechaHoraRecoleccion

    const data = await post('/muestras', payload)
    creada.value = data.data
    notificarOk('Muestra recibida y registrada en la cola del día')
    dialogo.value = false
    exito.value = true
    resultado.value = null
    codigo.value = ''
    paso.value = 3
    cargarListas()
  } catch (e) {
    notificarError(e, 'No se pudo recibir la muestra')
  } finally {
    guardando.value = false
  }
}

function cerrarExito() {
  exito.value = false
  creada.value = null
  paso.value = 0
}

async function imprimirRotulo() {
  if (!creada.value?._id) return
  imprimiendo.value = true
  try {
    const blob = await get(`/muestras/${creada.value._id}/rotulo`, {
      params: { ancho: 58 },
      responseType: 'blob',
    })
    const url = URL.createObjectURL(new Blob([blob], { type: 'text/html' }))
    window.open(url, '_blank')
  } catch (e) {
    notificarError(e, 'No se pudo generar el rótulo')
  } finally {
    imprimiendo.value = false
  }
}

async function imprimirActa() {
  if (!creada.value?._id) return
  imprimiendo.value = true
  try {
    const blob = await get(`/muestras/${creada.value._id}/acta-recepcion`, { responseType: 'blob' })
    const url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }))
    window.open(url, '_blank')
  } catch (e) {
    notificarError(e, 'No se pudo generar el acta de recepción')
  } finally {
    imprimiendo.value = false
  }
}

onMounted(cargarListas)
</script>

<style scoped>
/* Fila de búsqueda: el botón y el input comparten altura y línea superior. */
.fila-buscar {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 12px;
}
.fila-buscar .campo-buscar {
  flex: 1 1 260px;
  min-width: 200px;
}
.fila-buscar .btn-buscar {
  height: 40px; /* igual que un q-input dense outlined */
}
@media (max-width: 599px) {
  .fila-buscar .btn-buscar {
    width: 100%;
  }
}

.pasos {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.paso-chip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px 6px 6px;
  border-radius: 999px;
  border: 1px solid #d7e3d2;
  color: #5f6b5a;
  font-size: 0.85rem;
  background: #fff;
}
.paso-chip .n {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #eaf5e4;
  color: #2d8700;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 0.75rem;
}
.paso-chip.activo {
  border-color: #39a900;
  color: #00324d;
  font-weight: 600;
  box-shadow: 0 2px 8px rgba(57, 169, 0, 0.15);
}
.paso-chip.activo .n {
  background: #39a900;
  color: #fff;
}
.paso-chip.hecho .n {
  background: #39a900;
  color: #fff;
}
.aviso {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  background: #fff8e1;
  border-radius: 10px;
  padding: 10px 12px;
  color: #5d4a00;
}
.aviso-info {
  background: #e8f2fb;
  color: #0b3a5b;
}
</style>
