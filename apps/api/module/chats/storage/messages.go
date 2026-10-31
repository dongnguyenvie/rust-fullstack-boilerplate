package storage

import (
	"context"
	"errors"
	"slices"
	"time"

	"github.com/jackc/pgx/v5/pgconn"
	"gorm.io/gorm"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/chats/biz"
	"api/module/chats/model"
)

func isDuplicate(err error) bool {
	var pg *pgconn.PgError
	return errors.Is(err, gorm.ErrDuplicatedKey) || (errors.As(err, &pg) && pg.Code == "23505")
}

// visibleTo is what viewerID may see: their own messages, and from the other member text and
// photos once approved (CHA-8).
func visibleTo(q *gorm.DB, viewerID string) *gorm.DB {
	return q.Where("(sender_id = ? OR photo_status IS NULL OR photo_status = ?)", viewerID, enum.PhotoModerationStatusApproved)
}

// MessagesByID implements biz.ReaderStore.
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

// UnreadRows implements biz.ReaderStore: the reader drops the senders who are not reachable.
func (s *Store) UnreadRows(ctx context.Context, userID string, conversationIDs []string) ([]biz.UnreadRow, error) {
	if conversationIDs != nil && len(conversationIDs) == 0 {
		return nil, nil
	}
	sql := `SELECT m.conversation_id::text AS conversation_id, m.sender_id::text AS sender_id, count(*)::int AS unread
	  FROM conversation_members me
	  JOIN conversations c ON c.id = me.conversation_id AND c.closed_at IS NULL
	  JOIN messages m ON m.conversation_id = me.conversation_id
	 WHERE me.user_id = ?
	   AND m.sender_id <> me.user_id
	   AND m.deleted_at IS NULL
	   AND m.unsent_at IS NULL
	   AND (m.photo_status IS NULL OR m.photo_status = ?)
	   AND (me.last_read_message_id IS NULL OR m.id > me.last_read_message_id)`
	args := []any{userID, enum.PhotoModerationStatusApproved}
	if conversationIDs != nil {
		sql += " AND me.conversation_id IN ?"
		args = append(args, conversationIDs)
	}
	sql += " GROUP BY m.conversation_id, m.sender_id"
	var rows []biz.UnreadRow
	err := dbtx.Conn(ctx, s.db).Raw(sql, args...).Scan(&rows).Error
	return rows, err
}

// ListMessages implements biz.MessagesStore.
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

// VisibleMessage implements biz.MarkConversationReadStore.
func (s *Store) VisibleMessage(ctx context.Context, conversationID, messageID, viewerID string) (bool, error) {
	var n int64
	err := visibleTo(dbtx.Conn(ctx, s.db).Model(&model.Message{}).Where("id = ? AND conversation_id = ? AND deleted_at IS NULL", messageID, conversationID), viewerID).
		Count(&n).Error
	return n > 0, err
}

// LastMessages implements biz.ConversationStateStore.
func (s *Store) LastMessages(ctx context.Context, conversationID string, limit int) ([]model.Message, error) {
	var rows []model.Message
	err := dbtx.Conn(ctx, s.db).Where("conversation_id = ?", conversationID).Order("id DESC").Limit(limit).Find(&rows).Error
	slices.Reverse(rows)
	return rows, err
}

// MessageByClientID implements biz.SendMessageStore.
func (s *Store) MessageByClientID(ctx context.Context, senderID, clientMessageID string) (*model.Message, error) {
	return dbtx.First[model.Message](dbtx.Conn(ctx, s.db).Where("sender_id = ? AND client_message_id = ?", senderID, clientMessageID))
}

// Message implements biz.ResolvePhotoStore.
func (s *Store) Message(ctx context.Context, id string) (*model.Message, error) {
	return dbtx.First[model.Message](dbtx.Conn(ctx, s.db).Where("id = ?", id))
}

// bump moves the conversation's last message forward, never back (an older photo approved late
// does not jump the list).
func (s *Store) bump(ctx context.Context, m model.Message) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Conversation{}).
		Where("id = ? AND (last_message_id IS NULL OR last_message_id < ?)", m.ConversationID, m.ID).
		Updates(map[string]any{"last_message_id": m.ID, "last_message_at": m.CreatedAt, "updated_at": time.Now().UTC()}).Error
}

// CreateMessage implements biz.SendMessageStore.
func (s *Store) CreateMessage(ctx context.Context, m model.Message, doBump bool) error {
	err := dbtx.Run(ctx, s.db, func(ctx context.Context) error {
		if err := dbtx.Conn(ctx, s.db).Create(&m).Error; err != nil {
			return err
		}
		if doBump {
			return s.bump(ctx, m)
		}
		return nil
	})
	if isDuplicate(err) {
		return biz.ErrDuplicate
	}
	return err
}

// SetPhotoStatus implements biz.ResolvePhotoStore.
func (s *Store) SetPhotoStatus(ctx context.Context, id string, status enum.PhotoModerationStatus, deleted *time.Time) error {
	set := map[string]any{"photo_status": status}
	if deleted != nil {
		set["deleted_at"] = *deleted
	}
	return dbtx.Conn(ctx, s.db).Model(&model.Message{}).Where("id = ?", id).Updates(set).Error
}

// ApprovePhoto implements biz.ResolvePhotoStore.
func (s *Store) ApprovePhoto(ctx context.Context, id string) (model.Message, error) {
	var m model.Message
	err := dbtx.Run(ctx, s.db, func(ctx context.Context) error {
		db := dbtx.Conn(ctx, s.db)
		if err := db.Model(&model.Message{}).Where("id = ?", id).Update("photo_status", enum.PhotoModerationStatusApproved).Error; err != nil {
			return err
		}
		if err := db.Where("id = ?", id).Take(&m).Error; err != nil {
			return err
		}
		return s.bump(ctx, m)
	})
	return m, err
}

// MarkUnsent implements biz.UnsendMessageStore.
func (s *Store) MarkUnsent(ctx context.Context, id string, at time.Time) (model.Message, error) {
	var m model.Message
	if err := dbtx.Conn(ctx, s.db).Model(&model.Message{}).Where("id = ?", id).Update("unsent_at", at).Error; err != nil {
		return m, err
	}
	err := dbtx.Conn(ctx, s.db).Where("id = ?", id).Take(&m).Error
	return m, err
}
