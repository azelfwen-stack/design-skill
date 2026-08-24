<script setup lang="ts">
import { ElAlert } from 'element-plus'

withDefaults(defineProps<{
  description?: string
  title: string
  type?: 'error' | 'info' | 'success' | 'warning'
}>(), { description: '', type: 'info' })
</script>

<template><ElAlert :description="description" :title="title" :type="type" :closable="false" show-icon /></template>
