package http

// SafetyOKOutput is the body of blockUser and reportUser.
type SafetyOKOutput struct {
	OK bool `json:"ok"`
}
