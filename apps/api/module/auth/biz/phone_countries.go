package biz

import (
	"strconv"

	"github.com/nyaruka/phonenumbers"
)

// PhoneCountry is a country the phone pickers offer (ACC-151).
type PhoneCountry struct {
	Code string
	// DialCode is the calling code without `+`, e.g. `84`.
	DialCode string
}

// PhoneCountries lists SMS_ALLOWED_COUNTRIES with their calling codes.
type PhoneCountries struct{ d Deps }

// NewPhoneCountries returns the use case.
func NewPhoneCountries(d Deps) *PhoneCountries { return &PhoneCountries{d: d} }

// Run lists the countries.
func (u *PhoneCountries) Run() []PhoneCountry {
	countries := allowedCountries(u.d.Settings)
	out := make([]PhoneCountry, 0, len(countries))
	for _, code := range countries {
		out = append(out, PhoneCountry{Code: code, DialCode: strconv.Itoa(phonenumbers.GetCountryCodeForRegion(code))})
	}
	return out
}

func allowedCountries(s Settings) []string {
	if len(s.AllowedCountries) == 0 {
		return []string{"VN"}
	}
	return s.AllowedCountries
}
