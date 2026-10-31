// Package rekognition compares faces with AWS Rekognition CompareFaces + DetectFaces (MOD-69).
package rekognition

import (
	"context"

	"github.com/aws/aws-sdk-go-v2/aws"
	awsconfig "github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/credentials"
	"github.com/aws/aws-sdk-go-v2/service/rekognition"
	"github.com/aws/aws-sdk-go-v2/service/rekognition/types"

	"api/component/faceverify"
)

// Name is the provider name.
const Name = "rekognition"

const faceMinConf = 90

// Options configure the client; empty keys use the default AWS credential chain.
type Options struct {
	Region          string
	AccessKeyID     string
	SecretAccessKey string
}

// Verifier is the Rekognition face verifier.
type Verifier struct{ api *rekognition.Client }

var _ faceverify.Verifier = (*Verifier)(nil)

// New builds the verifier. It does not call AWS.
func New(ctx context.Context, o Options) (*Verifier, error) {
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
	return &Verifier{api: rekognition.NewFromConfig(cfg)}, nil
}

// Name implements faceverify.Verifier.
func (*Verifier) Name() string { return Name }

// Compare implements faceverify.Verifier. More or fewer than one face leaves similarity at 0.
func (v *Verifier) Compare(ctx context.Context, selfie faceverify.Image, refs []faceverify.Image) (faceverify.Result, error) {
	detected, err := v.api.DetectFaces(ctx, &rekognition.DetectFacesInput{Image: &types.Image{Bytes: selfie.Bytes}})
	if err != nil {
		return faceverify.Result{}, err
	}
	faces := 0
	for _, f := range detected.FaceDetails {
		if aws.ToFloat32(f.Confidence) >= faceMinConf {
			faces++
		}
	}
	res := faceverify.Result{Faces: faces}
	if faces != 1 {
		return res, nil
	}
	for _, ref := range refs {
		out, err := v.api.CompareFaces(ctx, &rekognition.CompareFacesInput{
			SourceImage:         &types.Image{Bytes: selfie.Bytes},
			TargetImage:         &types.Image{Bytes: ref.Bytes},
			SimilarityThreshold: aws.Float32(0),
			QualityFilter:       types.QualityFilterAuto,
		})
		if err != nil {
			return faceverify.Result{}, err
		}
		for _, m := range out.FaceMatches {
			res.Similarity = max(res.Similarity, float64(aws.ToFloat32(m.Similarity)))
		}
	}
	return res, nil
}
