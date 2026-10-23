<script setup lang="ts">
import { LegalDocumentType } from '~/graphql';
</script>

<template>
  <LegalDocumentView :type="LegalDocumentType.TERMS" page-key="terms" />
</template>
