<template>
  <div class="auth-fondo">
    <aside ref="panelMarca" class="auth-marca">
      <span v-for="n in 6" :key="`orb-${n}`" ref="orbes" class="auth-orb" :class="`orb-${n}`" aria-hidden="true" />
      <span v-for="n in 3" :key="`aro-${n}`" ref="aros" class="auth-aro" :class="`aro-${n}`" aria-hidden="true" />
      <span v-for="n in 12" :key="`particula-${n}`" ref="particulas" class="auth-particula" :class="`particula-${n}`" aria-hidden="true" />

      <div class="auth-marca-cristal">
      <div class="auth-eyebrow auth-revelar">SENA · CENTRO AGROTURÍSTICO SAN GIL</div>

      <div class="auth-brand auth-revelar">
        <div class="logo-circulo flex flex-center">
          <svg viewBox="0 0 24 24" class="logo-svg" aria-hidden="true">
            <path ref="trazoLogo" d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
          </svg>
        </div>
        <div>
          <div class="brand-title">LABFICAT</div>
          <div class="brand-subtitle">Laboratorio de Caracterización Fisicoquímica de Alimentos</div>
        </div>
      </div>

      <div class="auth-beneficios auth-revelar">
        <div class="beneficio">
          <q-icon name="description" class="beneficio-icono" />
          <div>
            <strong>Informes digitales</strong>
            <span>Consulta y descarga tus resultados validados desde tu cuenta.</span>
          </div>
        </div>
        <div class="beneficio">
          <q-icon name="timeline" class="beneficio-icono" />
          <div>
            <strong>Trazabilidad completa</strong>
            <span>Cada cambio queda en un registro auditable.</span>
          </div>
        </div>
        <div class="beneficio">
          <q-icon name="priority_high" class="beneficio-icono" />
          <div>
            <strong>Prioridad SENA</strong>
            <span>Aprendices y funcionarios pasan primero la cola.</span>
          </div>
        </div>
      </div>
      </div>

    </aside>

    <main class="auth-lado-formulario">
      <q-card class="auth-card">
        <!-- En móvil la animación vive dentro de la tarjeta, detrás del formulario. -->
        <div class="auth-decoracion-form" aria-hidden="true">
          <span v-for="n in 6" :key="`f-orb-${n}`" ref="orbesForm" class="auth-orb" :class="`orb-${n}`" />
          <span v-for="n in 3" :key="`f-aro-${n}`" ref="arosForm" class="auth-aro" :class="`aro-${n}`" />
          <span v-for="n in 12" :key="`f-particula-${n}`" ref="particulasForm" class="auth-particula" :class="`particula-${n}`" />
        </div>
        <q-card-section class="auth-header">
          <q-btn
            flat
            dense
            no-caps
            icon="arrow_back"
            label="Volver al inicio"
            class="btn-volver"
            @click="router.push({ name: 'inicio' })"
          />
        </q-card-section>

        <q-tabs
          v-model="tab"
          @update:model-value="cambiarTab"
          dense
          class="auth-tabs"
          indicator-color="primary"
          active-color="primary"
          align="justify"
          no-caps
        >
          <q-tab name="ingresar" label="Ingresar" />
          <q-tab name="registrar" label="Crear cuenta" />
        </q-tabs>
        <q-separator />

        <q-tab-panels v-model="tab" animated>
        <q-tab-panel name="ingresar" class="auth-panel">
          <div class="panel-heading">
            <h1>Bienvenido</h1>
            <p>Ingresa con tu correo y contraseña para continuar.</p>
          </div>

          <q-form novalidate @submit="ingresar" class="formulario" @validation-error="validacionFallida">
            <q-input
              v-model.trim="login.correo"
              type="text"
              inputmode="email"
              autocomplete="email"
              label="Correo electrónico"
              outlined
              rounded
              lazy-rules
              :rules="[reglaCorreo]"
            >
              <template #prepend><q-icon name="mail" color="primary" /></template>
            </q-input>

            <q-input
              v-model="login.contrasena"
              :type="mostrarLogin ? 'text' : 'password'"
              autocomplete="current-password"
              label="Contraseña"
              outlined
              rounded
              lazy-rules
              :rules="[reglaRequerido('La contraseña')]"
            >
              <template #prepend><q-icon name="lock" color="primary" /></template>
              <template #append>
                <q-icon
                  :name="mostrarLogin ? 'visibility_off' : 'visibility'"
                  class="cursor-pointer"
                  :aria-label="mostrarLogin ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                  @click="mostrarLogin = !mostrarLogin"
                />
              </template>
            </q-input>

            <div class="text-right">
              <q-btn flat dense color="primary" label="¿Olvidaste tu contraseña?" to="/recuperar" no-caps />
            </div>

            <q-btn
              type="submit"
              color="primary"
              label="Iniciar sesión"
              class="full-width submit-btn"
              :loading="auth.cargando"
              no-caps
              unelevated
              rounded
            />

            <div class="auth-cambio-panel">
              ¿Aún no tienes cuenta?
              <q-btn flat dense no-caps color="primary" label="Regístrate" @click="cambiarTab('registrar')" />
            </div>
          </q-form>
        </q-tab-panel>

        <q-tab-panel name="registrar" class="auth-panel registro-panel">
          <div class="panel-heading">
            <h1>Crea tu cuenta</h1>
            <p>Completa tus datos para solicitar análisis en LABFICAT.</p>
          </div>

          <q-banner v-if="esCorreoSena" class="sena-banner" rounded dense>
            <template #avatar><q-icon name="verified" color="primary" /></template>
            Detectamos un correo institucional SENA. Después de registrarte podrás solicitar
            la verificación para obtener prioridad <b>A1</b> y cotización exonerada.
          </q-banner>

          <q-form novalidate @submit="registrar" class="formulario" @validation-error="validacionFallida">
            <div class="section-title">
              <q-icon name="person" />
              <span>Datos personales</span>
            </div>

            <div class="row q-col-gutter-sm">
              <q-input
                v-model.trim="reg.nombres"
                label="Nombres"
                outlined
                rounded
                class="col-12 col-sm-6"
                lazy-rules
                :rules="[reglaRequerido('Los nombres')]"
              />
              <q-input
                v-model.trim="reg.apellidos"
                label="Apellidos"
                outlined
                rounded
                class="col-12 col-sm-6"
                lazy-rules
                :rules="[reglaRequerido('Los apellidos')]"
              />
            </div>

            <div class="row q-col-gutter-sm">
              <q-select
                v-model="reg.tipoDocumento"
                label="Tipo de documento"
                outlined
                rounded
                class="col-12"
                :options="tiposDocumento"
                emit-value
                map-options
                :disable="esEmpresa"
              />
              <q-input
                v-model.trim="reg.numeroDocumento"
                :label="esEmpresa ? 'NIT' : 'Número de documento'"
                outlined
                rounded
                class="col-12"
                inputmode="numeric"
                lazy-rules
                :rules="[reglaDocumento]"
              />
            </div>

            <!-- RF-04: tipología opcional; si no se elige ahora, se completa en Mi cuenta. -->
            <q-select
              v-model="reg.tipologia"
              label="Clasificación / Tipología"
              outlined
              rounded
              :options="tipologias"
              option-label="nombre"
              option-value="_id"
              emit-value
              map-options
              clearable
              hint="Puedes completarla después en Mi cuenta"
              persistent-hint
            />

            <div class="section-title">
              <q-icon name="contact_phone" />
              <span>Datos de contacto</span>
            </div>

            <q-input
              v-model.trim="reg.correo"
              type="text"
              inputmode="email"
              autocomplete="email"
               label="Correo electrónico"
              outlined
              rounded
              lazy-rules
              :rules="[reglaCorreo]"
            >
              <template #prepend><q-icon name="mail" color="primary" /></template>
              <template #append>
                <q-badge :color="esCorreoSena ? 'primary' : 'grey-7'" rounded>
                  {{ esCorreoSena ? 'SENA' : 'Externo' }}
                </q-badge>
              </template>
            </q-input>

            <q-input
              v-model.trim="reg.telefono"
              type="tel"
              autocomplete="tel"
               label="Teléfono o celular"
              outlined
              rounded
              lazy-rules
              :rules="[reglaTelefono]"
            >
              <template #prepend><q-icon name="phone" color="primary" /></template>
            </q-input>

            <q-card flat bordered class="empresa-card">
              <q-card-section class="empresa-selector">
                <div class="row items-center no-wrap">
                  <q-icon name="business" size="28px" color="primary" class="q-mr-md" />
                  <div class="col">
                    <div class="empresa-titulo">¿La solicitud es para una empresa?</div>
                    <div class="empresa-ayuda">Actívalo para registrar razón social, NIT y contacto empresarial.</div>
                  </div>
                  <q-toggle v-model="esEmpresa" color="primary" />
                </div>
              </q-card-section>

              <q-slide-transition>
                <q-card-section v-if="esEmpresa" class="empresa-datos">
                  <div class="empresa-aviso">
                    <q-icon name="info" />
                    <span>Estos datos aparecerán en la cotización y en los documentos del servicio.</span>
                  </div>

                  <q-input
                    v-model.trim="reg.razonSocial"
                    label="Razón social"
                    outlined
                    rounded
                    dense
                    lazy-rules
                    :rules="[reglaEmpresa('La razón social')]"
                  />
                  <div class="row q-col-gutter-sm">
                    <q-input
                      v-model.trim="reg.personaContacto"
                      label="Persona de contacto"
                      outlined
                      rounded
                      dense
                      class="col-12 col-sm-6"
                      lazy-rules
                      :rules="[reglaEmpresa('La persona de contacto')]"
                    />
                    <q-input
                      v-model.trim="reg.cargo"
                      label="Cargo"
                      outlined
                      rounded
                      dense
                      class="col-12 col-sm-6"
                    />
                  </div>
                  <q-input v-model.trim="reg.direccion" label="Dirección de la empresa" outlined rounded dense />
                  <div class="row q-col-gutter-sm">
                    <q-input v-model.trim="reg.ciudad" label="Ciudad" outlined rounded dense class="col-12 col-sm-6" />
                    <q-input v-model.trim="reg.departamento" label="Departamento" outlined rounded dense class="col-12 col-sm-6" />
                  </div>
                </q-card-section>
              </q-slide-transition>
            </q-card>

            <div class="section-title">
              <q-icon name="lock" />
              <span>Seguridad</span>
            </div>

            <q-input
              v-model="reg.contrasena"
              :type="mostrarRegistro ? 'text' : 'password'"
              autocomplete="new-password"
               label="Contraseña"
              hint="Mínimo 6 caracteres"
              outlined
              rounded
              lazy-rules
              :rules="[reglaContrasena]"
            >
              <template #prepend><q-icon name="lock" color="primary" /></template>
              <template #append>
                <q-icon
                  :name="mostrarRegistro ? 'visibility_off' : 'visibility'"
                  class="cursor-pointer"
                  :aria-label="mostrarRegistro ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                  @click="mostrarRegistro = !mostrarRegistro"
                />
              </template>
            </q-input>

            <q-input
              v-model="reg.confirmarContrasena"
              :type="mostrarRegistro ? 'text' : 'password'"
              autocomplete="new-password"
               label="Confirmar contraseña"
              outlined
              rounded
              lazy-rules
              :rules="[reglaConfirmacion]"
            >
              <template #prepend><q-icon name="lock_reset" color="primary" /></template>
            </q-input>

            <p class="nota-privacidad">
              <q-icon name="verified_user" />
              Tu cuenta se crea como Cliente. El rol y los beneficios SENA se validan en el servidor.
            </p>

            <q-btn
              type="submit"
              color="primary"
              label="Crear mi cuenta"
              class="full-width submit-btn"
              :loading="auth.cargando"
              no-caps
              unelevated
              rounded
            />

            <div class="auth-cambio-panel">
              ¿Ya tienes cuenta?
              <q-btn flat dense no-caps color="primary" label="Ingresa" @click="cambiarTab('ingresar')" />
            </div>
          </q-form>
        </q-tab-panel>
      </q-tab-panels>
      </q-card>
    </main>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { animate, stagger } from 'animejs'
import { createDrawable } from 'animejs/svg'
import { useAuthStore } from '@/store/auth'
import { useNotificar } from '@/composables/useNotificar'
import * as perfilApi from '@/services/perfil.service'

const { notificarError, validacionFallida } = useNotificar()
const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const tab = ref(route.name === 'registro' ? 'registrar' : 'ingresar')

function cambiarTab(nuevo) {
  tab.value = nuevo
  router.replace({ name: nuevo === 'registrar' ? 'registro' : 'login', query: route.query })
}

// Animación del panel de marca (anime.js v4).
const panelMarca = ref(null)
const orbes = ref([])
const aros = ref([])
const particulas = ref([])
const trazoLogo = ref(null)
const orbesForm = ref([])
const arosForm = ref([])
const particulasForm = ref([])
const animaciones = []

// Mueve orbes, aros y partículas; se usa con el juego del aside (escritorio)
// y con el que va dentro de la tarjeta (móvil).
function animarCapas(orbesEl, arosEl, particulasEl) {
  if (orbesEl.length) {
    animaciones.push(animate(orbesEl, {
      x: [-26, 24, 30, -18, -26],
      y: [16, -24, 10, 26, 16],
      scale: [0.9, 1.1, 1.02, 0.95, 0.9],
      opacity: [0.4, 0.7, 0.5, 0.65, 0.4],
      duration: 6800,
      delay: stagger(480),
      loop: true,
      ease: 'inOutSine',
    }))
  }

  if (arosEl.length) {
    animaciones.push(animate(arosEl, {
      scale: [0.45, 1, 0.45],
      opacity: [0, 0.3, 0],
      duration: 3400,
      delay: stagger(1050),
      loop: true,
      ease: 'outQuad',
    }))
  }

  if (particulasEl.length) {
    animaciones.push(animate(particulasEl, {
      y: [0, -120, 0],
      opacity: [0, 0.45, 0],
      duration: 4600,
      delay: stagger(260),
      loop: true,
      ease: 'linear',
    }))
  }
}

onMounted(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  const bloques = panelMarca.value?.querySelectorAll('.auth-revelar') ?? []
  if (bloques.length) {
    animaciones.push(animate(bloques, {
      opacity: [0, 1],
      y: [18, 0],
      duration: 750,
      delay: stagger(130),
      ease: 'outQuad',
    }))
  }

  if (trazoLogo.value) {
    animaciones.push(animate(createDrawable(trazoLogo.value), {
      draw: ['0 0', '0 1'],
      duration: 1300,
      delay: 250,
      ease: 'inOutQuad',
    }))
  }

  // Solo se anima el juego visible: el del aside en escritorio, el de la
  // tarjeta en móvil (el otro está oculto por CSS).
  if (window.matchMedia('(max-width: 767px)').matches) {
    animarCapas(orbesForm.value, arosForm.value, particulasForm.value)
  } else {
    animarCapas(orbes.value, aros.value, particulas.value)
  }
})

onUnmounted(() => animaciones.forEach((animacion) => animacion.pause()))

// Tipologías de cliente (RF-04): el listado es público (token opcional en el
// backend) para que el registro pueda ofrecerlas. Si no carga, no se bloquea
// el registro: la tipología se completa después desde Mi cuenta.
const tipologias = ref([])

onMounted(async () => {
  try {
    const respuesta = await perfilApi.cargarTipologias()
    tipologias.value = respuesta?.data || []
  } catch {
    tipologias.value = []
  }
})

const mostrarLogin = ref(false)
const mostrarRegistro = ref(false)
const esEmpresa = ref(false)
const tiposDocumento = [
  { label: 'Cédula de ciudadanía', value: 'CC' },
  { label: 'Tarjeta de identidad', value: 'TI' },
  { label: 'Cédula de extranjería', value: 'CE' },
  { label: 'NIT', value: 'NIT' },
]

const login = reactive({ correo: '', contrasena: '' })
const reg = reactive({
  nombres: '',
  apellidos: '',
  tipoDocumento: 'CC',
  numeroDocumento: '',
  tipologia: '',
  correo: '',
  telefono: '',
  razonSocial: '',
  direccion: '',
  ciudad: '',
  departamento: '',
  cargo: '',
  personaContacto: '',
  contrasena: '',
  confirmarContrasena: '',
})

const esCorreoSena = computed(() => reg.correo.trim().toLowerCase().endsWith('@sena.edu.co'))
const reglaRequerido = (nombre) => (valor) => Boolean(String(valor || '').trim()) || `${nombre} es obligatorio`
const reglaCorreo = (valor) => {
  if (!String(valor || '').trim()) return 'El correo es obligatorio'
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor) || 'Escribe un correo válido'
}
const reglaDocumento = (valor) => {
  if (!String(valor || '').trim()) return 'El número de documento es obligatorio'
  return /^[A-Za-z0-9-]{4,20}$/.test(valor) || 'Usa entre 4 y 20 caracteres válidos'
}
const reglaEmpresa = (nombre) => (valor) => {
  if (!esEmpresa.value) return true
  return Boolean(String(valor || '').trim()) || `${nombre} es obligatoria`
}
const reglaTelefono = (valor) => {
  if (!String(valor || '').trim()) return 'El teléfono es obligatorio'
  return /^[0-9+()\s-]{7,20}$/.test(valor) || 'Escribe un teléfono válido'
}
const reglaContrasena = (valor) => String(valor || '').length >= 6 || 'La contraseña debe tener mínimo 6 caracteres'
const reglaConfirmacion = (valor) => valor === reg.contrasena || 'Las contraseñas no coinciden'

watch(esEmpresa, (activa) => {
  if (activa) {
    reg.tipoDocumento = 'NIT'
    return
  }
  if (reg.tipoDocumento === 'NIT') reg.tipoDocumento = 'CC'
})

async function ingresar() {
  try {
    await auth.login(login.correo, login.contrasena)
    router.push(route.query.redirect || { name: 'panel' })
  } catch (error) {
    notificarError(error, 'No se pudo iniciar sesión')
  }
}

async function registrar() {
  const payload = Object.fromEntries(
    Object.entries(reg).filter(([campo, valor]) => !['razonSocial', 'direccion', 'ciudad', 'departamento', 'cargo', 'personaContacto', 'tipologia'].includes(campo) || String(valor).trim())
  )

  try {
    await auth.registrar(payload)
    router.push({ name: 'panel' })
  } catch (error) {
    notificarError(error, 'No se pudo registrar')
  }
}
</script>

<style scoped>
.auth-fondo {
  display: flex;
  align-items: flex-start;
  min-height: 100vh;
  background: #fff;
}

/* Panel de marca (referencia iniciosesion.jpg): navy + acentos verdes. */
.auth-marca {
  position: sticky;
  top: 0;
  align-self: flex-start;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  width: 45%;
  height: 100vh;
  overflow: hidden;
  padding: 0;
  color: #fff;
  background:
    radial-gradient(circle at 12% 18%, rgba(57, 169, 0, 0.28), transparent 38%),
    radial-gradient(circle at 100% 100%, rgba(57, 169, 0, 0.16), transparent 42%),
    linear-gradient(160deg, #00324d 0%, #00324d 62%, #0a4d3c 100%);
}

/* El contenido queda por encima de las capas decorativas. */
.auth-marca > *:not(.auth-orb):not(.auth-aro):not(.auth-particula):not(.auth-marca-cristal) {
  position: relative;
  z-index: 4;
  text-shadow: 0 2px 12px rgba(0, 20, 32, 0.55);
}

.auth-marca-cristal {
  position: relative;
  z-index: 4;
  width: 100%;
  max-width: 520px;
  padding: clamp(24px, 3vw, 40px);
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.12), rgba(255, 255, 255, 0.05));
  border: 1px solid rgba(255, 255, 255, 0.24);
  border-radius: 24px;
  box-shadow: 0 24px 60px rgba(0, 20, 32, 0.25);
  backdrop-filter: blur(10px) saturate(150%);
  -webkit-backdrop-filter: blur(10px) saturate(150%);
  text-shadow: 0 2px 14px rgba(0, 15, 25, 0.85), 0 1px 3px rgba(0, 15, 25, 0.7);
}

.auth-eyebrow,
.auth-brand,
.auth-beneficios {
  width: 100%;
  max-width: 520px;
}

.auth-revelar {
  opacity: 0;
  transform: translateY(18px);
}

/* Aurora animada en CSS; el resto de capas las mueve anime.js. */
.auth-marca::before {
  content: '';
  position: absolute;
  inset: -20%;
  z-index: 0;
  pointer-events: none;
  background:
    radial-gradient(circle at 30% 25%, rgba(142, 224, 0, 0.22), transparent 28%),
    radial-gradient(circle at 80% 70%, rgba(57, 169, 0, 0.24), transparent 32%),
    linear-gradient(120deg, transparent 20%, rgba(142, 224, 0, 0.16) 50%, transparent 80%);
  background-size: 140% 140%, 150% 150%, 200% 200%;
  animation: aurora 11s ease-in-out infinite;
}

@keyframes aurora {
  0%, 100% { background-position: 0% 0%, 100% 100%, 0% 50%; }
  50% { background-position: 100% 30%, 0% 60%, 100% 50%; }
}

.auth-orb {
  position: absolute;
  z-index: 3;
  border-radius: 50%;
  pointer-events: none;
  opacity: 0.6;
  background: radial-gradient(circle at 35% 35%, rgba(163, 240, 0, 0.7), rgba(57, 169, 0, 0.28) 55%, transparent 75%);
  box-shadow: 0 0 34px rgba(142, 224, 0, 0.28);
  filter: blur(2px);
}

.orb-1 { width: 260px; height: 260px; top: 6%; right: 20px; }
.orb-2 { width: 200px; height: 200px; bottom: 8%; left: 20px; }
.orb-3 { width: 140px; height: 140px; top: 48%; right: 18%; }
.orb-4 { width: 100px; height: 100px; top: 22%; left: 40%; }
.orb-5 { width: 160px; height: 160px; bottom: 22%; right: 20px; }
.orb-6 { width: 90px; height: 90px; top: 70%; left: 12%; }

.auth-aro {
  position: absolute;
  z-index: 3;
  border: 1px solid rgba(163, 240, 0, 0.4);
  box-shadow: 0 0 14px rgba(142, 224, 0, 0.18);
  border-radius: 50%;
  pointer-events: none;
}

.aro-1 { width: 300px; height: 300px; right: 30px; bottom: 40px; }
.aro-2 { width: 220px; height: 220px; right: 70px; bottom: 80px; }
.aro-3 { width: 140px; height: 140px; right: 110px; bottom: 120px; }

.auth-particula {
  position: absolute;
  z-index: 3;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  opacity: 0;
  pointer-events: none;
  background: #a3f000;
  box-shadow: 0 0 10px rgba(163, 240, 0, 0.9);
}

.particula-1 { left: 12%; bottom: 6%; }
.particula-2 { left: 24%; bottom: 24%; }
.particula-3 { left: 38%; bottom: 4%; }
.particula-4 { left: 52%; bottom: 32%; }
.particula-5 { left: 66%; bottom: 12%; }
.particula-6 { left: 78%; bottom: 28%; }
.particula-7 { left: 88%; bottom: 6%; }
.particula-8 { left: 8%; bottom: 46%; }
.particula-9 { left: 33%; bottom: 54%; }
.particula-10 { left: 58%; bottom: 48%; }
.particula-11 { left: 92%; bottom: 50%; }
.particula-12 { left: 46%; bottom: 66%; }

.auth-marca::after {
  content: '';
  position: absolute;
  right: -90px;
  bottom: -110px;
  width: 300px;
  height: 300px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 50%;
  pointer-events: none;
}

.auth-eyebrow {
  margin-bottom: 26px;
  color: #fff;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.auth-marca .auth-brand {
  margin: 0 0 38px;
  gap: 16px;
}

.auth-marca .logo-circulo {
  width: 60px;
  height: 60px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.22);
}

.auth-marca .logo-svg {
  width: 34px;
  height: 34px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.auth-marca .brand-title {
  color: #fff;
  font-size: 32px;
}

.auth-marca .brand-subtitle {
  max-width: 360px;
  margin-top: 4px;
  color: #fff;
  font-size: 14px;
}

.auth-beneficios {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.beneficio {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  max-width: 380px;
}

.beneficio-icono {
  flex: 0 0 auto;
  padding: 9px;
  color: #8ee000;
  background: rgba(57, 169, 0, 0.16);
  border: 1px solid rgba(142, 224, 0, 0.24);
  border-radius: 12px;
  font-size: 20px;
}

.beneficio strong {
  display: block;
  color: #fff;
  font-size: 16px;
  font-weight: 700;
}

.beneficio span {
  display: block;
  margin-top: 3px;
  color: #fff;
  font-size: 14px;
  line-height: 1.45;
}

@media (prefers-reduced-motion: reduce) {
  .auth-marca::before {
    animation: none;
  }

  .auth-revelar {
    opacity: 1;
    transform: none;
  }

  .auth-particula {
    opacity: 0.25;
  }
}

.auth-lado-formulario {
  display: flex;
  flex: 1;
  align-self: stretch;
  min-height: 100vh;
  align-items: center;
  justify-content: center;
  padding: 32px 24px;
}

.auth-cambio-panel {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  color: #627d98;
  font-size: 13px;
}

.auth-card {
  width: 100%;
  max-width: 620px;
  overflow: hidden;
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 24px 70px rgba(0, 35, 60, 0.28);
}

/* Juego decorativo de la tarjeta: solo se muestra en móvil (ver media query). */
.auth-decoracion-form {
  display: none;
}

.auth-header {
  padding: 8px 28px 22px;
}

.btn-volver {
  margin-left: -3px;
  color: #267d00;
  font-size: 12px;
  font-weight: 700;
}

.auth-brand {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 16px;
}

.logo-circulo {
  width: 52px;
  height: 52px;
  flex: 0 0 auto;
  color: #fff;
  background: #39a900;
  border-radius: 50%;
  box-shadow: 0 5px 15px rgba(57, 169, 0, 0.3);
}

.logo-svg {
  width: 30px;
  height: 30px;
  fill: currentColor;
}

.brand-title {
  color: #0b2238;
  font-size: 22px;
  font-weight: 800;
  letter-spacing: 0.02em;
}

.brand-subtitle {
  max-width: 430px;
  color: #627d98;
  font-size: 12px;
  line-height: 1.4;
}

.auth-tabs {
  padding: 0 28px;
}

.auth-panel {
  padding: 28px;
}

.panel-heading {
  margin-bottom: 24px;
}

.panel-heading h1 {
  margin: 0;
  color: #0b2238;
  font-size: 24px;
  line-height: 1.25;
  font-weight: 800;
  letter-spacing: normal;
}

.panel-heading p {
  margin: 6px 0 0;
  color: #627d98;
  font-size: 14px;
}

.formulario {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  color: #0b2238;
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 0.02em;
  text-transform: uppercase;
}

.section-title .q-icon {
  color: #39a900;
}

.sena-banner {
  margin-bottom: 18px;
  color: #226d00;
  background: #eef9e8;
  font-size: 13px;
  line-height: 1.45;
}

.empresa-card {
  margin: 0;
  overflow: hidden;
  color: #0b2238;
  border-color: #dce8ef;
  border-radius: 14px;
  background: #fbfdfe;
}

.empresa-selector {
  padding: 14px 16px;
}

.empresa-titulo {
  color: #0b2238;
  font-size: 14px;
  font-weight: 700;
}

.empresa-ayuda {
  margin-top: 3px;
  color: #627d98;
  font-size: 12px;
  line-height: 1.35;
}

.empresa-datos {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 0 16px 16px;
  border-top: 1px solid #e7eef2;
  background: #f7fbfd;
}

.empresa-aviso {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding-top: 14px;
  color: #49677e;
  font-size: 12px;
  line-height: 1.4;
}

.empresa-aviso .q-icon {
  flex: 0 0 auto;
  color: #39a900;
}

.nota-privacidad {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  margin: 0;
  color: #627d98;
  font-size: 12px;
  line-height: 1.45;
}

.nota-privacidad .q-icon {
  flex: 0 0 auto;
  color: #39a900;
}

.submit-btn {
  min-height: 46px;
  margin-top: 4px;
  font-weight: 700;
}

@media (max-width: 767px) {
  .auth-fondo {
    flex-direction: column;
  }

  /* `relative` mantiene el containing block de orbes/aros/aurora: con
     `static` se anclaban a la página y se dibujaban encima del formulario. */
  .auth-marca {
    position: relative;
    width: 100%;
    height: auto;
    padding: 12px;
  }

  /* Dimensionadas para un panel de 100vh: en la franja compacta solo
     se verían recortadas (la aurora CSS se conserva como decoración). */
  .auth-marca .auth-orb,
  .auth-marca .auth-aro,
  .auth-marca .auth-particula {
    display: none;
  }

  /* La animación pasa a la tarjeta: detrás de los campos y recortada por su
     propio `overflow: hidden`, para que se lea como parte del formulario. */
  .auth-decoracion-form {
    display: block;
    position: absolute;
    inset: 0;
    z-index: 0;
    overflow: hidden;
    pointer-events: none;
  }

  .auth-card > *:not(.auth-decoracion-form) {
    position: relative;
    z-index: 1;
  }

  /* Quasar pinta los paneles de blanco y taparía la animación. */
  .auth-card .q-tab-panels {
    background: transparent;
  }

  .auth-marca-cristal {
    padding: 20px 16px;
    border-radius: 18px;
  }

  .auth-marca .auth-brand {
    margin-bottom: 0;
  }

  .auth-eyebrow,
  .auth-beneficios {
    display: none;
  }

  .auth-marca .brand-title {
    font-size: 24px;
  }

  .auth-lado-formulario {
    padding: 16px 10px 24px;
  }

  .auth-card {
    margin: 0;
    border-radius: 16px;
  }

  .auth-header,
  .auth-panel {
    padding-left: 18px;
    padding-right: 18px;
  }

  .auth-tabs {
    padding: 0 18px;
  }

  .brand-subtitle {
    font-size: 11px;
  }

  .panel-heading h1 {
    font-size: 21px;
    line-height: 1.25;
  }
}
</style>
