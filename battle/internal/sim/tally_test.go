package sim

import "testing"

func TestTally_SumsEmittedEvents(t *testing.T) {
	a := &Unit{ID: "a", Alive: true}
	f := &Unit{ID: "f", Alive: true}
	b := &Battle{Units: []*Unit{a, f}}
	b.emit(CombatEvent{Kind: "hit", SourceID: "a", TargetID: "f", Amount: 5, ShieldAbsorb: 3})
	b.emit(CombatEvent{Kind: "hit", SourceID: "", TargetID: "f", Amount: 2})
	b.emit(CombatEvent{Kind: "heal", SourceID: "a", TargetID: "a", Amount: 4})
	b.emit(CombatEvent{Kind: "heal", SourceID: "", TargetID: "a", Amount: 9})
	b.emit(CombatEvent{Kind: "status", SourceID: "a", TargetID: "a", StatusOp: "shield", Status: "shield", Amount: 6})
	b.emit(CombatEvent{Kind: "status", SourceID: "a", TargetID: "f", StatusOp: "apply", Status: "bleed", Amount: 1})
	b.emit(CombatEvent{Kind: "dodge", SourceID: "f", TargetID: "a"})
	if got := (Tally{Dealt: 8, Healed: 4, Shield: 6}); a.Tally != got {
		t.Fatalf("attacker tally %+v want %+v", a.Tally, got)
	}
	if got := (Tally{Taken: 10}); f.Tally != got {
		t.Fatalf("target tally %+v want %+v", f.Tally, got)
	}
}
