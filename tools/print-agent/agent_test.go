package main

import (
	"context"
	"encoding/json"
	"errors"
	"image"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"printagent/ptouch"
)

type fakePrinter struct {
	statusErr, printErr error
	tape                int
	printed             int
}

func (f *fakePrinter) Status(context.Context) (ptouch.Status, error) {
	if f.statusErr != nil {
		return ptouch.Status{}, f.statusErr
	}
	return ptouch.Status{Model: ptouch.ModelPTE550W, MediaWidth: f.tape, MediaType: 1}, nil
}

func (f *fakePrinter) Print(ctx context.Context, l []image.Image, _ int) (ptouch.Result, error) {
	st, _ := f.Status(ctx)
	if f.printErr != nil {
		return ptouch.Result{Status: st}, f.printErr
	}
	f.printed += len(l)
	return ptouch.Result{Status: st, Confirmed: true}, nil
}

var testJobs = []Job{
	{ID: 1, Code: "A107", Caption: "Multímetro", URL: "https://portospaceteam.pt/inventory/A107"},
	{ID: 2, Text: "Não tocar\nMotor", QR: "https://example.com/Aa"},
	{ID: 3, Text: ""}, // nothing to print
}

func TestPrint(t *testing.T) {
	for _, tc := range []struct {
		name string
		p    fakePrinter
		want []string // error (substring) per job id
	}{
		{"12 mm", fakePrinter{tape: 12}, []string{"", "", "precisa de texto"}},
		{"24 mm", fakePrinter{tape: 24}, []string{"", "", "precisa de texto"}},
		{"wrong tape", fakePrinter{tape: 18}, []string{"18 mm", "18 mm", "18 mm"}},
		{"unplugged", fakePrinter{statusErr: &os.PathError{Op: "open", Path: "/dev/usb/lp0", Err: os.ErrNotExist}}, []string{"USB", "USB", "USB"}},
		{"fails half way", fakePrinter{tape: 12, printErr: errors.New("tampa aberta")}, []string{"tampa aberta", "tampa aberta", "precisa de texto"}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			a := &Agent{Printer: &tc.p, Flip: true}
			res, _ := a.print(context.Background(), testJobs)
			if len(res) != len(testJobs) {
				t.Fatalf("%d results, want %d", len(res), len(testJobs))
			}
			for _, r := range res {
				want := tc.want[r.ID-1]
				if (want == "") != (r.Error == "") || !strings.Contains(r.Error, want) {
					t.Errorf("job %d: error %q, want %q", r.ID, r.Error, want)
				}
			}
		})
	}
}

// The results of a print must reach the site even if it is down for a while.
func TestRunKeepsResults(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	var reports []Report
	n := 0
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer k" || r.URL.Path != "/api/inventory/print-agent" {
			t.Errorf("bad request: %s %q", r.URL.Path, r.Header.Get("Authorization"))
		}
		n++
		var rep Report
		if err := json.NewDecoder(r.Body).Decode(&rep); err != nil {
			t.Error(err)
		}
		reports = append(reports, rep)
		switch n {
		case 1:
			_ = json.NewEncoder(w).Encode(Reply{Jobs: testJobs[:2], Poll: 2})
		case 2:
			w.WriteHeader(http.StatusBadGateway)
		default:
			_ = json.NewEncoder(w).Encode(Reply{Poll: 2})
			cancel()
		}
	}))
	defer srv.Close()
	site, err := NewSite(srv.URL, "k")
	if err != nil {
		t.Fatal(err)
	}
	p := &fakePrinter{tape: 12}
	if err := (&Agent{Site: site, Printer: p}).Run(ctx); !errors.Is(err, context.Canceled) {
		t.Fatalf("Run: %v", err)
	}
	if p.printed != 2 {
		t.Errorf("printed %d labels, want 2", p.printed)
	}
	if len(reports) != 3 || !reports[0].Started || reports[1].Started || len(reports[1].Results) != 2 || len(reports[2].Results) != 2 {
		t.Errorf("unexpected reports: %+v", reports)
	}
}

func TestNewSite(t *testing.T) {
	for base, ok := range map[string]bool{
		"https://portospaceteam.pt/": true, "http://localhost:3000": true,
		"http://portospaceteam.pt": false, "portospaceteam.pt": false, "": false,
	} {
		if _, err := NewSite(base, "k"); (err == nil) != ok {
			t.Errorf("NewSite(%q): %v", base, err)
		}
	}
	if _, err := NewSite("https://portospaceteam.pt", ""); err == nil {
		t.Error("empty key accepted")
	}
}
