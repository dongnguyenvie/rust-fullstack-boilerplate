import {
  AdminCampaignAudienceDocument,
  AdminCampaignDocument,
  AdminCampaignPreviewDocument,
  AdminCancelCampaignDocument,
  AdminCreateCampaignDocument,
  AdminScheduleCampaignDocument,
  AdminTestSendCampaignDocument,
  AdminUpdateCampaignDocument,
  type AdminCampaignPreviewQuery,
  type AdminCreateCampaignInput,
  type CampaignSegment,
  type Locale,
} from '~/graphql';
import { adminRequest } from '~/features/admin/admin-client';
import type { ActionResult, ApiFailure } from '~/core/graphql/graphql-errors';
import type { AdminCampaignRow } from './use-admin-campaigns';

export type AdminCampaignPreview = AdminCampaignPreviewQuery['adminCampaignPreview'];

/**
 * One campaign's operations for the editor (ADM-34, MKT-7..13): get, save the
 * draft, audience size, preview, test send, schedule and cancel. The editor
 * page keeps the form state; each call hands back the updated row or a failure.
 */
export function useAdminCampaign() {
  async function get(id: string): Promise<ActionResult<AdminCampaignRow>> {
    const result = await adminRequest(AdminCampaignDocument, { input: { id } });
    return result.failure ? result : { data: result.data.adminCampaign.campaign, failure: null };
  }

  /** MKT-8: members the segment reaches now. */
  async function audience(segment: CampaignSegment): Promise<ActionResult<number>> {
    const result = await adminRequest(AdminCampaignAudienceDocument, { input: { segment } });
    return result.failure ? result : { data: result.data.adminCampaignAudience.count, failure: null };
  }

  /** Creates the draft without `id`, updates it with one. */
  async function save(
    id: string | null,
    input: AdminCreateCampaignInput,
  ): Promise<ActionResult<AdminCampaignRow>> {
    if (id) {
      const result = await adminRequest(AdminUpdateCampaignDocument, { input: { ...input, id } });
      return result.failure ? result : { data: result.data.adminUpdateCampaign.campaign, failure: null };
    }
    const result = await adminRequest(AdminCreateCampaignDocument, { input });
    return result.failure ? result : { data: result.data.adminCreateCampaign.campaign, failure: null };
  }

  /** MKT-7: the rendered email in one locale. */
  async function preview(id: string, locale: Locale): Promise<ActionResult<AdminCampaignPreview>> {
    const result = await adminRequest(AdminCampaignPreviewDocument, { input: { id, locale } });
    return result.failure ? result : { data: result.data.adminCampaignPreview, failure: null };
  }

  /** MKT-13: to the signed-in admin's own address. */
  async function testSend(id: string, locale: Locale): Promise<ApiFailure | null> {
    return (await adminRequest(AdminTestSendCampaignDocument, { input: { id, locale } })).failure;
  }

  /** MKT-11: `scheduledAt` now or up to 30 days ahead. */
  async function schedule(id: string, scheduledAt: string): Promise<ActionResult<AdminCampaignRow>> {
    const result = await adminRequest(AdminScheduleCampaignDocument, { input: { id, scheduledAt } });
    return result.failure ? result : { data: result.data.adminScheduleCampaign.campaign, failure: null };
  }

  /** A scheduled campaign goes back to draft. */
  async function cancel(id: string): Promise<ActionResult<AdminCampaignRow>> {
    const result = await adminRequest(AdminCancelCampaignDocument, { input: { id } });
    return result.failure ? result : { data: result.data.adminCancelCampaign.campaign, failure: null };
  }

  return { get, audience, save, preview, testSend, schedule, cancel };
}
