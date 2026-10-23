<script setup lang="ts">
import { LegalDocumentType } from '~/graphql';
import { LegalDocumentView } from '~/features/legal';
</script>

<template>
  <LegalDocumentView :type="LegalDocumentType.TERMS" page-key="terms" />
</template>
