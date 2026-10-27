import { DataExportStatus } from '@repo/core';
import { useEffect } from 'react';
import { Linking } from 'react-native';
import { useClient, useQuery } from 'urql';
import { fail, ok, readApiError, usePending, type Result } from '@/core/graphql';
import { DownloadDataExportDocument, MyDataExportDocument, RequestDataExportDocument } from '@/graphql';

/** While an export is being prepared the screen refetches this often, so it turns to Download without leaving. */
const EXPORT_POLL_MS = 3000;

/** ACC-140..145: the latest personal data export, a request (one per 24 hours) and the download of a ready file. */
export function useDataExport() {
  const client = useClient();
  const [{ data, fetching, error }, refetch] = useQuery({
    query: MyDataExportDocument,
    requestPolicy: 'cache-and-network',
  });
  const preparing = data?.myDataExport.dataExport?.status === DataExportStatus.PENDING;

  useEffect(() => {
    if (!preparing) return;
    const timer = setInterval(() => refetch({ requestPolicy: 'network-only' }), EXPORT_POLL_MS);
    return () => clearInterval(timer);
  }, [preparing, refetch]);
  const { pending, track } = usePending();

  const request = (): Promise<Result> =>
    track(async () => {
      const result = await client.mutation(RequestDataExportDocument, {}).toPromise();
      if (!result.data) return fail(readApiError(result.error));
      refetch({ requestPolicy: 'network-only' });
      return ok();
    });

  /** ACC-143: a 5-minute storage URL, opened in the browser. */
  const download = (id: string): Promise<Result> =>
    track(async () => {
      const result = await client.mutation(DownloadDataExportDocument, { input: { id } }).toPromise();
      if (!result.data) {
        refetch({ requestPolicy: 'network-only' });
        return fail(readApiError(result.error));
      }
      await Linking.openURL(result.data.downloadDataExport.url);
      return ok();
    });

  return {
    latest: data?.myDataExport.dataExport ?? null,
    loading: fetching && !data,
    error: data ? null : error ? readApiError(error) : null,
    pending,
    request,
    download,
    reload: () => refetch({ requestPolicy: 'network-only' }),
  };
}
