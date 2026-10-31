package biz

import (
	"context"
	"encoding/json"
	"time"

	"api/common/ids"
	"api/module/safety/model"
)

// ProfileText is the text of a profile as evidence (SAF-34).
type ProfileText struct {
	FirstName *string
	Bio       *string
	JobTitle  *string
	Company   *string
	School    *string
}

// SourcePhoto is a live photo of a member, any moderation status.
type SourcePhoto struct {
	ID               string
	Position         int
	ModerationStatus string
	Key              string
	Bucket           string
}

// Snapshots is what safety asks of the profiles and photos modules for a report's evidence.
type Snapshots interface {
	// Snapshot is the profile text and every live photo, nil when the member has no profile.
	Snapshot(ctx context.Context, userID string) (*ProfileText, []SourcePhoto, error)
}

// ChatMessage is a message kept as evidence (SAF-34).
type ChatMessage struct {
	ID              string
	SenderID        string
	Kind            string
	Text            *string
	CreatedAt       time.Time
	PhotoStatus     *string
	PhotoKey        *string
	PhotoBucket     *string
	GifURL          *string
	VoiceKey        *string
	VoiceBucket     *string
	VoiceDurationMs *int
	UnsentAt        *time.Time
}

// Conversations is what safety asks of the chats module.
type Conversations interface {
	// Shared reports a conversation both members belong to.
	Shared(ctx context.Context, conversationID, a, b string) (bool, error)
	// OfPair is the conversation of the pair's match, "" when there is none.
	OfPair(ctx context.Context, a, b string) (string, error)
	// Last is the last limit messages of the conversation, oldest first, deleted and unsent
	// ones included; exists false when the conversation itself is gone.
	Last(ctx context.Context, conversationID string, limit int) (msgs []ChatMessage, exists bool, err error)
}

// Objects copies objects inside the bucket (evidence/<uuid>/...).
type Objects interface {
	Copy(ctx context.Context, srcKey, dstKey string) error
}

// evidence is what one filing keeps.
type evidence struct {
	profile *model.ProfileSnapshot
	chat    *model.ChatSnapshot
}

// takeEvidence takes the evidence before the block closes anything. Photos are copied under
// evidence/<uuid>/ so a deletion or a purge cannot remove them; a failed copy keeps the original.
func takeEvidence(ctx context.Context, d Deps, reportedID string, conversationID *string) (evidence, error) {
	folder := "evidence/" + ids.New()
	var ev evidence
	text, photos, err := d.Snapshots.Snapshot(ctx, reportedID)
	if err != nil {
		return ev, err
	}
	if text != nil {
		ps := &model.ProfileSnapshot{
			ProfileText: model.ProfileText{FirstName: text.FirstName, Bio: text.Bio, JobTitle: text.JobTitle, Company: text.Company, School: text.School},
			Photos:      []model.ProfileSnapshotPhoto{},
		}
		for _, p := range photos {
			ps.Photos = append(ps.Photos, model.ProfileSnapshotPhoto{
				EvidenceObject: keep(ctx, d, p.Key, p.Bucket, folder+"/profile/"+p.ID),
				PhotoID:        p.ID, Position: p.Position, ModerationStatus: p.ModerationStatus,
			})
		}
		ev.profile = ps
	}
	if conversationID != nil {
		msgs, exists, err := d.Conversations.Last(ctx, *conversationID, model.Rules.EvidenceMessages)
		if err != nil {
			return ev, err
		}
		cs := &model.ChatSnapshot{ConversationID: *conversationID, Purged: !exists && len(msgs) == 0, Messages: []model.ChatSnapshotMessage{}}
		for _, m := range msgs {
			item := model.ChatSnapshotMessage{
				ID: m.ID, SenderID: m.SenderID, Kind: m.Kind, Text: m.Text, CreatedAt: m.CreatedAt,
				PhotoStatus: m.PhotoStatus, GifURL: m.GifURL, VoiceDurationMs: m.VoiceDurationMs, UnsentAt: m.UnsentAt,
			}
			if m.PhotoKey != nil && m.PhotoBucket != nil {
				o := keep(ctx, d, *m.PhotoKey, *m.PhotoBucket, folder+"/chat/"+m.ID)
				item.Photo = &o
			}
			if m.VoiceKey != nil && m.VoiceBucket != nil {
				o := keep(ctx, d, *m.VoiceKey, *m.VoiceBucket, folder+"/chat/"+m.ID+"-voice")
				item.Voice = &o
			}
			cs.Messages = append(cs.Messages, item)
		}
		ev.chat = cs
	}
	return ev, nil
}

func keep(ctx context.Context, d Deps, key, bucket, dst string) model.EvidenceObject {
	if err := d.Objects.Copy(ctx, key, dst); err != nil {
		d.Log.WarnContext(ctx, "safety: evidence copy failed", "key", key, "err", err)
		return model.EvidenceObject{Key: key, Bucket: bucket}
	}
	return model.EvidenceObject{Key: dst, Bucket: bucket, Copied: true}
}

func (e evidence) row(reportID string, at time.Time) (*model.ReportSnapshot, error) {
	row := &model.ReportSnapshot{ID: ids.New(), ReportID: reportID, CreatedAt: at}
	var err error
	if e.profile != nil {
		if row.ProfileSnapshot, err = json.Marshal(e.profile); err != nil {
			return nil, err
		}
	}
	if e.chat != nil {
		if row.ChatSnapshot, err = json.Marshal(e.chat); err != nil {
			return nil, err
		}
	}
	return row, nil
}
