import type { SoftBadge } from '~/components/ui/badge';
import {
  AdminCampaignsDocument,
  CampaignSegment,
  CampaignStatus,
  type AdminCampaignFieldsFragment,
  type AdminCreateCampaignInput,
} from '~/graphql';
import { adminRequest } from '~/modules/admin/admin-client';
import type { ApiFailure } from '~/modules/graphql/graphql-errors';

export type AdminCampaignRow = AdminCampaignFieldsFragment;

export const CAMPAIGN_SEGMENTS = Object.values(CampaignSegment);

/** MKT-11: only a draft is edited; a scheduled one can still be cancelled. */
export const isEditable = (campaign: Pick<AdminCampaignRow, 'status'> | null) => !campaign || campaign.status === CampaignStatus.DRAFT;

export const STATUS_VARIANT: Record<CampaignStatus, SoftBadge> = {
  [CampaignStatus.DRAFT]: { variant: 'soft', tone: 'muted' },
  [CampaignStatus.SCHEDULED]: { variant: 'soft', tone: 'warning' },
  [CampaignStatus.SENDING]: { variant: 'soft', tone: 'plum' },
  [CampaignStatus.SENT]: { variant: 'soft', tone: 'success' },
  [CampaignStatus.CANCELLED]: { variant: 'soft', tone: 'danger' },
};

/** The editor form; empty optional fields go to the API as null. */
export interface CampaignForm {
  name: string;
  segment: CampaignSegment;
  subjectEn: string;
  subjectVi: string;
  previewEn: string;
  previewVi: string;
  bodyEn: string;
  bodyVi: string;
  ctaLabelEn: string;
  ctaLabelVi: string;
  ctaUrl: string;
}

export function emptyCampaignForm(): CampaignForm {
  return {
    name: '',
    segment: CampaignSegment.ALL_OPTED_IN,
    subjectEn: '',
    subjectVi: '',
    previewEn: '',
    previewVi: '',
    bodyEn: '',
    bodyVi: '',
    ctaLabelEn: '',
    ctaLabelVi: '',
    ctaUrl: '',
  };
}

export function campaignToForm(campaign: AdminCampaignRow): CampaignForm {
  return {
    name: campaign.name,
    segment: campaign.segment,
    subjectEn: campaign.subjectEn,
    subjectVi: campaign.subjectVi,
    previewEn: campaign.previewEn,
    previewVi: campaign.previewVi,
    bodyEn: campaign.bodyEn,
    bodyVi: campaign.bodyVi,
    ctaLabelEn: campaign.ctaLabelEn ?? '',
    ctaLabelVi: campaign.ctaLabelVi ?? '',
    ctaUrl: campaign.ctaUrl ?? '',
  };
}

export function formToInput(form: CampaignForm): AdminCreateCampaignInput {
  const optional = (value: string) => value.trim() || null;
  return {
    name: form.name.trim(),
    segment: form.segment,
    subjectEn: form.subjectEn.trim(),
    subjectVi: form.subjectVi.trim(),
    previewEn: optional(form.previewEn),
    previewVi: optional(form.previewVi),
    bodyEn: form.bodyEn.trim(),
    bodyVi: form.bodyVi.trim(),
    ctaLabelEn: optional(form.ctaLabelEn),
    ctaLabelVi: optional(form.ctaLabelVi),
    ctaUrl: optional(form.ctaUrl),
  };
}

const endCursorOf = (pageInfo?: { hasNextPage: boolean; endCursor?: string | null }) => (pageInfo?.hasNextPage ? (pageInfo.endCursor ?? null) : null);

/** ADM-34: campaigns newest first, 25 at a time with "Load more". */
export function useAdminCampaigns() {
  const rows = ref<AdminCampaignRow[]>([]);
  const nextCursor = ref<string | null>(null);
  const loading = ref(false);
  const loadingMore = ref(false);
  const failure = ref<ApiFailure | null>(null);

  async function reload() {
    loading.value = true;
    const result = await adminRequest(AdminCampaignsDocument, { input: { first: 25 } });
    loading.value = false;
    failure.value = result.failure;
    rows.value = result.data?.adminCampaigns.data ?? [];
    nextCursor.value = endCursorOf(result.data?.adminCampaigns.pageInfo);
  }

  async function loadMore() {
    if (!nextCursor.value) return;
    loadingMore.value = true;
    const result = await adminRequest(AdminCampaignsDocument, { input: { first: 25, after: nextCursor.value } });
    loadingMore.value = false;
    if (result.failure) {
      failure.value = result.failure;
      return;
    }
    rows.value = [...rows.value, ...result.data.adminCampaigns.data];
    nextCursor.value = endCursorOf(result.data.adminCampaigns.pageInfo);
  }

  return { rows, nextCursor, loading, loadingMore, failure, reload, loadMore };
}
