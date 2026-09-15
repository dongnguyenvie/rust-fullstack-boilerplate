<script setup lang="ts">
import { LegalDocumentType } from '~/graphql/graphql';

definePageMeta({ layout: 'default' });
</script>

<template>
  <LegalDocumentView :type="LegalDocumentType.TERMS" page-key="terms" />
</template>
