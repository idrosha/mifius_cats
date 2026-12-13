package sim

import (
	"testing"

	"github.com/idrosha/mir_games/battle/internal/content"
)

func TestClassCrit_FighterAt100(t *testing.T) {
	b := &Battle{ID: "class-crit", rng: NewRNG(1), cardsPlayedByUnit: map[string]int{}}
	actor := &Unit{ID: "a", Side: SideP1, Alive: true, Role: "fighter", ClassPassive: true, Spd: 100}
	target := &Unit{ID: "t", Side: SideP2, Alive: true, HP: 100, MaxHP: 100}
	b.Units = []*Unit{actor, target}
	card := content.CardDef{Atk: 10, Hits: 1, TargetRule: "nearest"}
	b.resolveCard(actor, card, []*Unit{target})
	if target.HP != 80 {
		t.Fatalf("fighter class crit 100%% should double: HP=%d want 80", target.HP)
	}
}

func TestClassDodge_AssassinAt100(t *testing.T) {
	b := &Battle{ID: "class-dodge", rng: NewRNG(1), cardsPlayedByUnit: map[string]int{}}
	actor := &Unit{ID: "a", Side: SideP1, Alive: true, Role: "fighter", ClassPassive: true, Spd: 0}
	target := &Unit{ID: "t", Side: SideP2, Alive: true, Role: "assassin", ClassPassive: true, Spd: 100, HP: 100, MaxHP: 100}
	b.Units = []*Unit{actor, target}
	card := content.CardDef{Atk: 10, Hits: 1, TargetRule: "nearest"}
	b.resolveCard(actor, card, []*Unit{target})
	if target.HP != 100 {
		t.Fatalf("assassin dodge 100%% should negate: HP=%d", target.HP)
	}
	found := false
	for _, ev := range b.Events {
		if ev.Kind == "dodge" {
			found = true
		}
	}
	if !found {
		t.Fatal("expected dodge event")
	}
}

func TestClassBlock_TankAt100(t *testing.T) {
	b := &Battle{ID: "class-block", rng: NewRNG(1), cardsPlayedByUnit: map[string]int{}}
	actor := &Unit{ID: "a", Side: SideP1, Alive: true, Role: "fighter"}
	target := &Unit{ID: "t", Side: SideP2, Alive: true, Role: "tank", ClassPassive: true, Spd: 100, HP: 100, MaxHP: 100}
	b.Units = []*Unit{actor, target}
	card := content.CardDef{Atk: 10, Hits: 1, TargetRule: "nearest"}
	b.resolveCard(actor, card, []*Unit{target})
	if target.HP != 100 {
		t.Fatalf("tank block 100%% should negate: HP=%d", target.HP)
	}
	found := false
	for _, ev := range b.Events {
		if ev.Kind == "block" {
			found = true
		}
	}
	if !found {
		t.Fatal("expected block event")
	}
}

func TestClassPassive_WaitsUntilLastAlly(t *testing.T) {
	b := &Battle{ID: "last", rng: NewRNG(1), cardsPlayedByUnit: map[string]int{}}
	actor := &Unit{ID: "a", Side: SideP1, Alive: true, Role: "fighter", ClassPassive: true, Spd: 100}
	ally := &Unit{ID: "ally", Side: SideP1, Alive: true, Role: "support", ClassPassive: true, HP: 10, MaxHP: 10}
	target := &Unit{ID: "t", Side: SideP2, Alive: true, HP: 100, MaxHP: 100}
	b.Units = []*Unit{actor, ally, target}
	card := content.CardDef{Atk: 10, Hits: 1, TargetRule: "nearest"}
	b.resolveCard(actor, card, []*Unit{target})
	if target.HP != 90 {
		t.Fatalf("class crit must wait until the cat is alone: HP=%d want 90", target.HP)
	}

	ally.Alive = false
	target.HP = 100
	b.clearEvents()
	b.resolveCard(actor, card, []*Unit{target})
	if target.HP != 80 {
		t.Fatalf("last ally class crit 100%% should double: HP=%d want 80", target.HP)
	}
}

func TestClassDodge_WaitsUntilLastAlly(t *testing.T) {
	b := &Battle{ID: "last-dodge", rng: NewRNG(1), cardsPlayedByUnit: map[string]int{}}
	actor := &Unit{ID: "a", Side: SideP1, Alive: true, Role: "fighter"}
	target := &Unit{ID: "t", Side: SideP2, Alive: true, Role: "assassin", ClassPassive: true, Spd: 100, HP: 100, MaxHP: 100}
	ally := &Unit{ID: "ally", Side: SideP2, Alive: true, Role: "tank", ClassPassive: true, HP: 10, MaxHP: 10}
	b.Units = []*Unit{actor, target, ally}
	card := content.CardDef{Atk: 10, Hits: 1, TargetRule: "nearest"}
	b.resolveCard(actor, card, []*Unit{target})
	if target.HP != 90 {
		t.Fatalf("dodge must wait until the assassin is alone: HP=%d want 90", target.HP)
	}
}

func TestClassPassive_MonsterSpdDoesNotCrit(t *testing.T) {
	b := &Battle{ID: "monster", rng: NewRNG(1), cardsPlayedByUnit: map[string]int{}}
	actor := &Unit{ID: "a", Side: SideP2, Alive: true, Role: "fighter", Spd: 100}
	target := &Unit{ID: "t", Side: SideP1, Alive: true, HP: 100, MaxHP: 100}
	b.Units = []*Unit{actor, target}
	card := content.CardDef{Atk: 10, Hits: 1, TargetRule: "nearest"}
	b.resolveCard(actor, card, []*Unit{target})
	if target.HP != 90 {
		t.Fatalf("monster spd must not class-crit: HP=%d want 90", target.HP)
	}
}
