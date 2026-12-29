// Print-agent runs on the PC that has the label printer. It asks the site for
// queued labels every few seconds, prints them over USB and reports back.
// It only makes outgoing HTTPS requests: no port has to be opened.
package main

import (
	"context"
	"errors"
	"log/slog"
	"os"
	"os/signal"
	"syscall"
	"time"

	"printagent/ptouch"
)

func main() {
	if err := run(); err != nil {
		slog.Error("a terminar", "err", err)
		os.Exit(1)
	}
}

func run() error {
	site, err := NewSite(os.Getenv("PST_URL"), os.Getenv("PST_PRINT_KEY"))
	if err != nil {
		return err
	}
	var p Printer
	if dir := os.Getenv("PRINT_DIR"); dir != "" {
		p = FilePrinter{Dir: dir}
		slog.Info("modo de teste: as etiquetas são guardadas como imagens", "pasta", dir)
	} else {
		dev := os.Getenv("PRINTER_DEVICE")
		if dev == "" {
			dev = "/dev/usb/lp0"
		}
		p = &ptouch.Printer{Dial: ptouch.USB(dev)}
		slog.Info("a usar a máquina de etiquetas", "dispositivo", dev)
	}
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	a := &Agent{Site: site, Printer: p, Flip: os.Getenv("PRINT_FLIP") == "true"}
	if err := a.Run(ctx); !errors.Is(err, context.Canceled) {
		return err
	}
	return nil
}

// sleep waits for d or until ctx is cancelled.
func sleep(ctx context.Context, d time.Duration) error {
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-time.After(d):
		return nil
	}
}
