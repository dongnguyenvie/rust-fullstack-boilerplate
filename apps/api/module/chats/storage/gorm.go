// Package storage is the GORM implementation of the chats biz store. Besides its own tables it
// reads users (status, name, locale, demo flag), matches (members, unmatched_at), profiles
// (icebreaker details) and files (storage key), never writing them.
package storage

import (
	"context"
	"errors"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgconn"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/chats/biz"
	"api/module/chats/model"
)

// Store is the GORM store.
type Store struct{ db *gorm.DB }

var _ biz.Store = (*Store)(nil)

// New returns a store on db.
func New(db *gorm.DB) *Store { return &Store{db: db} }

// InTx implements biz.Store.
func (s *Store) InTx(ctx context.Context, fn func(ctx context.Context) error) error {
	return dbtx.Run(ctx, s.db, fn)
}

func isDuplicate(err error) bool {
	var pg *pgconn.PgError
	return errors.Is(err, gorm.ErrDuplicatedKey) || (errors.As(err, &pg) && pg.Code == "23505")
}

func openStatuses() []string {
	out := make([]string, len(model.OpenStatuses))
	for i, st := range model.OpenStatuses {
		out[i] = string(st)
	}
	return out
}

func activeCallStatuses() []string {
	return []string{string(enum.CallStatusRinging), string(enum.CallStatusOngoing)}
}

// Access.

// Conversation implements biz.Store.
func (s *Store) Conversation(ctx context.Context, id string) (model.Conversation, []model.Member, bool, error) {
	var c model.Conversation
	err := dbtx.Conn(ctx, s.db).Where("id = ?", id).Take(&c).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return c, nil, false, nil
	}
	if err != nil {
		return c, nil, false, err
	}
	members, err := s.Members(ctx, id)
	return c, members, err == nil, err
}

// Members implements biz.Store.
func (s *Store) Members(ctx context.Context, conversationID string) ([]model.Member, error) {
	var out []model.Member
	err := dbtx.Conn(ctx, s.db).Where("conversation_id = ?", conversationID).Find(&out).Error
	return out, err
}

// MatchUnmatched implements biz.Store.
func (s *Store) MatchUnmatched(ctx context.Context, matchID string) (bool, bool, error) {
	var rows []struct{ UnmatchedAt *time.Time }
	err := dbtx.Conn(ctx, s.db).Table("matches").Select("unmatched_at").Where("id = ?", matchID).Limit(1).Find(&rows).Error
	if err != nil || len(rows) == 0 {
		return false, false, err
	}
	return true, rows[0].UnmatchedAt != nil, nil
}

// OpenUsers implements biz.Store.
func (s *Store) OpenUsers(ctx context.Context, userIDs []string) (map[string]bool, error) {
	out := map[string]bool{}
	if len(userIDs) == 0 {
		return out, nil
	}
	var ids []string
	err := dbtx.Conn(ctx, s.db).Table("users").Where("id IN ? AND status IN ?", userIDs, openStatuses()).Pluck("id", &ids).Error
	for _, id := range ids {
		out[id] = true
	}
	return out, err
}

// Conversations.

func (s *Store) withMembers(ctx context.Context, convs []model.Conversation) ([]biz.ConversationRow, error) {
	if len(convs) == 0 {
		return nil, nil
	}
	ids := make([]string, len(convs))
	for i, c := range convs {
		ids[i] = c.ID
	}
	var members []model.Member
	if err := dbtx.Conn(ctx, s.db).Where("conversation_id IN ?", ids).Find(&members).Error; err != nil {
		return nil, err
	}
	by := map[string][]model.Member{}
	for _, m := range members {
		by[m.ConversationID] = append(by[m.ConversationID], m)
	}
	out := make([]biz.ConversationRow, len(convs))
	for i, c := range convs {
		out[i] = biz.ConversationRow{Conversation: c, Members: by[c.ID]}
	}
	return out, nil
}

// ListConversations implements biz.Store.
func (s *Store) ListConversations(ctx context.Context, userID string, after *biz.ConversationCursor, limit int) ([]biz.ConversationRow, error) {
	q := dbtx.Conn(ctx, s.db).Where("closed_at IS NULL AND last_message_at IS NOT NULL").
		Where("id IN (?)", dbtx.Conn(ctx, s.db).Table("conversation_members").Select("conversation_id").Where("user_id = ?", userID))
	if after != nil {
		q = q.Where("(last_message_at < ? OR (last_message_at = ? AND id < ?))", after.At, after.At, after.ID)
	}
	var convs []model.Conversation
	if err := q.Order("last_message_at DESC, id DESC").Limit(limit).Find(&convs).Error; err != nil {
		return nil, err
	}
	return s.withMembers(ctx, convs)
}

// UnmatchedAmong implements biz.Store.
func (s *Store) UnmatchedAmong(ctx context.Context, matchIDs []string) (map[string]bool, error) {
	out := map[string]bool{}
	if len(matchIDs) == 0 {
		return out, nil
	}
	var ids []string
	err := dbtx.Conn(ctx, s.db).Table("matches").Where("id IN ? AND unmatched_at IS NOT NULL", matchIDs).Pluck("id", &ids).Error
	for _, id := range ids {
		out[id] = true
	}
	return out, err
}

// MessagesByID implements biz.Store.
func (s *Store) MessagesByID(ctx context.Context, ids []string) (map[string]model.Message, error) {
	out := map[string]model.Message{}
	if len(ids) == 0 {
		return out, nil
	}
	var rows []model.Message
	err := dbtx.Conn(ctx, s.db).Where("id IN ? AND deleted_at IS NULL", ids).Find(&rows).Error
	for _, m := range rows {
		out[m.ID] = m
	}
	return out, err
}

// UnreadRows implements biz.Store.
func (s *Store) UnreadRows(ctx context.Context, userID string, conversationIDs []string) ([]biz.UnreadRow, error) {
	if conversationIDs != nil && len(conversationIDs) == 0 {
		return nil, nil
	}
	sql := `SELECT m.conversation_id::text AS conversation_id, m.sender_id::text AS sender_id, count(*)::int AS unread
	  FROM conversation_members me
	  JOIN conversations c ON c.id = me.conversation_id AND c.closed_at IS NULL
	  JOIN messages m ON m.conversation_id = me.conversation_id
	  JOIN users u ON u.id = m.sender_id
	 WHERE me.user_id = ?
	   AND m.sender_id <> me.user_id
	   AND m.deleted_at IS NULL
	   AND m.unsent_at IS NULL
	   AND (m.photo_status IS NULL OR m.photo_status = ?)
	   AND (me.last_read_message_id IS NULL OR m.id > me.last_read_message_id)
	   AND u.status IN ?`
	args := []any{userID, enum.PhotoModerationStatusApproved, openStatuses()}
	if conversationIDs != nil {
		sql += " AND me.conversation_id IN ?"
		args = append(args, conversationIDs)
	}
	sql += " GROUP BY m.conversation_id, m.sender_id"
	var rows []struct {
		ConversationID string
		SenderID       string
		Unread         int
	}
	if err := dbtx.Conn(ctx, s.db).Raw(sql, args...).Scan(&rows).Error; err != nil {
		return nil, err
	}
	out := make([]biz.UnreadRow, len(rows))
	for i, r := range rows {
		out[i] = biz.UnreadRow{ConversationID: r.ConversationID, SenderID: r.SenderID, Unread: r.Unread}
	}
	return out, nil
}

// visibleTo is what viewerID may see: their own messages, and from the other member text and
// photos once approved (CHA-8).
func visibleTo(q *gorm.DB, viewerID string) *gorm.DB {
	return q.Where("(sender_id = ? OR photo_status IS NULL OR photo_status = ?)", viewerID, enum.PhotoModerationStatusApproved)
}

// ListMessages implements biz.Store.
func (s *Store) ListMessages(ctx context.Context, mq biz.MessageQuery) ([]model.Message, error) {
	q := visibleTo(dbtx.Conn(ctx, s.db).Where("conversation_id = ? AND deleted_at IS NULL", mq.ConversationID), mq.ViewerID)
	order := "id DESC"
	if mq.Before != "" {
		q = q.Where("id < ?", mq.Before)
	}
	if mq.After != "" {
		q = q.Where("id > ?", mq.After)
		order = "id ASC"
	}
	var out []model.Message
	err := q.Order(order).Limit(mq.Limit).Find(&out).Error
	return out, err
}

// Lifecycle.

// ConversationOfMatch implements biz.Store.
func (s *Store) ConversationOfMatch(ctx context.Context, matchID, userID string) (model.Conversation, bool, error) {
	var rows []model.Conversation
	err := dbtx.Conn(ctx, s.db).Where("match_id = ?", matchID).
		Where("id IN (?)", dbtx.Conn(ctx, s.db).Table("conversation_members").Select("conversation_id").Where("user_id = ?", userID)).
		Limit(1).Find(&rows).Error
	if err != nil || len(rows) == 0 {
		return model.Conversation{}, false, err
	}
	return rows[0], true, nil
}

// ActiveMatchMembers implements biz.Store.
func (s *Store) ActiveMatchMembers(ctx context.Context, matchID, userID string) (string, string, bool, error) {
	var rows []struct{ UserLowID, UserHighID string }
	err := dbtx.Conn(ctx, s.db).Table("matches").Select("user_low_id, user_high_id").
		Where("id = ? AND unmatched_at IS NULL AND (user_low_id = ? OR user_high_id = ?)", matchID, userID, userID).
		Limit(1).Find(&rows).Error
	if err != nil || len(rows) == 0 {
		return "", "", false, err
	}
	return rows[0].UserLowID, rows[0].UserHighID, true, nil
}

// OpenForMatch implements biz.Store.
func (s *Store) OpenForMatch(ctx context.Context, conversationID, matchID string, userIDs [2]string, now time.Time) (string, error) {
	var id string
	err := dbtx.Conn(ctx, s.db).Transaction(func(tx *gorm.DB) error {
		c := model.Conversation{ID: conversationID, MatchID: matchID, CreatedAt: now, UpdatedAt: now}
		if err := tx.Clauses(clause.OnConflict{Columns: []clause.Column{{Name: "match_id"}}, DoNothing: true}).Create(&c).Error; err != nil {
			return err
		}
		var ids []string
		if err := tx.Model(&model.Conversation{}).Where("match_id = ?", matchID).Pluck("id", &ids).Error; err != nil {
			return err
		}
		if len(ids) == 0 {
			return gorm.ErrRecordNotFound
		}
		id = ids[0]
		members := []model.Member{{ConversationID: id, UserID: userIDs[0], CreatedAt: now}, {ConversationID: id, UserID: userIDs[1], CreatedAt: now}}
		return tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&members).Error
	})
	return id, err
}

// CloseForMatch implements biz.Store.
func (s *Store) CloseForMatch(ctx context.Context, matchID string, now time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Conversation{}).Where("match_id = ? AND closed_at IS NULL", matchID).
		Updates(map[string]any{"closed_at": now, "updated_at": now}).Error
}

// Messages.

// MessageByClientID implements biz.Store.
func (s *Store) MessageByClientID(ctx context.Context, senderID, clientMessageID string) (model.Message, bool, error) {
	var rows []model.Message
	err := dbtx.Conn(ctx, s.db).Where("sender_id = ? AND client_message_id = ?", senderID, clientMessageID).Limit(1).Find(&rows).Error
	if err != nil || len(rows) == 0 {
		return model.Message{}, false, err
	}
	return rows[0], true, nil
}

// Message implements biz.Store.
func (s *Store) Message(ctx context.Context, id string) (model.Message, bool, error) {
	var rows []model.Message
	err := dbtx.Conn(ctx, s.db).Where("id = ?", id).Limit(1).Find(&rows).Error
	if err != nil || len(rows) == 0 {
		return model.Message{}, false, err
	}
	return rows[0], true, nil
}

// bump moves the conversation's last message forward, never back (an older photo approved late
// does not jump the list).
func bump(tx *gorm.DB, m model.Message) error {
	return tx.Model(&model.Conversation{}).
		Where("id = ? AND (last_message_id IS NULL OR last_message_id < ?)", m.ConversationID, m.ID).
		Updates(map[string]any{"last_message_id": m.ID, "last_message_at": m.CreatedAt, "updated_at": time.Now().UTC()}).Error
}

// CreateMessage implements biz.Store.
func (s *Store) CreateMessage(ctx context.Context, m model.Message, doBump bool) error {
	err := dbtx.Conn(ctx, s.db).Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&m).Error; err != nil {
			return err
		}
		if doBump {
			return bump(tx, m)
		}
		return nil
	})
	if isDuplicate(err) {
		return biz.ErrDuplicate
	}
	return err
}

// SetPhotoStatus implements biz.Store.
func (s *Store) SetPhotoStatus(ctx context.Context, id string, status enum.PhotoModerationStatus, deleted *time.Time) error {
	set := map[string]any{"photo_status": status}
	if deleted != nil {
		set["deleted_at"] = *deleted
	}
	return dbtx.Conn(ctx, s.db).Model(&model.Message{}).Where("id = ?", id).Updates(set).Error
}

// ApprovePhoto implements biz.Store.
func (s *Store) ApprovePhoto(ctx context.Context, id string) (model.Message, error) {
	var m model.Message
	err := dbtx.Conn(ctx, s.db).Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(&model.Message{}).Where("id = ?", id).Update("photo_status", enum.PhotoModerationStatusApproved).Error; err != nil {
			return err
		}
		if err := tx.Where("id = ?", id).Take(&m).Error; err != nil {
			return err
		}
		return bump(tx, m)
	})
	return m, err
}

// MarkUnsent implements biz.Store.
func (s *Store) MarkUnsent(ctx context.Context, id string, at time.Time) (model.Message, error) {
	var m model.Message
	if err := dbtx.Conn(ctx, s.db).Model(&model.Message{}).Where("id = ?", id).Update("unsent_at", at).Error; err != nil {
		return m, err
	}
	err := dbtx.Conn(ctx, s.db).Where("id = ?", id).Take(&m).Error
	return m, err
}

// FileLocation implements biz.Store.
func (s *Store) FileLocation(ctx context.Context, fileID string) (string, string, error) {
	var rows []struct{ StorageKey, Bucket string }
	err := dbtx.Conn(ctx, s.db).Table("files").Select("storage_key, bucket").Where("id = ?", fileID).Limit(1).Find(&rows).Error
	if err != nil || len(rows) == 0 {
		return "", "", err
	}
	return rows[0].StorageKey, rows[0].Bucket, nil
}

// Presence.

// VisibleMessage implements biz.Store.
func (s *Store) VisibleMessage(ctx context.Context, conversationID, messageID, viewerID string) (bool, error) {
	var n int64
	err := visibleTo(dbtx.Conn(ctx, s.db).Model(&model.Message{}).Where("id = ? AND conversation_id = ? AND deleted_at IS NULL", messageID, conversationID), viewerID).
		Count(&n).Error
	return n > 0, err
}

// AdvanceRead implements biz.Store.
func (s *Store) AdvanceRead(ctx context.Context, conversationID, userID, messageID string, at time.Time) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.Member{}).
		Where("conversation_id = ? AND user_id = ? AND (last_read_message_id IS NULL OR last_read_message_id < ?)", conversationID, userID, messageID).
		Updates(map[string]any{"last_read_message_id": messageID, "last_read_at": at})
	return res.RowsAffected > 0, res.Error
}

// Member implements biz.Store.
func (s *Store) Member(ctx context.Context, conversationID, userID string) (model.Member, error) {
	var m model.Member
	err := dbtx.Conn(ctx, s.db).Where("conversation_id = ? AND user_id = ?", conversationID, userID).Take(&m).Error
	return m, err
}

// Icebreakers.

// IcebreakerPeople implements biz.Store.
func (s *Store) IcebreakerPeople(ctx context.Context, userIDs []string) (map[string]biz.IcebreakerPerson, error) {
	var rows []struct {
		ID        string
		FirstName *string
		Locale    *string
		Interests *string
		JobTitle  *string
		School    *string
	}
	err := dbtx.Conn(ctx, s.db).Table("users u").
		Select("u.id, u.first_name, u.locale, p.interests::text AS interests, p.job_title, p.school").
		Joins("LEFT JOIN profiles p ON p.user_id = u.id").
		Where("u.id IN ?", userIDs).Scan(&rows).Error
	out := map[string]biz.IcebreakerPerson{}
	for _, r := range rows {
		p := biz.IcebreakerPerson{FirstName: r.FirstName, Locale: r.Locale, JobTitle: r.JobTitle, School: r.School}
		if r.Interests != nil {
			for _, i := range strings.Split(strings.Trim(*r.Interests, "{}"), ",") {
				if i = strings.Trim(i, `" `); i != "" {
					p.Interests = append(p.Interests, i)
				}
			}
		}
		out[r.ID] = p
	}
	return out, err
}
