package biz

import (
	"context"
	"encoding/json"
	"time"

	"api/common/ids"
	"api/module/safety/model"
)

// EvidenceObject is an object kept as evidence: the evidence copy when Copied, else the original.
type EvidenceObject struct {
	Key    string `json:"key"`
	Bucket string `json:"bucket"`
	Copied bool   `json:"copied"`
}

// ProfileSnapshotPhoto is a photo of the profile snapshot.
type ProfileSnapshotPhoto struct {
	EvidenceObject
	PhotoID          string `json:"photoId"`
	Position         int    `json:"position"`
	ModerationStatus string `json:"moderationStatus"`
}

// ProfileSnapshot is the profile text and photos at filing time (SAF-34).
type ProfileSnapshot struct {
	ProfileText
	Photos []ProfileSnapshotPhoto `json:"photos"`
}

// ChatSnapshotMessage is a message of the chat snapshot.
type ChatSnapshotMessage struct {
	ID              string          `json:"id"`
	SenderID        string          `json:"senderId"`
	Kind            string          `json:"kind"`
	Text            *string         `json:"text"`
	CreatedAt       time.Time       `json:"createdAt"`
	PhotoStatus     *string         `json:"photoStatus"`
	Photo           *EvidenceObject `json:"photo"`
	GifURL          *string         `json:"gifUrl"`
	Voice           *EvidenceObject `json:"voice"`
	VoiceDurationMs *int            `json:"voiceDurationMs"`
	UnsentAt        *time.Time      `json:"unsentAt"`
}

// ChatSnapshot is the last messages of a conversation (SAF-12).
type ChatSnapshot struct {
	ConversationID string                `json:"conversationId"`
	Purged         bool                  `json:"purged"`
	Messages       []ChatSnapshotMessage `json:"messages"`
}

// Evidence is what one filing keeps.
type Evidence struct {
	Profile *ProfileSnapshot
	Chat    *ChatSnapshot
}

// snapshot takes the evidence before the block closes anything. Photos are copied under
// evidence/<uuid>/ so a deletion or a purge cannot remove them; a failed copy keeps the original.
func (s *Service) snapshot(ctx context.Context, reportedID string, conversationID *string) (Evidence, error) {
	folder := "evidence/" + ids.New()
	var ev Evidence
	text, photos, err := s.Members.Snapshot(ctx, reportedID)
	if err != nil {
		return ev, err
	}
	if text != nil {
		ps := &ProfileSnapshot{ProfileText: *text, Photos: []ProfileSnapshotPhoto{}}
		for _, p := range photos {
			ps.Photos = append(ps.Photos, ProfileSnapshotPhoto{
				EvidenceObject: s.keep(ctx, p.Key, p.Bucket, folder+"/profile/"+p.ID),
				PhotoID:        p.ID, Position: p.Position, ModerationStatus: p.ModerationStatus,
			})
		}
		ev.Profile = ps
	}
	if conversationID != nil {
		msgs, exists, err := s.Conversations.Last(ctx, *conversationID, model.Rules.EvidenceMessages)
		if err != nil {
			return ev, err
		}
		cs := &ChatSnapshot{ConversationID: *conversationID, Purged: !exists && len(msgs) == 0, Messages: []ChatSnapshotMessage{}}
		for _, m := range msgs {
			item := ChatSnapshotMessage{
				ID: m.ID, SenderID: m.SenderID, Kind: m.Kind, Text: m.Text, CreatedAt: m.CreatedAt,
				PhotoStatus: m.PhotoStatus, GifURL: m.GifURL, VoiceDurationMs: m.VoiceDurationMs, UnsentAt: m.UnsentAt,
			}
			if m.PhotoKey != nil && m.PhotoBucket != nil {
				o := s.keep(ctx, *m.PhotoKey, *m.PhotoBucket, folder+"/chat/"+m.ID)
				item.Photo = &o
			}
			if m.VoiceKey != nil && m.VoiceBucket != nil {
				o := s.keep(ctx, *m.VoiceKey, *m.VoiceBucket, folder+"/chat/"+m.ID+"-voice")
				item.Voice = &o
			}
			cs.Messages = append(cs.Messages, item)
		}
		ev.Chat = cs
	}
	return ev, nil
}

func (s *Service) keep(ctx context.Context, key, bucket, dst string) EvidenceObject {
	if err := s.Objects.Copy(ctx, key, dst); err != nil {
		s.Log.WarnContext(ctx, "safety: evidence copy failed", "key", key, "err", err)
		return EvidenceObject{Key: key, Bucket: bucket}
	}
	return EvidenceObject{Key: dst, Bucket: bucket, Copied: true}
}

func (e Evidence) row(reportID string, at time.Time) (*model.ReportSnapshot, error) {
	row := &model.ReportSnapshot{ID: ids.New(), ReportID: reportID, CreatedAt: at}
	var err error
	if e.Profile != nil {
		if row.ProfileSnapshot, err = json.Marshal(e.Profile); err != nil {
			return nil, err
		}
	}
	if e.Chat != nil {
		if row.ChatSnapshot, err = json.Marshal(e.Chat); err != nil {
			return nil, err
		}
	}
	return row, nil
}
