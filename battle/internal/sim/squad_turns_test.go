package sim_test

import (
	"strings"
	"testing"

	"github.com/idrosha/mir_games/battle/internal/content"
	"github.com/idrosha/mir_games/battle/internal/mode"
	"github.com/idrosha/mir_games/battle/internal/sim"
	"github.com/idrosha/mir_games/battle/internal/statediff"
)

var squadTrio = []string{"starter_tank_stone", "starter_fighter_fire", "starter_support_water"}

func squadTeam(trios int) []string {
	var out []string
	for i := 0; i < trios; i++ {
		out = append(out, squadTrio...)
	}
	return out
}

func squadCatalog(t *testing.T) *content.Catalog {
	t.Helper()
	cat, err := content.LoadCatalog(contentRoot(t))
	if err != nil {
		t.Fatal(err)
	}
	return cat
}

func endTurn(t *testing.T, b *sim.Battle) {
	t.Helper()
	if err := b.SubmitAction(sim.Action{Kind: sim.ActionEndTurn}); err != nil {
		t.Fatal(err)
	}
}

func TestSquad6v6_TrioTurnOrder(t *testing.T) {
	cat := squadCatalog(t)
	b, err := mode.CreatePvP(cat, "sq6", "m_sq6", 3, squadTeam(2), squadTeam(2), nil, nil, nil, nil, false, 0)
	if err != nil {
		t.Fatal(err)
	}
	if !b.Squad() || b.Trios != 2 {
		t.Fatalf("want 2 trios, got %d", b.Trios)
	}
	type slot struct {
		side sim.Side
		trio int
		turn int
	}
	want := []slot{
		{sim.SideP2, 0, 1},
		{sim.SideP1, 1, 1},
		{sim.SideP2, 1, 1},
		{sim.SideP1, 0, 2},
		{sim.SideP2, 0, 2},
	}
	if b.Active != sim.SideP1 || b.ActiveTrio != 0 {
		t.Fatalf("start want P1 trio 0, got %v/%d", b.Active, b.ActiveTrio)
	}
	for i, w := range want {
		endTurn(t, b)
		if b.Active != w.side || b.ActiveTrio != w.trio || b.Turn != w.turn {
			t.Fatalf("step %d want %v/%d turn %d, got %v/%d turn %d", i, w.side, w.trio, w.turn, b.Active, b.ActiveTrio, b.Turn)
		}
	}
}

func TestSquad6v6_UnspentEnergyCarriesToNextTrio(t *testing.T) {
	cat := squadCatalog(t)
	b, err := mode.CreatePvP(cat, "sq6e", "m_sq6e", 5, squadTeam(2), squadTeam(2), nil, nil, nil, nil, false, 0)
	if err != nil {
		t.Fatal(err)
	}
	fresh := b.P1.Energy
	if fresh <= 0 || b.P1.Reserve != 0 {
		t.Fatalf("turn 1 want fresh energy and empty reserve, got E=%d R=%d", fresh, b.P1.Reserve)
	}
	endTurn(t, b) // P1 trio 0 skips — whole budget goes to the pool
	if b.P1.Reserve != fresh {
		t.Fatalf("skip must bank %d, reserve=%d", fresh, b.P1.Reserve)
	}
	endTurn(t, b) // P2 trio 0
	if b.Active != sim.SideP1 || b.ActiveTrio != 1 {
		t.Fatalf("want P1 trio 1, got %v/%d", b.Active, b.ActiveTrio)
	}
	if b.P1.Energy != fresh+fresh || b.P1.Reserve != fresh {
		t.Fatalf("trio 1 want E=%d R=%d, got E=%d R=%d", 2*fresh, fresh, b.P1.Energy, b.P1.Reserve)
	}

	// Seat 1 (the other team) and the whole P1 team see the same pool in the HUD payload.
	seat := 1
	if d := statediff.FromBattleForSeat(b, &seat); d.P1.Reserve != fresh || d.Trios != 2 || d.ActiveTrio != 1 {
		t.Fatalf("diff must expose reserve=%d trios=2 activeTrio=1, got %+v trios=%d at=%d", fresh, d.P1, d.Trios, d.ActiveTrio)
	}

	// Trio 1 spends from the pool: a card costing more than its own fresh energy is legal.
	d := statediff.FromBattle(b)
	played := false
	for _, c := range d.Hand {
		if c.Playable && c.Cost > fresh && c.Cost <= 2*fresh {
			if err := b.SubmitAction(sim.Action{Kind: sim.ActionPlayCard, UnitID: c.UnitID, HandIndex: c.HandIndex}); err == nil {
				played = true
				break
			}
		}
	}
	if !played {
		for _, c := range d.Hand {
			if !c.Playable {
				continue
			}
			if err := b.SubmitAction(sim.Action{Kind: sim.ActionPlayCard, UnitID: c.UnitID, HandIndex: c.HandIndex}); err == nil {
				played = true
				break
			}
		}
	}
	if !played {
		t.Fatal("trio 1 could not play any card with the pooled energy")
	}
	if b.P1.Reserve > b.P1.Energy {
		t.Fatalf("reserve must never exceed energy: E=%d R=%d", b.P1.Energy, b.P1.Reserve)
	}
}

func TestSquad_OnlyActiveTrioActs(t *testing.T) {
	cat := squadCatalog(t)
	b, err := mode.CreatePvP(cat, "sq9", "m_sq9", 9, squadTeam(3), squadTeam(3), nil, nil, nil, nil, false, 0)
	if err != nil {
		t.Fatal(err)
	}
	d := statediff.FromBattle(b)
	if len(d.Hand) == 0 {
		t.Fatal("trio 0 must have a hand")
	}
	for _, c := range d.Hand {
		if !strings.HasPrefix(c.UnitID, "p1_0_") && !strings.HasPrefix(c.UnitID, "p1_1_") && !strings.HasPrefix(c.UnitID, "p1_2_") {
			t.Fatalf("hand leaked another trio's card: %s", c.UnitID)
		}
	}
	for _, u := range b.Units {
		if u.Side == sim.SideP1 && u.Trio == 1 && len(u.Hand) > 0 {
			t.Fatalf("trio 1 must not draw before its turn: %s hand=%d", u.ID, len(u.Hand))
		}
	}
	other := ""
	for _, u := range b.Units {
		if u.Side == sim.SideP1 && u.Trio == 2 {
			other = u.ID
			break
		}
	}
	if err := b.SubmitAction(sim.Action{Kind: sim.ActionPlayCard, UnitID: other, HandIndex: 0}); err == nil {
		t.Fatal("trio 2 acted during trio 0 turn")
	}
}

func TestSquad9v9_PvEBotsReturnTurnToPlayerTrio(t *testing.T) {
	cat := squadCatalog(t)
	b, err := mode.CreatePvE(cat, "sq9pve", "dungeon_scarlet_boss", 11, squadTeam(3), nil, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	foes := 0
	boss := 0
	for _, u := range b.Units {
		if u.Side != sim.SideP2 {
			continue
		}
		foes++
		if u.Alive && strings.Contains(u.ID, "pitboss") {
			boss++
		}
	}
	if foes != 9 || boss != 1 {
		t.Fatalf("9v9 PvE want 9 foe slots and one live pitboss, got %d / %d", foes, boss)
	}
	endTurn(t, b)
	if err := b.AdvancePvEBots(); err != nil {
		t.Fatal(err)
	}
	if !b.Finished() && (b.Active != sim.SideP1 || b.ActiveTrio != 0) {
		t.Fatalf("bots must hand the turn back to P1 trio 0, got %v/%d", b.Active, b.ActiveTrio)
	}
	if err := b.AutoPlay(160); err != nil {
		t.Fatal(err)
	}
	if !b.Finished() {
		t.Fatal("9v9 autoplay did not finish")
	}
}

func TestSquad_3v3Unchanged(t *testing.T) {
	cat := squadCatalog(t)
	b, err := mode.CreatePvP(cat, "sq3", "m_sq3", 3, squadTrio, squadTrio, nil, nil, nil, nil, false, 0)
	if err != nil {
		t.Fatal(err)
	}
	if b.Squad() {
		t.Fatal("3v3 must not be a squad battle")
	}
	endTurn(t, b)
	if b.P1.Reserve != 0 {
		t.Fatalf("3v3 must not bank energy, reserve=%d", b.P1.Reserve)
	}
	if d := statediff.FromBattle(b); d.Trios != 0 || d.P1.Reserve != 0 {
		t.Fatalf("3v3 diff must omit squad fields, got trios=%d reserve=%d", d.Trios, d.P1.Reserve)
	}
}
