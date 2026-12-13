package main

import "testing"

func TestLaunches(t *testing.T) {
	cases := []struct {
		name              string
		args              []string
		stopped           bool
		redundant, hidden bool
	}{
		{"the user opens the app after a full exit", nil, true, false, false},
		{"keep-alive after a crash", []string{argKeepAlive}, false, false, true},
		{"keep-alive after a full exit", []string{argKeepAlive}, true, true, true},
		{"login", []string{argLogin}, false, false, false},
		{"login after a full exit", []string{argLogin}, true, true, false},
		{"exit", []string{argExit}, true, false, true},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			l := parseLaunch(c.args)
			if l.redundant(c.stopped) != c.redundant || l.hidden() != c.hidden {
				t.Fatalf("%+v", l)
			}
		})
	}
}

func TestLifecycleIsKept(t *testing.T) {
	dir := t.TempDir()
	l := openLifecycle(dir)
	if !l.restores() || l.stopped() {
		t.Fatal("a fresh profile restores itself")
	}
	if err := l.setRestores(false); err != nil {
		t.Fatal(err)
	}
	if err := l.markStopped(true); err != nil {
		t.Fatal(err)
	}
	if again := openLifecycle(dir); again.restores() || !again.stopped() {
		t.Fatal("the choice is lost after a restart")
	}
	for range 2 {
		if err := l.markStopped(false); err != nil {
			t.Fatal(err)
		}
	}
	if l.stopped() {
		t.Fatal("opening the app must clear the mark")
	}
}
