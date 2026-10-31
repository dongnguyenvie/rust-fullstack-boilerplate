package biz

import "api/module/safety/model"

// ContactBlockConfig is SAF-49: the pepper and its version.
type ContactBlockConfig struct {
	Pepper        string
	PepperVersion string
	MaxHashes     int
}

// GetContactBlockConfig returns the pepper and its version.
type GetContactBlockConfig struct{ d Deps }

// NewGetContactBlockConfig returns the use case.
func NewGetContactBlockConfig(d Deps) *GetContactBlockConfig { return &GetContactBlockConfig{d: d} }

// Run returns the config.
func (u *GetContactBlockConfig) Run() ContactBlockConfig {
	return ContactBlockConfig{Pepper: u.d.Pepper, PepperVersion: model.PepperVersion, MaxHashes: model.MaxHashes}
}
