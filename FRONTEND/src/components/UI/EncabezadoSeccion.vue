<script setup>
/**
 * COMPONENTE REUTILIZABLE — /components/UI/EncabezadoSeccion.vue
 * Micro-etiqueta de sección con una acción opcional a la derecha.
 */
defineProps({
  titulo: { type: String, required: true },
})
</script>

<template>
  <div class="row items-center justify-between q-mb-sm">
    <div class="ui-micro">{{ titulo }}</div>
    <div><slot /></div>
  </div>
</template>
