<script setup>
/**
 * COMPONENTE REUTILIZABLE — /components/UI/EstadoVacio.vue
 * Estado vacío sobrio: icono pequeño, una frase y una acción opcional (slot).
 */
defineProps({
  icono: { type: String, default: 'inbox' },
  texto: { type: String, required: true },
})
</script>

<template>
  <div class="ui-vacio">
    <q-icon :name="icono" size="26px" />
    <div class="q-mt-xs">{{ texto }}</div>
    <div v-if="$slots.default" class="q-mt-sm"><slot /></div>
  </div>
</template>
