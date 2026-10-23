<script setup lang="ts">
import { LegalDocumentType } from '~/graphql';
</script>

<template>
  <LegalDocumentView :type="LegalDocumentType.PRIVACY" page-key="privacy" />
</template>
