package main

import (
	"context"
	"encoding/json"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/PaulRychkov/task-planner/backend/device"
)

func freeAddr(t *testing.T) string {
	t.Helper()
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = ln.Close() }()
	return ln.Addr().String()
}

func startCore(t *testing.T, dir, server string) (*localCore, string) {
	t.Helper()
	core := &localCore{dir: dir, addr: freeAddr(t), server: device.Server{URL: server, Token: "secret", Every: 200 * time.Millisecond}}
	core.run(context.Background())
	t.Cleanup(core.close)
	url := "http://" + core.addr
	for deadline := time.Now().Add(10 * time.Second); ; time.Sleep(50 * time.Millisecond) {
		resp, err := http.Get(url + "/healthz")
		if err == nil {
			_ = resp.Body.Close()
			return core, url
		}
		if time.Now().After(deadline) {
			t.Fatal(err)
		}
	}
}

func send(t *testing.T, method, url, body string, out any) {
	t.Helper()
	req, err := http.NewRequest(method, url, strings.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Content-Type", "application/json")
	client := http.Client{Timeout: 2 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode >= 300 {
		t.Fatalf("%s %s: status %d", method, url, resp.StatusCode)
	}
	if out != nil {
		if err := json.NewDecoder(resp.Body).Decode(out); err != nil {
			t.Fatal(err)
		}
	}
}

func titles(t *testing.T, url string) []string {
	t.Helper()
	var tasks []struct {
		Title string `json:"title"`
	}
	send(t, http.MethodGet, url+"/api/v1/tasks", "", &tasks)
	out := make([]string, 0, len(tasks))
	for _, task := range tasks {
		out = append(out, task.Title)
	}
	return out
}

func waitTitle(t *testing.T, url, title string) {
	t.Helper()
	for deadline := time.Now().Add(10 * time.Second); ; time.Sleep(50 * time.Millisecond) {
		if strings.Contains(strings.Join(titles(t, url), "|"), title) {
			return
		}
		if time.Now().After(deadline) {
			t.Fatalf("%q has not come: %v", title, titles(t, url))
		}
	}
}

const newTask = `{"title":"%s","recurrence_kind":"once","start_date":"2026-12-24"}`

func TestTheAppWorksWhileTheServerIsAwayAndCatchesUp(t *testing.T) {
	_, hub := startCore(t, t.TempDir(), "")
	var reachable atomic.Bool
	link := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !reachable.Load() {
			panic(http.ErrAbortHandler)
		}
		req, err := http.NewRequestWithContext(r.Context(), r.Method, hub+r.URL.RequestURI(), r.Body)
		if err != nil {
			t.Error(err)
			return
		}
		req.Header = r.Header
		resp, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Error(err)
			return
		}
		defer func() { _ = resp.Body.Close() }()
		w.WriteHeader(resp.StatusCode)
		var body json.RawMessage
		if json.NewDecoder(resp.Body).Decode(&body) == nil {
			_, _ = w.Write(body)
		}
	}))
	t.Cleanup(link.Close)

	dir := t.TempDir()
	first, url := startCore(t, dir, link.URL)
	started := time.Now()
	send(t, http.MethodPost, url+"/api/v1/tasks", strings.Replace(newTask, "%s", "Позвонить", 1), nil)
	if took := time.Since(started); took > time.Second {
		t.Errorf("saving without the server took %s", took)
	}
	waitTitle(t, url, "Позвонить")
	if got := titles(t, hub); len(got) != 0 {
		t.Fatalf("the server already has %v", got)
	}
	first.close()

	reachable.Store(true)
	_, url = startCore(t, dir, link.URL)
	waitTitle(t, hub, "Позвонить")
	send(t, http.MethodPost, hub+"/api/v1/tasks", strings.Replace(newTask, "%s", "Прийти на созвон", 1), nil)
	waitTitle(t, url, "Прийти на созвон")
}
