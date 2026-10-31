// Package templates renders the email templates of packages/email and sends them. The HTML, text
// and subject files in gen/ are written by `pnpm --filter @repo/email export:go` (gitignored); the
// package embeds the folder, so `go build` works when it is empty and sending then fails with
// ErrNotGenerated. A caller sends a mail with only Mailer.Send(ctx, template, to, data).
package templates

import (
	"bytes"
	"context"
	"embed"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"html/template"
	"io/fs"
	"strings"
	ttemplate "text/template"

	"api/component/mailer"
)

//go:embed all:gen
var genFS embed.FS

// Errors of the renderer.
var (
	// ErrNotGenerated means gen/ holds no templates: run `pnpm --filter @repo/email export:go`.
	ErrNotGenerated = errors.New("mail templates not generated: run `pnpm --filter @repo/email export:go`")
	// ErrUnknownTemplate means no template has that name.
	ErrUnknownTemplate = errors.New("unknown mail template")
)

// Data is the values of a template: the keys of its props in packages/email (`code`, `locale`, ...).
type Data map[string]any

// Rendered is a mail ready to hand to a mailer.
type Rendered struct {
	Subject string
	HTML    string
	Text    string
}

type entry struct {
	Dir  string   `json:"dir"`
	Dims []string `json:"dims"`
	Keys []string `json:"keys"`
}

// Renderer renders templates by name and data.
type Renderer struct {
	fs       fs.FS
	manifest map[string]entry
}

// NewRenderer reads the embedded templates.
func NewRenderer() *Renderer { return newRenderer(mustSub(genFS, "gen")) }

func mustSub(f fs.FS, dir string) fs.FS {
	s, err := fs.Sub(f, dir)
	if err != nil {
		panic(err)
	}
	return s
}

func newRenderer(f fs.FS) *Renderer {
	r := &Renderer{fs: f, manifest: map[string]entry{}}
	if raw, err := fs.ReadFile(f, "manifest.json"); err == nil {
		_ = json.Unmarshal(raw, &r.manifest)
	}
	return r
}

// Has reports whether the template exists.
func (r *Renderer) Has(name string) bool {
	_, ok := r.manifest[name]
	return ok
}

var funcs = map[string]any{
	// esc escapes a value for HTML text and attributes (line breaks become <br>); template.HTML
	// passes as is.
	"esc": func(v any) string {
		if h, ok := v.(template.HTML); ok {
			return string(h)
		}
		if v == nil {
			return ""
		}
		return strings.ReplaceAll(html.EscapeString(strings.ReplaceAll(fmt.Sprint(v), "\r\n", "\n")), "\n", "<br>")
	},
}

// variant is the file stem for data: the values of the template's dims joined by "_".
func (e entry) variant(data Data) string {
	parts := make([]string, 0, len(e.Dims))
	for _, d := range e.Dims {
		v := fmt.Sprint(data[d])
		switch {
		case d == "locale" && v != "vi":
			v = "en"
		case d == "cta":
			v = "0"
			if str(data["ctaLabel"]) != "" && str(data["ctaUrl"]) != "" {
				v = "1"
			}
		}
		parts = append(parts, v)
	}
	if len(parts) == 0 {
		return "default"
	}
	return strings.Join(parts, "_")
}

func str(v any) string {
	if v == nil {
		return ""
	}
	return fmt.Sprint(v)
}

// Render fills the template. Keys the caller leaves out render empty.
func (r *Renderer) Render(name string, data Data) (Rendered, error) {
	e, ok := r.manifest[name]
	if !ok {
		if len(r.manifest) == 0 {
			return Rendered{}, ErrNotGenerated
		}
		return Rendered{}, fmt.Errorf("%w: %s", ErrUnknownTemplate, name)
	}
	vals := Data{}
	for _, k := range e.Keys {
		vals[k] = ""
	}
	for k, v := range data {
		vals[k] = v
	}
	stem := e.Dir + "/" + e.variant(data)
	html, err := r.exec(stem+".html", vals)
	if err != nil {
		return Rendered{}, err
	}
	text, err := r.exec(stem+".txt", vals)
	if err != nil {
		return Rendered{}, err
	}
	subject, err := r.exec(stem+"_subject.txt", vals)
	if err != nil {
		return Rendered{}, err
	}
	return Rendered{Subject: strings.TrimSpace(subject), HTML: html, Text: text}, nil
}

func (r *Renderer) exec(file string, vals Data) (string, error) {
	raw, err := fs.ReadFile(r.fs, file)
	if err != nil {
		return "", fmt.Errorf("mail template file %s: %w", file, err)
	}
	t, err := ttemplate.New(file).Funcs(funcs).Option("missingkey=zero").Parse(string(raw))
	if err != nil {
		return "", fmt.Errorf("mail template %s: %w", file, err)
	}
	var buf bytes.Buffer
	if err := t.Execute(&buf, vals); err != nil {
		return "", fmt.Errorf("mail template %s: %w", file, err)
	}
	return buf.String(), nil
}

// Mailer renders a template and sends it through a mailer.Mailer.
type Mailer struct {
	renderer *Renderer
	mailer   mailer.Mailer
}

// New returns a templated mailer over m.
func New(m mailer.Mailer) *Mailer { return &Mailer{renderer: NewRenderer(), mailer: m} }

// Renderer is the renderer, for previews.
func (m *Mailer) Renderer() *Renderer { return m.renderer }

// Option changes one message.
type Option func(*mailer.Message)

// From sets the sender (e.g. MARKETING_MAIL_FROM).
func From(from string) Option { return func(msg *mailer.Message) { msg.From = from } }

// Header adds a header.
func Header(k, v string) Option {
	return func(msg *mailer.Message) {
		if msg.Headers == nil {
			msg.Headers = map[string]string{}
		}
		msg.Headers[k] = v
	}
}

// Send renders template with data and sends it to one address.
func (m *Mailer) Send(ctx context.Context, template, to string, data Data, opts ...Option) error {
	r, err := m.renderer.Render(template, data)
	if err != nil {
		return err
	}
	msg := mailer.Message{To: []string{to}, Subject: r.Subject, HTML: r.HTML, Text: r.Text}
	for _, o := range opts {
		o(&msg)
	}
	return m.mailer.Send(ctx, msg)
}
