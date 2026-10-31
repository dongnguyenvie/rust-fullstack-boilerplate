// Package rekognition screens photos and videos with AWS Rekognition (MOD-3, MOD-73): photos
// through DetectModerationLabels (+ DetectFaces), videos through StartContentModeration polled
// until done.
package rekognition

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	awsconfig "github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/credentials"
	"github.com/aws/aws-sdk-go-v2/service/rekognition"
	"github.com/aws/aws-sdk-go-v2/service/rekognition/types"

	"api/component/screening"
)

// Name is the provider name.
const Name = "rekognition"

const (
	minConfidence = 50
	faceMinConf   = 90
	pollInterval  = 5 * time.Second
	videoTimeout  = 5 * time.Minute
)

// Options configure the client; empty keys use the default AWS credential chain.
type Options struct {
	Region          string
	AccessKeyID     string
	SecretAccessKey string
	// KeyPrefix is S3_KEY_PREFIX: logical keys get it in the S3Object of a video.
	KeyPrefix string
}

// Client is a Rekognition screener for photos and videos.
type Client struct {
	api  *rekognition.Client
	opts Options
	poll time.Duration
}

// New builds the client. It does not call AWS.
func New(ctx context.Context, o Options) (*Client, error) {
	cfgOpts := []func(*awsconfig.LoadOptions) error{}
	if o.Region != "" {
		cfgOpts = append(cfgOpts, awsconfig.WithRegion(o.Region))
	}
	if o.AccessKeyID != "" && o.SecretAccessKey != "" {
		cfgOpts = append(cfgOpts, awsconfig.WithCredentialsProvider(credentials.NewStaticCredentialsProvider(o.AccessKeyID, o.SecretAccessKey, "")))
	}
	cfg, err := awsconfig.LoadDefaultConfig(ctx, cfgOpts...)
	if err != nil {
		return nil, err
	}
	return &Client{api: rekognition.NewFromConfig(cfg), opts: o, poll: pollInterval}, nil
}

// Photo is the Client as a screening.Photo.
type Photo struct{ *Client }

// Video is the Client as a screening.Video.
type Video struct{ *Client }

var (
	_ screening.Photo = Photo{}
	_ screening.Video = Video{}
)

// Name implements screening.Photo.
func (Photo) Name() string { return Name }

// Name implements screening.Video.
func (Video) Name() string { return Name }

// Screen implements screening.Photo.
func (p Photo) Screen(ctx context.Context, img screening.Image) (screening.Result, error) {
	return p.screenPhoto(ctx, img)
}

// Screen implements screening.Video.
func (v Video) Screen(ctx context.Context, key, bucket string) ([]screening.Label, error) {
	return v.screenVideo(ctx, key, bucket)
}

func (c *Client) screenPhoto(ctx context.Context, img screening.Image) (screening.Result, error) {
	if len(img.Bytes) == 0 {
		return screening.Result{}, errors.New("rekognition: no image bytes")
	}
	image := &types.Image{Bytes: img.Bytes}
	mod, err := c.api.DetectModerationLabels(ctx, &rekognition.DetectModerationLabelsInput{Image: image, MinConfidence: aws.Float32(minConfidence)})
	if err != nil {
		return screening.Result{}, err
	}
	res := screening.Result{Labels: make([]screening.Label, 0, len(mod.ModerationLabels))}
	for _, l := range mod.ModerationLabels {
		res.Labels = append(res.Labels, screening.Label{Name: aws.ToString(l.Name), Parent: aws.ToString(l.ParentName), Confidence: float64(aws.ToFloat32(l.Confidence))})
	}
	if img.DetectFaces {
		faces, err := c.api.DetectFaces(ctx, &rekognition.DetectFacesInput{Image: image})
		if err != nil {
			return screening.Result{}, err
		}
		n := 0
		for _, f := range faces.FaceDetails {
			if aws.ToFloat32(f.Confidence) >= faceMinConf {
				n++
			}
		}
		res.Faces = &n
	}
	return res, nil
}

// screenVideo starts the job, then polls GetContentModeration every 5 s for up to 5 min.
func (c *Client) screenVideo(ctx context.Context, key, bucket string) ([]screening.Label, error) {
	started, err := c.api.StartContentModeration(ctx, &rekognition.StartContentModerationInput{
		Video:         &types.Video{S3Object: &types.S3Object{Bucket: aws.String(bucket), Name: aws.String(c.opts.KeyPrefix + key)}},
		MinConfidence: aws.Float32(minConfidence),
	})
	if err != nil {
		return nil, err
	}
	if started.JobId == nil {
		return nil, errors.New("rekognition: no video moderation job id")
	}
	deadline := time.Now().Add(videoTimeout)
	best := map[string]screening.Label{}
	var next *string
	for time.Now().Before(deadline) {
		page, err := c.api.GetContentModeration(ctx, &rekognition.GetContentModerationInput{JobId: started.JobId, NextToken: next, SortBy: types.ContentModerationSortByName})
		if err != nil {
			return nil, err
		}
		switch page.JobStatus {
		case types.VideoJobStatusInProgress:
			select {
			case <-ctx.Done():
				return nil, ctx.Err()
			case <-time.After(c.poll):
			}
			continue
		case types.VideoJobStatusSucceeded:
		default:
			return nil, fmt.Errorf("rekognition: video moderation %s: %s", page.JobStatus, aws.ToString(page.StatusMessage))
		}
		for _, item := range page.ModerationLabels {
			l := item.ModerationLabel
			if l == nil || l.Name == nil {
				continue
			}
			conf := float64(aws.ToFloat32(l.Confidence))
			if seen, ok := best[*l.Name]; !ok || seen.Confidence < conf {
				best[*l.Name] = screening.Label{Name: *l.Name, Parent: aws.ToString(l.ParentName), Confidence: conf}
			}
		}
		if page.NextToken == nil {
			out := make([]screening.Label, 0, len(best))
			for _, l := range best {
				out = append(out, l)
			}
			return out, nil
		}
		next = page.NextToken
	}
	return nil, fmt.Errorf("rekognition: video moderation timed out after %s", videoTimeout)
}
