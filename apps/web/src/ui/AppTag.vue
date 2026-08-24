<script setup lang="ts">
import { ElTag } from 'element-plus'

withDefaults(defineProps<{ type?: 'danger' | 'info' | 'primary' | 'success' | 'warning' }>(), { type: 'primary' })
</script>

<template><ElTag :type="type"><slot /></ElTag></template>
