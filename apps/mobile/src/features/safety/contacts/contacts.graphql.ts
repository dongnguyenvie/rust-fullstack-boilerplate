import { graphql } from '@/graphql';

/** SAF-49: the pepper the device hashes contacts with. */
export const ContactBlockConfigQuery = graphql(`
  query ContactBlockConfig {
    contactBlockConfig {
      pepper
      pepperVersion
      maxHashes
    }
  }
`);

/** SAF-55 */
export const ContactBlocksQuery = graphql(`
  query ContactBlocks {
    contactBlocks {
      count
      syncedAt
      pepperVersion
    }
  }
`);

/** SAF-48..51: replaces the whole set. Hashes only. */
export const SyncContactBlocksMutation = graphql(`
  mutation SyncContactBlocks($input: SyncContactBlocksInput!) {
    syncContactBlocks(input: $input) {
      count
      syncedAt
      pepperVersion
    }
  }
`);

/** SAF-52 */
export const RemoveAllContactBlocksMutation = graphql(`
  mutation RemoveAllContactBlocks {
    removeAllContactBlocks
  }
`);
