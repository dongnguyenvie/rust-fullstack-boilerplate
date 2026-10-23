import { useMutation, useQuery } from 'villus';
import {
  DownloadDataExportDocument,
  MyDataExportDocument,
  RequestDataExportDocument,
  type MyDataExportQuery,
} from '~/graphql';
import { operationFailure, type ApiFailure } from '~/core/graphql/graphql-errors';
import { ref } from 'vue';

/**
 * Settings → Download my data (ACC-140..145): the latest export with its status, a request (one per
 * 24 hours) and the download of a ready file.
 */
export function useDataExport() {
  const latest = ref<MyDataExportQuery['myDataExport']['dataExport']>(null);
  const loaded = ref(false);
  const loadFailure = ref<ApiFailure | null>(null);
  const failure = ref<ApiFailure | null>(null);

  const query = useQuery({ query: MyDataExportDocument, fetchOnMount: false });
  const request = useMutation(RequestDataExportDocument);
  const download = useMutation(DownloadDataExportDocument);

  async function refresh(): Promise<ApiFailure | null> {
    loadFailure.value = null;
    const { data, error } = await query.execute();
    if (error || !data) {
      loadFailure.value = operationFailure(error);
      return loadFailure.value;
    }
    latest.value = data.myDataExport.dataExport;
    loaded.value = true;
    return null;
  }

  async function requestExport(): Promise<ApiFailure | null> {
    failure.value = null;
    const { data, error } = await request.execute();
    if (error || !data) {
      failure.value = operationFailure(error);
      return failure.value;
    }
    latest.value = data.requestDataExport.dataExport;
    return null;
  }

  /** ACC-143: fetches a 5-minute storage URL and navigates to it. */
  async function downloadFile(): Promise<ApiFailure | null> {
    if (!latest.value) return null;
    failure.value = null;
    const { data, error } = await download.execute({ input: { id: latest.value.id } });
    if (error || !data) {
      failure.value = operationFailure(error);
      // Expired meanwhile: show the new state.
      await refresh();
      return failure.value;
    }
    window.location.assign(data.downloadDataExport.url);
    return null;
  }

  return {
    latest,
    loaded,
    loadFailure,
    failure,
    requesting: request.isFetching,
    downloading: download.isFetching,
    refresh,
    requestExport,
    downloadFile,
  };
}
