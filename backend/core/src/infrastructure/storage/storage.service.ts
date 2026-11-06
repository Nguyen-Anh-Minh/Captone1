import { CreateBucketCommand, GetObjectCommand, HeadBucketCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';

/** Private object storage for CV files (S3 / MinIO in dev). DB keeps only the key. */
@Injectable()
export class StorageService implements OnModuleInit {
  private readonly log = new Logger(StorageService.name);
  private readonly bucket = process.env.S3_BUCKET ?? 'cvs';
  private readonly s3 = StorageService.client(process.env.S3_ENDPOINT);
  /**
   * Signs download links for the browser. Inside Docker S3_ENDPOINT is the internal host (http://minio:9000),
   * which a browser cannot reach, so links are signed for S3_PUBLIC_ENDPOINT (e.g. http://localhost:9000).
   * The signature covers the host, so the link must be signed with the host the browser will call.
   */
  private readonly presigner = StorageService.client(process.env.S3_PUBLIC_ENDPOINT || process.env.S3_ENDPOINT);

  private static client(endpoint: string | undefined) {
    return new S3Client({
      endpoint,
      region: process.env.S3_REGION ?? 'us-east-1',
      forcePathStyle: true,
      credentials: { accessKeyId: process.env.S3_ACCESS_KEY ?? '', secretAccessKey: process.env.S3_SECRET_KEY ?? '' },
    });
  }

  async onModuleInit() {
    try {
      await this.s3.send(new HeadBucketCommand({ Bucket: this.bucket }));
    } catch {
      try { await this.s3.send(new CreateBucketCommand({ Bucket: this.bucket })); }
      catch (e) { this.log.warn(`Bucket ${this.bucket} not available: ${(e as Error).message}`); }
    }
  }

  async put(key: string, body: Buffer, contentType: string) {
    await this.s3.send(new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: body, ContentType: contentType }));
  }

  /** Short-lived signed URL, only returned after an ownership check. */
  signedUrl(key: string, seconds = 300) {
    return getSignedUrl(this.presigner, new GetObjectCommand({ Bucket: this.bucket, Key: key }), { expiresIn: seconds });
  }
}
