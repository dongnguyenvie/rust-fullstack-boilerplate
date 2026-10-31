package biz

import (
	"slices"
	"strconv"
	"strings"

	"github.com/nyaruka/phonenumbers"

	"api/module/auth/model"
	"api/module/auth/port"
)

// ParsePhone reads what the client typed (ACC-150, ACC-151).
type ParsePhone struct{ d Deps }

// NewParsePhone returns the use case.
func NewParsePhone(d Deps) *ParsePhone { return &ParsePhone{d: d} }

// Run parses raw; country is the picked country, used when the text has no `+`.
func (u *ParsePhone) Run(raw, country string) (port.ParsedPhone, error) {
	num, err := phonenumbers.Parse(strings.TrimSpace(raw), strings.ToUpper(country))
	if err != nil || !phonenumbers.IsValidNumber(num) {
		return port.ParsedPhone{}, model.ErrInvalidPhone
	}
	region := phonenumbers.GetRegionCodeForNumber(num)
	if region == "" || region == "ZZ" {
		return port.ParsedPhone{}, model.ErrInvalidPhone
	}
	if !slices.Contains(allowedCountries(u.d.Settings), region) {
		return port.ParsedPhone{}, model.ErrPhoneCountryNotAllowed
	}
	national := strconv.FormatUint(num.GetNationalNumber(), 10)
	return port.ParsedPhone{
		E164:    phonenumbers.Format(num, phonenumbers.E164),
		Country: region,
		Prefix:  strconv.Itoa(int(num.GetCountryCode())) + national[:min(4, len(national))],
	}, nil
}
