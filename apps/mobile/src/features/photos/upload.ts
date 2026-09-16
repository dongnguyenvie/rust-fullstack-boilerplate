/** Bytes of a local file, for the presigned PUT and the declared `sizeBytes`. */
export async function readFile(uri: string): Promise<Blob> {
  const res = await fetch(uri);
  return res.blob();
}

/**
 * PUTs `body` to a presigned URL with the given `Content-Type` (PRO-28). XMLHttpRequest
 * rather than fetch because only it reports upload progress (0–1).
 */
export function putWithProgress(url: string, body: Blob, contentType: string, onProgress: (fraction: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) onProgress(event.loaded / event.total);
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload failed with HTTP ${xhr.status}`)));
    xhr.onerror = () => reject(new Error('Upload failed'));
    xhr.ontimeout = () => reject(new Error('Upload timed out'));
    xhr.send(body);
  });
}
