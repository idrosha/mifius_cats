// apkhost — single-process local HUD + battle + stub APIs for Android APK.
// PvE uses real battle/devapi sim; PvP MM is client bot-stub only (D-057).
// Not a production edge; cleartext loopback inside the APK WebView.
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/idrosha/mir_games/battle/internal/content"
	"github.com/idrosha/mir_games/battle/internal/mode"
	"github.com/idrosha/mir_games/battle/internal/replay"
	"github.com/idrosha/mir_games/battle/internal/sim"
	"github.com/idrosha/mir_games/battle/internal/statediff"
)

const defaultPvPTurnSec = 30

func main() {
	addr := flag.String("addr", "127.0.0.1:18765", "listen (APK loopback)")
	wwwDir := flag.String("www", "", "path to web-hud public/")
	contentDir := flag.String("content", "", "path to content/")
	fixturesDir := flag.String("fixtures", "", "path to starter/mvp/liveops JSON fixtures")
	flag.Parse()

	www := mustDir(*wwwDir, "www")
	root := mustDir(*contentDir, "content")
	fix := mustDir(*fixturesDir, "fixtures")

	cat, err := content.LoadCatalog(root)
	if err != nil {
		log.Fatalf("content: %v", err)
	}

	s := &server{
		cat:         cat,
		battles:     map[string]*sim.Battle{},
		byMatchID:   map[string]string{},
		store:       replay.NewStore(),
		userID:      "local_smoke",
		fixtures:    fix,
		www:         www,
		contentRoot: root,
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/healthz", s.healthzHUD)
	mux.HandleFunc("/api/battle/healthz", s.healthz)
	mux.HandleFunc("/api/battle/v1/CreatePvE", s.createPvE)
	mux.HandleFunc("/api/battle/v1/CreatePvP", s.createPvP)
	mux.HandleFunc("/api/battle/v1/GetBattle", s.getBattle)
	mux.HandleFunc("/api/battle/v1/SubmitAction", s.submitAction)
	mux.HandleFunc("/api/battle/v1/ListReplays", s.listReplays)
	mux.HandleFunc("/api/battle/v1/GetReplay", s.getReplay)
	mux.HandleFunc("/api/liveops/", s.liveops)
	mux.HandleFunc("/api/dev/", s.devStub)
	mux.HandleFunc("/", s.static)

	log.Printf("mythfel-apkhost listening on http://%s www=%s content=%s fixtures=%s", *addr, www, root, fix)
	log.Fatal(http.ListenAndServe(*addr, withCORS(mux)))
}

func mustDir(v, label string) string {
	if v == "" {
		log.Fatalf("-%s required", label)
	}
	st, err := os.Stat(v)
	if err != nil || !st.IsDir() {
		log.Fatalf("%s: %v", label, err)
	}
	abs, _ := filepath.Abs(v)
	return abs
}

func withCORS(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, X-Client-Region, X-LiveOps-Signature, Accept")
		w.Header().Set("Access-Control-Allow-Methods", "GET,POST,HEAD,OPTIONS")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

type server struct {
	cat         *content.Catalog
	mu          sync.Mutex
	battles     map[string]*sim.Battle
	byMatchID   map[string]string
	store       *replay.Store
	userID      string
	seq         atomic.Uint64
	fixtures    string
	www         string
	contentRoot string
}

type createPvEReq struct {
	StageID    string          `json:"stageId"`
	Team       []string        `json:"team"`
	Potions    []string        `json:"potions"`
	Seed       int64           `json:"seed"`
	AutoPlay   bool            `json:"autoPlay"`
	CarryAlive []bool          `json:"carryAlive"`
	TeamGear   []sim.GearBonus `json:"teamGear"`
	Lanes      []int           `json:"lanes"`
}

type createPvPReq struct {
	MatchID      string          `json:"matchId"`
	Team1        []string        `json:"team1"`
	Team2        []string        `json:"team2"`
	Seed         int64           `json:"seed"`
	AutoPlay     bool            `json:"autoPlay"`
	TeamGear1    []sim.GearBonus `json:"teamGear1"`
	TeamGear2    []sim.GearBonus `json:"teamGear2"`
	HumanP2      bool            `json:"humanP2"`
	TurnTimerSec int             `json:"turnTimerSec"`
	Seat         *int            `json:"seat"`
	Lanes1       []int           `json:"lanes1"`
	Lanes2       []int           `json:"lanes2"`
}

type submitReq struct {
	BattleID string     `json:"battleId"`
	Seat     *int       `json:"seat"`
	Action   sim.Action `json:"action"`
}

func (s *server) healthzHUD(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "service": "mythfel-apkhost", "mode": "local_stub"})
}

func (s *server) healthz(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "service": "mythfel-battle-devapi", "apkhost": true})
}

func (s *server) static(w http.ResponseWriter, r *http.Request) {
	if strings.HasPrefix(r.URL.Path, "/api/") {
		http.NotFound(w, r)
		return
	}
	path := r.URL.Path
	if path == "/" || path == "" {
		q := r.URL.Query()
		if q.Get("apk_local") != "1" || q.Get("mvp_beta") != "1" {
			q.Set("apk_local", "1")
			q.Set("mvp_beta", "1")
			http.Redirect(w, r, "/?"+q.Encode(), http.StatusFound)
			return
		}
		http.ServeFile(w, r, filepath.Join(s.www, "index.html"))
		return
	}
	// HUD boot: web-hud server.mjs maps /loc.json → content/i18n/ru_en.json
	if path == "/loc.json" {
		loc := filepath.Join(s.contentRoot, "i18n", "ru_en.json")
		if _, err := os.Stat(loc); err != nil {
			loc = filepath.Join(s.www, "loc.json")
		}
		http.ServeFile(w, r, loc)
		return
	}
	fs := http.FileServer(http.Dir(s.www))
	fs.ServeHTTP(w, r)
}

func (s *server) liveops(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		http.Error(w, "GET only", http.StatusMethodNotAllowed)
		return
	}
	p := filepath.Join(s.fixtures, "liveops.json")
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("X-LiveOps-Version", "apk-local")
	w.Header().Set("X-LiveOps-Signature", "stub")
	http.ServeFile(w, r, p)
}

func (s *server) devStub(w http.ResponseWriter, r *http.Request) {
	path := r.URL.Path
	switch {
	case path == "/api/dev/starter" && (r.Method == http.MethodPost || r.Method == http.MethodGet):
		s.serveFixture(w, "starter.json")
		return
	case path == "/api/dev/mvp/state" && r.Method == http.MethodGet:
		s.serveFixture(w, "mvp-state.json")
		return
	case path == "/api/dev/gear" || path == "/api/dev/breeding" || path == "/api/dev/collection":
		writeJSON(w, http.StatusOK, map[string]any{"ok": true, "stub": true, "items": []any{}, "apkLocal": true})
		return
	case strings.HasPrefix(path, "/api/dev/pvp/mm"):
		// Human MM disabled in APK local stub — client uses bot MM.
		writeJSON(w, http.StatusOK, map[string]any{"ok": true, "status": "disabled", "stub": true, "reason": "apk_local_bots_only"})
		return
	case r.Method == http.MethodGet || r.Method == http.MethodHead:
		writeJSON(w, http.StatusOK, map[string]any{"ok": true, "stub": true, "apkLocal": true, "path": path})
		return
	case r.Method == http.MethodPost:
		_, _ = io.Copy(io.Discard, r.Body)
		writeJSON(w, http.StatusOK, map[string]any{"ok": true, "stub": true, "apkLocal": true, "path": path})
		return
	default:
		http.Error(w, "method", http.StatusMethodNotAllowed)
	}
}

func (s *server) serveFixture(w http.ResponseWriter, name string) {
	b, err := os.ReadFile(filepath.Join(s.fixtures, name))
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(b)
}

func (s *server) createPvE(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "POST only", http.StatusMethodNotAllowed)
		return
	}
	var req createPvEReq
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "bad json", http.StatusBadRequest)
		return
	}
	if req.StageID == "" {
		http.Error(w, "stageId required", http.StatusBadRequest)
		return
	}
	if n := len(req.Team); n != 3 && n != 6 && n != 9 {
		http.Error(w, "team must be 3, 6 or 9", http.StatusBadRequest)
		return
	}
	seed := req.Seed
	if seed == 0 {
		seed = time.Now().UnixNano()
	}
	id := fmt.Sprintf("pve_%d", s.seq.Add(1))
	b, err := mode.CreatePvESquad(s.cat, id, req.StageID, seed, req.Team, req.Potions, req.CarryAlive, req.TeamGear, mode.SquadOpts{Lanes1: req.Lanes})
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	if req.AutoPlay {
		if err := b.AutoPlay(40); err != nil {
			http.Error(w, "autoPlay: "+err.Error(), http.StatusInternalServerError)
			return
		}
	} else if err := b.AdvancePvEBots(); err != nil {
		http.Error(w, "bot: "+err.Error(), http.StatusInternalServerError)
		return
	}
	s.mu.Lock()
	s.battles[id] = b
	s.mu.Unlock()
	writeJSON(w, http.StatusOK, statediff.FromBattle(b))
}

func (s *server) createPvP(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "POST only", http.StatusMethodNotAllowed)
		return
	}
	var req createPvPReq
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "bad json", http.StatusBadRequest)
		return
	}
	// APK local: never human P2 — bot side always.
	req.HumanP2 = false
	if req.MatchID == "" {
		req.MatchID = fmt.Sprintf("m_%d", s.seq.Add(1))
	}
	if n := len(req.Team1); (n != 3 && n != 6 && n != 9) || len(req.Team2) != n {
		http.Error(w, "teams must be 3v3, 6v6 or 9v9", http.StatusBadRequest)
		return
	}

	s.mu.Lock()
	if bid, ok := s.byMatchID[req.MatchID]; ok {
		b := s.battles[bid]
		s.mu.Unlock()
		if b == nil {
			http.Error(w, "battle missing for match", http.StatusInternalServerError)
			return
		}
		if _, err := s.withDeadline(b); err != nil {
			http.Error(w, "deadline: "+err.Error(), http.StatusInternalServerError)
			return
		}
		writeJSON(w, http.StatusOK, statediff.FromBattleForSeat(b, req.Seat))
		return
	}
	s.mu.Unlock()

	seed := req.Seed
	if seed == 0 {
		seed = 20261104
	}
	turnSec := req.TurnTimerSec
	id := fmt.Sprintf("pvp_%d", s.seq.Add(1))
	b, err := mode.CreatePvPSquad(s.cat, id, req.MatchID, seed, req.Team1, req.Team2, nil, nil, req.TeamGear1, req.TeamGear2, false, turnSec, mode.SquadOpts{Lanes1: req.Lanes1, Lanes2: req.Lanes2})
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	if req.AutoPlay {
		if err := b.AutoPlay(40); err != nil {
			http.Error(w, "autoPlay: "+err.Error(), http.StatusInternalServerError)
			return
		}
	}

	s.mu.Lock()
	if bid, ok := s.byMatchID[req.MatchID]; ok {
		existing := s.battles[bid]
		s.mu.Unlock()
		writeJSON(w, http.StatusOK, statediff.FromBattleForSeat(existing, req.Seat))
		return
	}
	s.battles[id] = b
	s.byMatchID[req.MatchID] = id
	s.mu.Unlock()

	if b.Finished() {
		_ = s.store.SaveFinishedPvP([]string{s.userID, "opp_smoke"}, b)
	}
	writeJSON(w, http.StatusOK, statediff.FromBattleForSeat(b, req.Seat))
}

func (s *server) getBattle(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "GET only", http.StatusMethodNotAllowed)
		return
	}
	battleID := r.URL.Query().Get("battleId")
	matchID := r.URL.Query().Get("matchId")
	var seat *int
	if raw := r.URL.Query().Get("seat"); raw != "" {
		n, err := strconv.Atoi(raw)
		if err != nil || (n != 0 && n != 1) {
			http.Error(w, "seat must be 0 or 1", http.StatusBadRequest)
			return
		}
		seat = &n
	}

	s.mu.Lock()
	var b *sim.Battle
	if battleID != "" {
		b = s.battles[battleID]
	} else if matchID != "" {
		if bid, ok := s.byMatchID[matchID]; ok {
			b = s.battles[bid]
		}
	}
	s.mu.Unlock()
	if b == nil {
		http.Error(w, "battle not found", http.StatusNotFound)
		return
	}
	if _, err := s.withDeadline(b); err != nil {
		http.Error(w, "deadline: "+err.Error(), http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, statediff.FromBattleForSeat(b, seat))
}

func (s *server) submitAction(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "POST only", http.StatusMethodNotAllowed)
		return
	}
	var req submitReq
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "bad json", http.StatusBadRequest)
		return
	}
	s.mu.Lock()
	b, ok := s.battles[req.BattleID]
	s.mu.Unlock()
	if !ok {
		http.Error(w, "battle not found", http.StatusNotFound)
		return
	}
	if _, err := s.withDeadline(b); err != nil {
		http.Error(w, "deadline: "+err.Error(), http.StatusInternalServerError)
		return
	}
	if b.Finished() {
		writeJSON(w, http.StatusOK, statediff.FromBattleForSeat(b, req.Seat))
		return
	}
	if req.Seat != nil {
		if int(b.Active) != *req.Seat {
			http.Error(w, "not your turn", http.StatusBadRequest)
			return
		}
	}
	if err := b.SubmitAction(req.Action); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	if err := b.AdvancePvEBots(); err != nil {
		http.Error(w, "bot: "+err.Error(), http.StatusInternalServerError)
		return
	}
	if b.Mode == sim.ModePvP && b.Finished() {
		_ = s.store.SaveFinishedPvP([]string{s.userID, "opp_smoke"}, b)
	}
	writeJSON(w, http.StatusOK, statediff.FromBattleForSeat(b, req.Seat))
}

func (s *server) withDeadline(b *sim.Battle) (timedOut bool, err error) {
	timedOut, err = b.EnforceTurnDeadline()
	if err != nil {
		return timedOut, err
	}
	if timedOut {
		if err := b.AdvancePvEBots(); err != nil {
			return true, err
		}
	}
	return timedOut, nil
}

func (s *server) listReplays(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "GET only", http.StatusMethodNotAllowed)
		return
	}
	user := r.URL.Query().Get("userId")
	if user == "" {
		user = s.userID
	}
	writeJSON(w, http.StatusOK, s.store.List(user))
}

func (s *server) getReplay(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "GET only", http.StatusMethodNotAllowed)
		return
	}
	id := r.URL.Query().Get("battleId")
	frames, err := s.store.GetReplay(id)
	if err != nil {
		http.Error(w, err.Error(), http.StatusNotFound)
		return
	}
	writeJSON(w, http.StatusOK, frames)
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	enc := json.NewEncoder(w)
	enc.SetEscapeHTML(false)
	_ = enc.Encode(v)
}
