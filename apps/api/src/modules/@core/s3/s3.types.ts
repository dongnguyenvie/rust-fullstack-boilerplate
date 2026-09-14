/** Ported from CFS: direct browser PUT, followed by server confirmation. */
export interface PresignedUrlParams {
  key?: string;
  folder?: string;
  filename?: string;
  contentType?: string;
  contentLength?: number;
  expiresIn?: number;
  isPublic?: boolean;
  bucket?: string;
}
export interface PresignedUrlResult {
  url: string;
  method: 'PUT' | 'GET';
  key: string;
  bucket: string;
  expiresIn: number;
  expiresAt: Date;
  isPublic?: boolean;
}
export interface ObjectMetadata {
  key: string;
  bucket: string;
  contentType?: string;
  contentLength?: number;
  etag?: string;
}
