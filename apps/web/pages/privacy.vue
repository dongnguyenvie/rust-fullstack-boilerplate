<script setup lang="ts">
import { LegalDocumentType } from '~/graphql/graphql';

definePageMeta({ layout: 'default' });
</script>

<template>
  <LegalDocumentView :type="LegalDocumentType.PRIVACY" page-key="privacy" />
</template>
