<template>
  <div>
    <!-- Encabezado con la paleta del laboratorio -->
    <div class="hero-panel q-mb-md">
      <div class="hero-burbujas" aria-hidden="true">
        <span v-for="(b, i) in BURBUJAS" :key="i" :style="estiloBurbuja(b)" />
      </div>
      <div class="row items-center justify-between hero-contenido">
        <div>
          <div class="text-h5 text-weight-bold text-white">Hola, {{ auth.nombres || 'bienvenido' }}</div>
          <div class="text-subtitle2 q-mt-xs" style="color: rgba(255, 255, 255, 0.85)">
            Rol activo: <span class="text-weight-bold">{{ auth.rol }}</span>
            <span v-if="auth.rol === 'Cliente'" class="q-ml-sm">
              · {{ auth.esSena ? 'SENA (sin cobro)' : 'Externo (con cobro)' }}
            </span>
          </div>
        </div>
        <q-btn flat color="white" icon="person" label="Mi perfil" no-caps @click="$router.push({ name: 'mi-cuenta' })" />
      </div>
    </div>

    <!-- Guía: qué hacer ahora, en el orden real del flujo -->
    <div class="row items-center justify-between q-mb-sm">
      <div class="text-subtitle1 text-weight-bold text-navy">¿Qué hago ahora?</div>
      <q-btn flat dense icon="refresh" label="Actualizar" no-caps color="primary" :loading="cargando" @click="cargar" />
    </div>

    <q-banner v-if="!ocultarAyuda" dense class="ayuda q-mb-md">
      <template #avatar><q-icon name="lightbulb" color="primary" /></template>
      Sigue los pasos de arriba a abajo: cada uno te dice qué falta y te lleva a la pantalla.
      <template #action>
        <q-btn flat dense label="Entendido" no-caps @click="entendido" />
      </template>
    </q-banner>

    <div class="q-gutter-sm q-mb-lg">
      <q-card
        v-for="(paso, i) in pasos"
        :key="paso.name"
        flat
        bordered
        class="card-suave paso"
        :class="[`paso-${paso.estado}`, { 'paso-clic': paso.estado !== 'pendiente' }]"
        @click="irPaso(paso)"
      >
        <q-card-section class="row items-center no-wrap q-py-sm">
          <div class="numero" :class="{ 'numero-ok': paso.estado === 'hecho', 'numero-pendiente': paso.estado === 'pendiente' }">
            <q-icon v-if="paso.estado === 'hecho'" name="check" size="18px" />
            <span v-else>{{ i + 1 }}</span>
          </div>
          <div class="col q-ml-sm">
            <div class="text-weight-medium">{{ paso.label }}</div>
            <div class="text-caption text-grey-7">{{ textoPaso(paso) }}</div>
          </div>
          <q-badge v-if="paso.estado === 'ahora' && paso.total > 0" color="primary" text-color="white" class="q-mr-sm">
            {{ paso.total }}
          </q-badge>
          <q-icon v-if="paso.estado !== 'pendiente'" name="chevron_right" color="grey-5" />
          <q-icon v-else name="lock" size="16px" color="grey-5">
            <q-tooltip>Se activa al completar la etapa anterior</q-tooltip>
          </q-icon>
        </q-card-section>
      </q-card>
    </div>

    <div class="text-subtitle1 text-weight-bold text-navy q-mb-sm">Accesos rápidos</div>
    <div class="row q-col-gutter-md">
      <div v-for="a in acciones" :key="a.name" class="col-12 col-sm-6 col-md-3">
        <q-card class="card-suave cursor-pointer full-height tarjeta-accion" flat bordered @click="$router.push({ name: a.name })">
          <q-card-section class="text-center">
            <div class="icono-accion">
              <q-icon :name="a.icon" color="primary" size="2.2em" />
            </div>
            <div class="text-subtitle1 text-weight-bold q-mt-sm text-navy">{{ a.label }}</div>
            <div class="text-caption text-grey-7 q-mt-xs">{{ a.desc }}</div>
          </q-card-section>
        </q-card>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { get } from '@/services/api.service'
import { useAuthStore } from '@/store/auth'
import { useNotificar } from '@/composables/useNotificar'
import { BURBUJAS, estiloBurbuja } from '@/utils/burbujas'

const router = useRouter()
const auth = useAuthStore()
const { notificarError } = useNotificar()

const cargando = ref(false)
const ocultarAyuda = ref(localStorage.getItem('panel-ayuda-oculta') === '1')
const conteos = ref({})

const ACCIONES = {
  Cliente: [
    { name: 'solicitudes', label: 'Solicitudes', icon: 'description', desc: 'Crea y consulta tus pre-solicitudes' },
    { name: 'cotizaciones', label: 'Cotizaciones', icon: 'request_quote', desc: 'Acepta y firma tus cotizaciones' },
    { name: 'pagos', label: 'Mis pagos', icon: 'payments', desc: 'Reporta comprobantes y revisa el estado' },
    { name: 'muestras', label: 'Mis muestras', icon: 'biotech', desc: 'Sigue el avance de tus análisis' },
    { name: 'informes', label: 'Mis informes', icon: 'description', desc: 'Encuesta y descarga de resultados' },
  ],
  Administrador: [
    { name: 'cotizaciones-admin', label: 'Cotizaciones', icon: 'request_quote', desc: 'Cotiza las solicitudes nuevas' },
    { name: 'dashboard', label: 'Dashboard', icon: 'dashboard', desc: 'Panorama y pagos por verificar' },
    { name: 'recepcion', label: 'Recepción', icon: 'inbox', desc: 'Busca y recibe muestras' },
    { name: 'muestras-admin', label: 'Muestras (gestión)', icon: 'assessment', desc: 'Cambia etapas y rechaza' },
    { name: 'informes-admin', label: 'Informes', icon: 'description', desc: 'Sube y aprueba resultados' },
    { name: 'encuesta-preguntas', label: 'Preguntas de encuesta', icon: 'fact_check', desc: 'Define la encuesta de satisfacción' },
  ],
}

const acciones = computed(() => ACCIONES[auth.rol] || [])

const lista = (res) => (res.status === 'fulfilled' ? res.value?.data || [] : [])

// Estado de cada paso: con pendientes -> "ahora"; sin pendientes pero ya
// alcanzado -> "hecho"; nunca alcanzado -> "pendiente" (sin navegación).
const estadoPaso = (total, alcanzada) => (total > 0 ? 'ahora' : alcanzada ? 'hecho' : 'pendiente')

function textoPaso(paso) {
  if (paso.estado === 'pendiente') return 'Se activa al completar la etapa anterior'
  if (paso.estado === 'ahora') return paso.hint
  return paso.vacio || 'Completado'
}

const pasos = computed(() => {
  const c = conteos.value
  if (auth.rol === 'Administrador') {
    const admin = (total) => ({ total, estado: total > 0 ? 'ahora' : 'hecho', vacio: 'Sin pendientes' })
    return [
      { name: 'cotizaciones-admin', label: 'Cotiza las solicitudes nuevas', hint: 'solicitudes en pre-solicitud', ...admin(c.cotizar || 0) },
      { name: 'dashboard', label: 'Verifica los pagos reportados', hint: 'pagos pendientes de verificación', ...admin(c.pagos || 0) },
      { name: 'recepcion', label: 'Recibe las muestras pagadas', hint: 'muestras activas en el laboratorio', ...admin(c.muestras || 0) },
      { name: 'informes-admin', label: 'Sube y aprueba los informes', hint: 'informes en revisión', ...admin(c.informes || 0) },
    ]
  }

  const paso = (name, label, hint, total, alcanzada) => ({ name, label, hint, total, estado: estadoPaso(total, alcanzada) })
  return [
    paso('solicitudes', 'Crea tu pre-solicitud', 'solicitudes en borrador', c.presolicitud || 0, !!c.tieneSolicitud),
    paso('cotizaciones', 'Acepta y firma tu cotización', 'cotizaciones por aceptar', c.cotizadas || 0, !!c.tieneCotizacion),
    paso('pagos', 'Reporta el pago', 'solicitudes pendientes de pago', c.porPagar || 0, !!c.tienePago),
    paso('muestras', 'Sigue tus muestras', 'muestras en proceso', c.muestras || 0, !!c.tieneMuestra),
    paso('informes', 'Encuesta y descarga tu informe', 'informes listos para ti', c.informes || 0, !!c.tieneInforme),
  ]
})

function irPaso(paso) {
  if (paso.estado === 'pendiente') return
  router.push({ name: paso.name })
}

async function cargar() {
  cargando.value = true
  try {
    if (auth.rol === 'Administrador') {
      const [sol, pagos, mues, inf] = await Promise.allSettled([
        get('/solicitudes'),
        get('/pagos/pendientes'),
        get('/muestras'),
        get('/informes'),
      ])
      conteos.value = {
        cotizar: lista(sol).filter((s) => s.estado === 'Pre-solicitud').length,
        pagos: pagos.status === 'fulfilled' ? pagos.value?.total ?? lista(pagos).length : 0,
        muestras: lista(mues).filter(
          (m) => !['Finalizada', 'Cancelada'].includes(m.etapaActual) && m.estado !== 'Rechazada'
        ).length,
        informes: lista(inf).filter((i) => i.estado === 'En revisión').length,
      }
    } else {
      const [sol, mues, inf, enc] = await Promise.allSettled([
        get('/solicitudes'),
        get('/muestras'),
        get('/informes'),
        get('/encuestas'),
      ])
      const solicitudes = lista(sol)
      const muestras = lista(mues)
      const aprobados = lista(inf).filter((i) => i.estado === 'Aprobado')
      const encuestadas = new Set(
        lista(enc).map((e) => String(e.solicitud?._id || e.solicitud))
      )
      conteos.value = {
        presolicitud: solicitudes.filter((s) => s.estado === 'Pre-solicitud').length,
        cotizadas: solicitudes.filter((s) => s.estado === 'Cotizada').length,
        porPagar: solicitudes.filter((s) => s.estado === 'Pendiente de pago').length,
        muestras: muestras.filter(
          (m) => !['Finalizada', 'Cancelada'].includes(m.etapaActual) && m.estado !== 'Rechazada'
        ).length,
        informes: aprobados.length,
        tieneSolicitud: solicitudes.length > 0,
        tieneCotizacion: solicitudes.some((s) => s.estado !== 'Pre-solicitud'),
        tienePago: solicitudes.some((s) => ['Pagada', 'En proceso', 'Finalizada'].includes(s.estado)),
        tieneMuestra: muestras.length > 0,
        tieneInforme: aprobados.length > 0 || encuestadas.size > 0,
      }
    }
  } catch (e) {
    notificarError(e, 'No se pudo cargar la guía')
  } finally {
    cargando.value = false
  }
}

function entendido() {
  ocultarAyuda.value = true
  localStorage.setItem('panel-ayuda-oculta', '1')
}

onMounted(cargar)
</script>

<style scoped>
.hero-panel {
  position: relative;
  overflow: hidden;
  background: linear-gradient(135deg, #39a900 0%, #2d8700 45%, #00324d 100%);
  border-radius: 16px;
  padding: 24px;
  box-shadow: 0 6px 20px rgba(0, 50, 77, 0.25);
}
.icono-accion {
  width: 56px;
  height: 56px;
  margin: 0 auto;
  border-radius: 14px;
  background: #eaf5e4;
  display: flex;
  align-items: center;
  justify-content: center;
}
.tarjeta-accion {
  border-radius: 14px;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}
.tarjeta-accion:hover {
  transform: translateY(-3px);
  box-shadow: 0 8px 18px rgba(57, 169, 0, 0.18);
}
.ayuda {
  border-radius: 12px;
  background: #eef7ea;
  color: #00324d;
}
.paso {
  border-radius: 12px;
  transition: transform 0.15s ease, opacity 0.15s ease;
}
.paso-clic { cursor: pointer; }
.paso-clic:hover {
  transform: translateX(3px);
}
.paso-ahora { border-left: 3px solid #39a900; }
.paso-pendiente { opacity: 0.55; }
.numero-pendiente {
  background: #e3e9ef;
  color: #64748b;
}
.numero {
  width: 30px;
  height: 30px;
  flex: 0 0 30px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #00324d;
  color: #fff;
  font-weight: 700;
}
.numero-ok {
  background: #39a900;
}

/* Burbujas tipo gaseosa del encabezado */
.hero-contenido { position: relative; z-index: 1; }
.hero-burbujas {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
  border-radius: inherit;
}
.hero-burbujas span {
  position: absolute;
  bottom: -14px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.28);
  background: radial-gradient(circle at 32% 32%, rgba(255, 255, 255, 0.75), rgba(255, 255, 255, 0.06) 72%);
  opacity: 0;
  animation: burbuja var(--dur, 9s) linear infinite;
  animation-delay: var(--delay, 0s);
  will-change: transform, opacity;
}
@keyframes burbuja {
  0% { transform: translate3d(0, 0, 0) scale(0.6); opacity: 0; }
  12% { opacity: var(--op, 0.5); }
  50% { transform: translate3d(var(--drift, 10px), -92px, 0) scale(1); }
  100% { transform: translate3d(calc(var(--drift, 10px) * -1), -185px, 0) scale(1.05); opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .hero-burbujas { display: none; }
}
</style>
