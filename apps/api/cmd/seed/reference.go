package main

import (
	"errors"
	"log/slog"
	"strings"
	"time"

	"gorm.io/gorm"

	"api/common/ids"
	"api/common/validate"
	"api/component/hasher"
	"api/internal/enum"
	"api/module/admin/model"
)

var legalTitles = []struct {
	docType string
	en, vi  string
}{
	{"TERMS", "Terms of Service", "Điều khoản dịch vụ"},
	{"PRIVACY", "Privacy Policy", "Chính sách quyền riêng tư"},
	{"COMMUNITY_GUIDELINES", "Community Guidelines", "Quy tắc cộng đồng"},
}

const (
	legalBodyEN = "Placeholder published by the development seed. Replace it from Admin → Legal documents."
	legalBodyVI = "Bản tạm do seed phát triển đăng. Hãy thay trong Admin → Tài liệu pháp lý."
)

// seedLegalDocuments publishes a placeholder v1 of each document in EN and VI, only where that
// type and locale has none, so a version published from the console is never overwritten (WEB-12c).
func seedLegalDocuments(db *gorm.DB, log *slog.Logger) error {
	created := 0
	for _, t := range legalTitles {
		for _, l := range []struct{ locale, title, body string }{{"en", t.en, legalBodyEN}, {"vi", t.vi, legalBodyVI}} {
			res := db.Exec(`INSERT INTO legal_documents (id, type, locale, version, content)
				SELECT ?, ?, ?, '1', ? WHERE NOT EXISTS (SELECT 1 FROM legal_documents WHERE type = ? AND locale = ?)`,
				ids.New(), t.docType, l.locale, "# "+l.title+"\n\n"+l.body, t.docType, l.locale)
			if res.Error != nil {
				return res.Error
			}
			created += int(res.RowsAffected)
		}
	}
	log.Info("legal documents", "placeholdersPublished", created)
	return nil
}

// seedAppConfig writes the single `default` row (APP-21); an existing row is never touched.
func seedAppConfig(db *gorm.DB, log *slog.Logger) error {
	err := db.Exec(`INSERT INTO app_configs (id, maintenance_enabled, updated_at) VALUES ('default', false, ?)
		ON CONFLICT (id) DO NOTHING`, time.Now().UTC()).Error
	if err == nil {
		log.Info("app config: default row present")
	}
	return err
}

// seedAdmin creates the first admin. An existing admin with that email is left alone, so this
// never resets a password or an enrolled authenticator; TOTP is enrolled at the first sign-in.
func seedAdmin(db *gorm.DB, h hasher.Hasher, email, password string, log *slog.Logger) error {
	email = validate.NormalizeEmail(email)
	if len([]rune(password)) < model.PasswordMinLength {
		return errors.New("ADMIN_PASSWORD needs at least 12 characters")
	}
	if !validate.Email(email) || strings.ContainsAny(email, " ") {
		return errors.New("ADMIN_EMAIL is not an email")
	}
	var n int64
	if err := db.Model(&model.Account{}).Where("email = ?", email).Count(&n).Error; err != nil {
		return err
	}
	if n > 0 {
		log.Info("admin already exists; nothing changed", "email", email)
		return nil
	}
	hash, err := h.Hash(password)
	if err != nil {
		return err
	}
	now := time.Now().UTC()
	if err := db.Create(&model.Account{
		ID: ids.New(), Email: email, PasswordHash: hash, Role: string(enum.RoleNameAdmin),
		Status: string(enum.AdminStatusActive), CreatedAt: now, UpdatedAt: now,
	}).Error; err != nil {
		return err
	}
	log.Info("created admin; TOTP enrolment happens at first sign-in", "email", email)
	return nil
}
