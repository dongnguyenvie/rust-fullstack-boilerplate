// Package s3 is the S3-compatible upload provider (AWS S3, MinIO, R2) on aws-sdk-go-v2. Blank
// credentials still build a client: the app boots and only the first storage call fails.
package s3

import (
	"bytes"
	"context"
	"errors"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	awsconfig "github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/credentials"
	awss3 "github.com/aws/aws-sdk-go-v2/service/s3"
	"github.com/aws/smithy-go"

	"api/component/uploadprovider"
)

// Options configure the client (S3_* env).
type Options struct {
	Bucket          string
	Region          string
	AccessKeyID     string
	SecretAccessKey string
	Endpoint        string
	ForcePathStyle  bool
	KeyPrefix       string
}

// Provider is the S3 uploadprovider.Provider.
type Provider struct {
	client  *awss3.Client
	presign *awss3.PresignClient
	bucket  string
	prefix  string
}

var _ uploadprovider.Provider = (*Provider)(nil)

// New builds the client.
func New(ctx context.Context, o Options) (*Provider, error) {
	loadOpts := []func(*awsconfig.LoadOptions) error{awsconfig.WithRegion(o.Region)}
	if o.AccessKeyID != "" {
		loadOpts = append(loadOpts, awsconfig.WithCredentialsProvider(
			credentials.NewStaticCredentialsProvider(o.AccessKeyID, o.SecretAccessKey, "")))
	}
	cfg, err := awsconfig.LoadDefaultConfig(ctx, loadOpts...)
	if err != nil {
		return nil, err
	}
	client := awss3.NewFromConfig(cfg, func(opts *awss3.Options) {
		if o.Endpoint != "" {
			opts.BaseEndpoint = aws.String(o.Endpoint)
			opts.UsePathStyle = true
		}
		if o.ForcePathStyle {
			opts.UsePathStyle = true
		}
	})
	prefix := o.KeyPrefix
	if prefix != "" && !strings.HasSuffix(prefix, "/") {
		prefix += "/"
	}
	return &Provider{client: client, presign: awss3.NewPresignClient(client), bucket: o.Bucket, prefix: prefix}, nil
}

func (p *Provider) key(k string) string { return p.prefix + strings.TrimPrefix(k, "/") }

// Bucket implements uploadprovider.Provider.
func (p *Provider) Bucket() string { return p.bucket }

// PresignPut implements uploadprovider.Provider.
func (p *Provider) PresignPut(ctx context.Context, key, contentType string, size int64, ttl time.Duration) (uploadprovider.PutRequest, error) {
	req, err := p.presign.PresignPutObject(ctx, &awss3.PutObjectInput{
		Bucket:        aws.String(p.bucket),
		Key:           aws.String(p.key(key)),
		ContentType:   aws.String(contentType),
		ContentLength: aws.Int64(size),
	}, awss3.WithPresignExpires(ttl))
	if err != nil {
		return uploadprovider.PutRequest{}, err
	}
	headers := make(map[string]string, len(req.SignedHeader))
	for k, v := range req.SignedHeader {
		if strings.EqualFold(k, "host") || len(v) == 0 {
			continue
		}
		headers[k] = v[0]
	}
	return uploadprovider.PutRequest{URL: req.URL, Method: req.Method, Headers: headers, ExpiresAt: time.Now().UTC().Add(ttl)}, nil
}

// PresignGet implements uploadprovider.Provider.
func (p *Provider) PresignGet(ctx context.Context, key string, ttl time.Duration) (string, error) {
	req, err := p.presign.PresignGetObject(ctx, &awss3.GetObjectInput{
		Bucket: aws.String(p.bucket),
		Key:    aws.String(p.key(key)),
	}, awss3.WithPresignExpires(ttl))
	if err != nil {
		return "", err
	}
	return req.URL, nil
}

// Head implements uploadprovider.Provider.
func (p *Provider) Head(ctx context.Context, key string) (uploadprovider.ObjectInfo, error) {
	out, err := p.client.HeadObject(ctx, &awss3.HeadObjectInput{Bucket: aws.String(p.bucket), Key: aws.String(p.key(key))})
	if err != nil {
		var re interface{ HTTPStatusCode() int }
		var apiErr smithy.APIError
		if (errors.As(err, &re) && re.HTTPStatusCode() == http.StatusNotFound) ||
			(errors.As(err, &apiErr) && apiErr.ErrorCode() == "NotFound") {
			return uploadprovider.ObjectInfo{}, uploadprovider.ErrNotFound
		}
		return uploadprovider.ObjectInfo{}, err
	}
	return uploadprovider.ObjectInfo{
		Size:        aws.ToInt64(out.ContentLength),
		ContentType: aws.ToString(out.ContentType),
		ETag:        strings.Trim(aws.ToString(out.ETag), `"`),
	}, nil
}

// Delete implements uploadprovider.Provider.
func (p *Provider) Delete(ctx context.Context, key string) error {
	_, err := p.client.DeleteObject(ctx, &awss3.DeleteObjectInput{Bucket: aws.String(p.bucket), Key: aws.String(p.key(key))})
	return err
}

// Get implements uploadprovider.Provider.
func (p *Provider) Get(ctx context.Context, key string) ([]byte, error) {
	out, err := p.client.GetObject(ctx, &awss3.GetObjectInput{Bucket: aws.String(p.bucket), Key: aws.String(p.key(key))})
	if err != nil {
		return nil, err
	}
	defer func() { _ = out.Body.Close() }()
	return io.ReadAll(out.Body)
}

// Put implements uploadprovider.Provider.
func (p *Provider) Put(ctx context.Context, key string, data []byte, contentType string) error {
	_, err := p.client.PutObject(ctx, &awss3.PutObjectInput{
		Bucket: aws.String(p.bucket), Key: aws.String(p.key(key)), Body: bytes.NewReader(data), ContentType: aws.String(contentType),
	})
	return err
}

// Copy implements uploadprovider.Provider.
func (p *Provider) Copy(ctx context.Context, srcKey, dstKey string) error {
	_, err := p.client.CopyObject(ctx, &awss3.CopyObjectInput{
		Bucket: aws.String(p.bucket), Key: aws.String(p.key(dstKey)),
		CopySource: aws.String((&url.URL{Path: p.bucket + "/" + p.key(srcKey)}).EscapedPath()),
	})
	return err
}
