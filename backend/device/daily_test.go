package device

import (
	"context"
	"sync"
	"testing"
	"time"
)

func TestDailyJobsRunAfterThePhoneSleptThroughMidnight(t *testing.T) {
	var mu sync.Mutex
	now := time.Date(2026, 7, 6, 23, 0, 0, 0, time.UTC)
	set := func(at time.Time) {
		mu.Lock()
		defer mu.Unlock()
		now = at
	}
	ran := make(chan struct{}, 10)
	ctx, stop := context.WithCancel(context.Background())
	defer stop()
	go everyNewDay(ctx, 2*time.Millisecond, func() time.Time {
		mu.Lock()
		defer mu.Unlock()
		return now
	}, func() { ran <- struct{}{} })

	quiet := func(step string) {
		t.Helper()
		select {
		case <-ran:
			t.Fatalf("the jobs ran %s", step)
		case <-time.After(30 * time.Millisecond):
		}
	}
	once := func(step string) {
		t.Helper()
		select {
		case <-ran:
		case <-time.After(2 * time.Second):
			t.Fatalf("the jobs did not run %s", step)
		}
		quiet("twice " + step)
	}

	quiet("before midnight")
	set(time.Date(2026, 7, 7, 0, 2, 0, 0, time.UTC))
	quiet("before five past midnight")
	set(time.Date(2026, 7, 7, 7, 30, 0, 0, time.UTC))
	once("after a night asleep")
	set(time.Date(2026, 7, 10, 9, 0, 0, 0, time.UTC))
	once("after three days asleep")
}
