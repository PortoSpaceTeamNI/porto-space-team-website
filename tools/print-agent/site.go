package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

// Job is one label to print: a code of the inventory, or free text.
type Job struct {
	ID      int64  `json:"id"`
	Code    string `json:"code"`    // "A107"; empty for free text
	Caption string `json:"caption"` // small text next to the code
	URL     string `json:"url"`     // what the QR opens
	Text    string `json:"text"`    // free text, one line per "\n"
	QR      string `json:"qr"`      // QR content of a free-text label
}

// JobResult tells the site how a job went; an empty Error means it printed.
type JobResult struct {
	ID    int64  `json:"id"`
	Error string `json:"error"`
}

// PrinterState is what the site shows about the printer.
type PrinterState struct {
	Model  string `json:"model"`
	TapeMM int    `json:"tapeMm"`
	Error  string `json:"error"`
}

// Report is what the agent sends on every request.
type Report struct {
	// Started asks the site to queue again the labels that were being printed
	// when the agent last stopped.
	Started bool          `json:"started,omitempty"`
	Results []JobResult   `json:"results,omitempty"`
	Printer *PrinterState `json:"printer,omitempty"`
}

// Reply is what the site answers.
type Reply struct {
	Jobs []Job `json:"jobs"`
	Poll int   `json:"poll"` // seconds until the next request
}

// errKey means the site refused the key.
var errKey = errors.New("o site recusou a chave (PST_PRINT_KEY)")

// Site talks to the print API of the website.
type Site struct {
	endpoint, key string
	client        *http.Client
}

// NewSite checks the settings. Plain HTTP is only accepted on this machine,
// so the key never crosses a network in the clear.
func NewSite(base, key string) (*Site, error) {
	if base == "" || key == "" {
		return nil, errors.New("faltam PST_URL e PST_PRINT_KEY (ver .env.example)")
	}
	u, err := url.Parse(strings.TrimRight(base, "/"))
	if err != nil || u.Host == "" {
		return nil, fmt.Errorf("PST_URL inválido: %q", base)
	}
	local := u.Hostname() == "localhost" || u.Hostname() == "127.0.0.1"
	if u.Scheme != "https" && !(u.Scheme == "http" && local) {
		return nil, errors.New("PST_URL tem de começar por https://")
	}
	return &Site{
		endpoint: u.String() + "/api/inventory/print-agent",
		key:      key,
		client:   &http.Client{Timeout: 30 * time.Second},
	}, nil
}

// Sync sends the report and returns the labels to print now.
func (s *Site) Sync(ctx context.Context, r Report) (Reply, error) {
	body, err := json.Marshal(r)
	if err != nil {
		return Reply{}, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, s.endpoint, bytes.NewReader(body))
	if err != nil {
		return Reply{}, err
	}
	req.Header.Set("Authorization", "Bearer "+s.key)
	req.Header.Set("Content-Type", "application/json")
	res, err := s.client.Do(req)
	if err != nil {
		return Reply{}, err
	}
	defer res.Body.Close()
	if res.StatusCode == http.StatusUnauthorized {
		return Reply{}, errKey
	}
	if res.StatusCode != http.StatusOK {
		return Reply{}, fmt.Errorf("o site respondeu %s", res.Status)
	}
	var out Reply
	if err := json.NewDecoder(io.LimitReader(res.Body, 1<<20)).Decode(&out); err != nil {
		return Reply{}, fmt.Errorf("resposta inesperada do site: %w", err)
	}
	return out, nil
}
