<script setup lang="ts">
import { LegalDocumentType } from '~/graphql';
import { LegalDocumentView } from '~/features/legal';
</script>

<template>
  <LegalDocumentView :type="LegalDocumentType.PRIVACY" page-key="privacy" />
</template>
