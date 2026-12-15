<script setup lang="ts">
const props = defineProps<{
  code: string;
  name: string;
}>();

function download() {
  const blob = new Blob([props.code], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = `${props.name}.vue`;
  link.click();

  URL.revokeObjectURL(url);
}
</script>

<template>
  <button type="button" @click="download">Download {{ name }}.vue</button>
</template>
