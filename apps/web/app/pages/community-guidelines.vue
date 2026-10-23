<script setup lang="ts">
import { LegalDocumentType } from '~/graphql';

definePageMeta({ layout: 'default' });
</script>

<template>
  <LegalDocumentView :type="LegalDocumentType.COMMUNITY_GUIDELINES" page-key="communityGuidelines" />
</template>
