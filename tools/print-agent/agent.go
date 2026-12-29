package main

import (
	"context"
	"errors"
	"fmt"
	"image"
	"image/png"
	"log/slog"
	"os"
	"path/filepath"
	"time"

	"printagent/labels"
	"printagent/ptouch"
)

const (
	minPoll  = 2 * time.Second
	maxPoll  = 5 * time.Minute
	maxRetry = time.Minute
)

// Printer is implemented by *ptouch.Printer and FilePrinter.
type Printer interface {
	Status(ctx context.Context) (ptouch.Status, error)
	Print(ctx context.Context, labels []image.Image, wantTapeMM int) (ptouch.Result, error)
}

// Agent moves labels from the site's queue to the printer.
type Agent struct {
	Site    *Site
	Printer Printer
	Flip    bool // turn labels upside down
}

// Run works until ctx is cancelled.
func (a *Agent) Run(ctx context.Context) error {
	state := a.check(ctx)
	next := Report{Started: true, Printer: &state}
	failures := 0
	for {
		reply, err := a.Site.Sync(ctx, next)
		if ctx.Err() != nil {
			return ctx.Err()
		}
		if err != nil {
			// The report is kept, so no result is lost while the site or the
			// network is down.
			failures++
			wait := min(time.Duration(failures)*5*time.Second, maxRetry)
			if errors.Is(err, errKey) {
				wait = maxRetry
			}
			slog.Warn("sem ligação ao site", "err", err, "nova_tentativa", wait)
			if err := sleep(ctx, wait); err != nil {
				return err
			}
			continue
		}
		if failures > 0 || next.Started {
			slog.Info("ligado ao site")
		}
		failures = 0
		next = Report{}
		if len(reply.Jobs) > 0 {
			// Finish what was started even if asked to stop.
			results, st := a.print(context.WithoutCancel(ctx), reply.Jobs)
			next = Report{Results: results, Printer: &st}
			if ctx.Err() != nil {
				_, _ = a.Site.Sync(context.WithoutCancel(ctx), next)
				return ctx.Err()
			}
			continue
		}
		poll := min(max(time.Duration(reply.Poll)*time.Second, minPoll), maxPoll)
		if err := sleep(ctx, poll); err != nil {
			return err
		}
	}
}

func (a *Agent) check(ctx context.Context) PrinterState {
	st, err := a.Printer.Status(ctx)
	if err == nil {
		err = st.Err()
	}
	return stateOf(st, err)
}

// print prints jobs as one strip, because every print job wastes ~24.5 mm of
// tape feeding to the cutter but labels within a job do not.
func (a *Agent) print(ctx context.Context, jobs []Job) ([]JobResult, PrinterState) {
	results := make([]JobResult, 0, len(jobs))
	fail := func(jobs []Job, err error) {
		for _, j := range jobs {
			results = append(results, JobResult{ID: j.ID, Error: message(err)})
		}
	}

	// Lay the labels out for the tape that is loaded now.
	st, err := a.Printer.Status(ctx)
	if err == nil {
		err = st.Err()
	}
	var tape labels.Tape
	if err == nil {
		tape, err = labels.TapeFor(st.MediaWidth)
	}
	if err != nil {
		slog.Warn("não foi possível imprimir", "etiquetas", len(jobs), "err", err)
		fail(jobs, err)
		return results, stateOf(st, err)
	}

	var imgs []image.Image
	var ok []Job
	for _, j := range jobs {
		img, err := render(j, tape)
		if err != nil {
			slog.Warn("etiqueta inválida", "id", j.ID, "err", err)
			fail([]Job{j}, err)
			continue
		}
		if a.Flip {
			img = rotate180(img)
		}
		imgs = append(imgs, img)
		ok = append(ok, j)
	}
	if len(ok) == 0 {
		return results, stateOf(st, nil)
	}

	// Print checks the tape again, in case it was changed in between.
	res, err := a.Printer.Print(ctx, imgs, tape.MM)
	if res.Status.Model != 0 {
		st = res.Status
	}
	if err != nil {
		slog.Warn("a impressão falhou", "etiquetas", len(ok), "err", err)
		fail(ok, err)
		return results, stateOf(st, err)
	}
	slog.Info("etiquetas impressas", "quantas", len(ok), "confirmado", res.Confirmed)
	for _, j := range ok {
		results = append(results, JobResult{ID: j.ID})
	}
	return results, stateOf(st, nil)
}

func render(j Job, t labels.Tape) (*image.Gray, error) {
	if j.Code == "" {
		return labels.RenderText(labels.Text{Lines: labels.TextLines(j.Text), QR: j.QR}, t)
	}
	return labels.Render(labels.Spec{Code: j.Code, Caption: j.Caption, Symbology: labels.QR, URL: j.URL}, t)
}

func rotate180(img *image.Gray) *image.Gray {
	b := img.Bounds()
	out := image.NewGray(b)
	for y := 0; y < b.Dy(); y++ {
		for x := 0; x < b.Dx(); x++ {
			out.Pix[(b.Dy()-1-y)*out.Stride+(b.Dx()-1-x)] = img.Pix[y*img.Stride+x]
		}
	}
	return out
}

func stateOf(st ptouch.Status, err error) PrinterState {
	var s PrinterState
	if st.Model != 0 {
		s.Model, s.TapeMM = st.ModelName(), st.MediaWidth
	}
	if err != nil {
		s.Error = message(err)
	}
	return s
}

// message puts the most common device errors in words people can act on.
func message(err error) string {
	switch {
	case errors.Is(err, os.ErrNotExist):
		return "a máquina não está ligada ao PC por USB, ou está desligada"
	case errors.Is(err, os.ErrPermission):
		return "o PC não tem permissão para usar a máquina (grupo lp)"
	}
	return err.Error()
}

// fileTapeMM is the tape FilePrinter pretends to have loaded.
const fileTapeMM = 12

// FilePrinter writes labels as PNG previews to a directory, to try the agent
// without a printer.
type FilePrinter struct{ Dir string }

// Status pretends there is a printer with 12 mm tape.
func (f FilePrinter) Status(context.Context) (ptouch.Status, error) {
	return ptouch.Status{Model: ptouch.ModelPTE550W, MediaWidth: fileTapeMM, MediaType: 0x01}, nil
}

// Print writes one PNG per label.
func (f FilePrinter) Print(_ context.Context, imgs []image.Image, tapeMM int) (ptouch.Result, error) {
	tape, err := labels.TapeFor(tapeMM)
	if err != nil {
		return ptouch.Result{}, err
	}
	if err := os.MkdirAll(f.Dir, 0o755); err != nil {
		return ptouch.Result{}, err
	}
	stamp := time.Now().Format("20060102-150405.000")
	for i, img := range imgs {
		out, err := os.Create(filepath.Join(f.Dir, fmt.Sprintf("%s-%02d.png", stamp, i)))
		if err != nil {
			return ptouch.Result{}, err
		}
		err = png.Encode(out, labels.Preview(img, tape))
		if cerr := out.Close(); err == nil {
			err = cerr
		}
		if err != nil {
			return ptouch.Result{}, err
		}
	}
	st, _ := f.Status(context.Background())
	return ptouch.Result{Status: st, Confirmed: true}, nil
}
