<script setup lang="ts">
import { LegalDocumentType } from '~/graphql';
import LegalDocumentView from '~/features/legal/components/document-view.vue';
</script>

<template>
  <LegalDocumentView :type="LegalDocumentType.COMMUNITY_GUIDELINES" page-key="communityGuidelines" />
</template>
