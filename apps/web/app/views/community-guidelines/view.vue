<script setup lang="ts">
import { LegalDocumentType } from '~/graphql';
</script>

<template>
  <LegalDocumentView :type="LegalDocumentType.COMMUNITY_GUIDELINES" page-key="communityGuidelines" />
</template>
