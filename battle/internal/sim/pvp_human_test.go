package sim_test

import (
	"testing"
	"time"

	"github.com/idrosha/mir_games/battle/internal/content"
	"github.com/idrosha/mir_games/battle/internal/mode"
	"github.com/idrosha/mir_games/battle/internal/sim"
)

func TestAdvancePvEBots_SkipsWhenP2Human(t *testing.T) {
	cat, err := content.LoadCatalog(contentRoot(t))
	if err != nil {
		t.Fatal(err)
	}
	team := []string{"starter_tank_stone", "starter_fighter_fire", "starter_support_water"}
	b, err := mode.CreatePvP(cat, "pvp_human", "m_h", 7, team, team, nil, nil, nil, nil, true, 0)
	if err != nil {
		t.Fatal(err)
	}
	if err := b.SubmitAction(sim.Action{Kind: sim.ActionEndTurn}); err != nil {
		t.Fatal(err)
	}
	if b.Active != sim.SideP2 {
		t.Fatalf("want P2 active after P1 endTurn, got %v", b.Active)
	}
	if err := b.AdvancePvEBots(); err != nil {
		t.Fatal(err)
	}
	if b.Active != sim.SideP2 {
		t.Fatalf("P2Human must leave Active=P2, got %v", b.Active)
	}
}

func TestEnforceTurnDeadline_PassesTurn(t *testing.T) {
	cat, err := content.LoadCatalog(contentRoot(t))
	if err != nil {
		t.Fatal(err)
	}
	team := []string{"starter_tank_stone", "starter_fighter_fire", "starter_support_water"}
	b, err := mode.CreatePvP(cat, "pvp_deadline", "m_d", 9, team, team, nil, nil, nil, nil, true, 30)
	if err != nil {
		t.Fatal(err)
	}
	if b.TurnDeadlineUnix <= 0 {
		t.Fatal("expected turn deadline armed")
	}
	b.TurnDeadlineUnix = time.Now().Unix() - 1
	ok, err := b.EnforceTurnDeadline()
	if err != nil {
		t.Fatal(err)
	}
	if !ok {
		t.Fatal("expected timeout endTurn")
	}
	if b.Active != sim.SideP2 {
		t.Fatalf("timeout should pass to P2, got %v", b.Active)
	}
}

func TestEndTurn_ArchivesTurnEventsAndDelaysFoeDeadline(t *testing.T) {
	cat, err := content.LoadCatalog(contentRoot(t))
	if err != nil {
		t.Fatal(err)
	}
	team := []string{"starter_tank_stone", "starter_fighter_fire", "starter_support_water"}
	b, err := mode.CreatePvP(cat, "pvp_replay", "m_r", 11, team, team, nil, nil, nil, nil, true, 30)
	if err != nil {
		t.Fatal(err)
	}
	played := 0
	for played < 2 {
		idx := -1
		var unitID string
		for _, u := range b.Units {
			if u.Side != sim.SideP1 || !u.Alive {
				continue
			}
			for hi, ci := range u.Hand {
				if u.Deck[ci].Cost <= b.P1.Energy {
					idx, unitID = hi, u.ID
					break
				}
			}
			if idx >= 0 {
				break
			}
		}
		if idx < 0 {
			break
		}
		if err := b.SubmitAction(sim.Action{Kind: sim.ActionPlayCard, UnitID: unitID, HandIndex: idx}); err != nil {
			t.Fatal(err)
		}
		played++
	}
	if played == 0 {
		t.Skip("no affordable opening card")
	}
	turnLog := len(b.TurnEvents)
	if turnLog == 0 {
		t.Fatal("played cards must accumulate TurnEvents")
	}
	if err := b.SubmitAction(sim.Action{Kind: sim.ActionEndTurn}); err != nil {
		t.Fatal(err)
	}
	if b.LastTurnSeq != 1 || b.LastTurnSide != sim.SideP1 {
		t.Fatalf("bad last turn key seq=%d side=%v", b.LastTurnSeq, b.LastTurnSide)
	}
	if len(b.LastTurnEvents) < turnLog {
		t.Fatalf("last turn log lost events: %d < %d", len(b.LastTurnEvents), turnLog)
	}
	if len(b.TurnEvents) != 0 {
		t.Fatalf("new turn log must start empty, got %d", len(b.TurnEvents))
	}
	grace := sim.TurnFxGraceSec(b.LastTurnEvents)
	if grace <= 0 {
		t.Fatal("expected FX grace for a turn with events")
	}
	if left := b.TurnLeftSec(); left < 30 {
		t.Fatalf("foe clock must include FX grace, left=%d", left)
	}
}
