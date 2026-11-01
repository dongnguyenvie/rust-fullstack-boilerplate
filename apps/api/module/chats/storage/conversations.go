package storage

import (
	"context"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"api/common/dbtx"
	"api/module/chats/biz"
	"api/module/chats/model"
)

// Conversation implements biz.ReaderStore.
func (s *Store) Conversation(ctx context.Context, id string) (*biz.ConversationRow, error) {
	c, err := dbtx.First[model.Conversation](dbtx.Conn(ctx, s.db).Where("id = ?", id))
	if err != nil || c == nil {
		return nil, err
	}
	members, err := s.Members(ctx, id)
	if err != nil {
		return nil, err
	}
	return &biz.ConversationRow{Conversation: *c, Members: members}, nil
}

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

// ofMember restricts q to the conversations userID is a member of.
func (s *Store) ofMember(ctx context.Context, q *gorm.DB, userID string) *gorm.DB {
	return q.Where("id IN (?)", dbtx.Conn(ctx, s.db).Model(&model.Member{}).Select("conversation_id").Where("user_id = ?", userID))
}

// ListConversations implements biz.ConversationsStore.
func (s *Store) ListConversations(ctx context.Context, userID string, after *biz.ConversationCursor, limit int) ([]biz.ConversationRow, error) {
	q := s.ofMember(ctx, dbtx.Conn(ctx, s.db).Where("closed_at IS NULL AND last_message_at IS NOT NULL"), userID)
	if after != nil {
		q = q.Where("(last_message_at < ? OR (last_message_at = ? AND id < ?))", after.At, after.At, after.ID)
	}
	var convs []model.Conversation
	if err := q.Order("last_message_at DESC, id DESC").Limit(limit).Find(&convs).Error; err != nil {
		return nil, err
	}
	return s.withMembers(ctx, convs)
}

// ConversationIDOfPair implements biz.ConversationStateStore.
func (s *Store) ConversationIDOfPair(ctx context.Context, lowID, highID string) (string, error) {
	c, err := dbtx.First[model.Conversation](dbtx.Conn(ctx, s.db).Where("user_low_id = ? AND user_high_id = ?", lowID, highID))
	if err != nil || c == nil {
		return "", err
	}
	return c.ID, nil
}

// OpenForPair implements biz.CreateConversationStore.
func (s *Store) OpenForPair(ctx context.Context, conversationID, lowID, highID string, now time.Time) (string, bool, error) {
	var id string
	var created bool
	err := dbtx.Run(ctx, s.db, func(ctx context.Context) error {
		db := dbtx.Conn(ctx, s.db)
		c := model.Conversation{ID: conversationID, UserLowID: lowID, UserHighID: highID, CreatedAt: now, UpdatedAt: now}
		pairKey := []clause.Column{{Name: "user_low_id"}, {Name: "user_high_id"}}
		res := db.Clauses(clause.OnConflict{Columns: pairKey, DoNothing: true}).Create(&c)
		if res.Error != nil {
			return res.Error
		}
		created = res.RowsAffected == 1
		var ids []string
		if err := db.Model(&model.Conversation{}).Where("user_low_id = ? AND user_high_id = ?", lowID, highID).Pluck("id", &ids).Error; err != nil {
			return err
		}
		if len(ids) == 0 {
			return gorm.ErrRecordNotFound
		}
		id = ids[0]
		members := []model.Member{{ConversationID: id, UserID: lowID, CreatedAt: now}, {ConversationID: id, UserID: highID, CreatedAt: now}}
		return db.Clauses(clause.OnConflict{DoNothing: true}).Create(&members).Error
	})
	return id, created, err
}
