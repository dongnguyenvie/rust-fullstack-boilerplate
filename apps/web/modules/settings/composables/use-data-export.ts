import { useMutation, useQuery } from 'villus';
import {
  DownloadDataExportDocument,
  MyDataExportDocument,
  RequestDataExportDocument,
  type MyDataExportQuery,
} from '~/graphql';
import { operationFailure } from '~/modules/graphql/graphql-errors';

/**
 * Settings → Download my data (ACC-140..145): the latest export with its status, a request (one per
 * 24 hours) and the download of a ready file.
 */
export function useDataExport() {
  const latest = ref<MyDataExportQuery['myDataExport']['dataExport']>(null);
  const loaded = ref(false);
  const loadFailed = ref(false);
  const errorCode = ref<string | null>(null);

  const query = useQuery({ query: MyDataExportDocument, fetchOnMount: false });
  const request = useMutation(RequestDataExportDocument);
  const download = useMutation(DownloadDataExportDocument);

  async function load(): Promise<void> {
    loadFailed.value = false;
    const { data, error } = await query.execute({ cachePolicy: 'network-only' });
    if (error || !data) {
      loadFailed.value = true;
      return;
    }
    latest.value = data.myDataExport.dataExport;
    loaded.value = true;
  }

  async function requestExport(): Promise<void> {
    errorCode.value = null;
    const { data, error } = await request.execute();
    if (error || !data) {
      errorCode.value = error ? operationFailure(error).code : 'UNKNOWN';
      return;
    }
    latest.value = data.requestDataExport.dataExport;
  }

  /** ACC-143: fetches a 5-minute storage URL and navigates to it. */
  async function downloadFile(): Promise<void> {
    if (!latest.value) return;
    errorCode.value = null;
    const { data, error } = await download.execute({ input: { id: latest.value.id } });
    if (error || !data) {
      errorCode.value = error ? operationFailure(error).code : 'UNKNOWN';
      // Expired meanwhile: show the new state.
      await load();
      return;
    }
    window.location.assign(data.downloadDataExport.url);
  }

  return {
    latest,
    loaded,
    loadFailed,
    errorCode,
    requesting: request.isFetching,
    downloading: download.isFetching,
    load,
    requestExport,
    downloadFile,
  };
}
