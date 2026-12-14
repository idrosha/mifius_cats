package sim

import (
	"testing"

	"github.com/idrosha/mir_games/battle/internal/content"
)

func seedThatRolls(p int) int64 {
	for seed := int64(1); seed < 400; seed++ {
		if NewRNG(seed).ChancePercent(p) {
			return seed
		}
	}
	return 1
}

func TestFighterBleed_OnlyMythic(t *testing.T) {
	ordinary := &Unit{Role: "fighter", ClassPassive: true, Rank: 8}
	if got := ordinary.passiveList(""); len(got) != 1 || got[0] != "crit" {
		t.Fatalf("ordinary rank 8 must not open bleed: %v", got)
	}
	mythic := &Unit{Role: "fighter", ClassPassive: true, Rank: 8, Mythic: true}
	got := mythic.passiveList("")
	if len(got) != 2 || got[1] != "bleed" {
		t.Fatalf("mythic rank 8 bleed: %v", got)
	}
}

func TestPassiveChance_RankCurve(t *testing.T) {
	if passiveChance(1) != 5 || passiveChance(8) != 12 || passiveChance(9) != 13 || passiveChance(10) != 15 {
		t.Fatalf("curve 1/8/9/10 = %d/%d/%d/%d", passiveChance(1), passiveChance(8), passiveChance(9), passiveChance(10))
	}
}

func TestClassCrit_FighterWithAllies(t *testing.T) {
	seed := seedThatRolls(15)
	b := &Battle{ID: "class-crit", rng: NewRNG(seed), cardsPlayedByUnit: map[string]int{}}
	actor := &Unit{ID: "a", Side: SideP1, Alive: true, Role: "fighter", ClassPassive: true, Rank: 10}
	ally := &Unit{ID: "ally", Side: SideP1, Alive: true, Role: "support", ClassPassive: true, HP: 10, MaxHP: 10, Rank: 1}
	target := &Unit{ID: "t", Side: SideP2, Alive: true, HP: 100, MaxHP: 100}
	b.Units = []*Unit{actor, ally, target}
	card := content.CardDef{Atk: 10, Hits: 1, TargetRule: "nearest"}
	b.resolveCard(actor, card, []*Unit{target})
	if target.HP != 85 {
		t.Fatalf("fighter passive crit is x1.5 while allies live: HP=%d want 85 seed=%d", target.HP, seed)
	}
}

func TestClassDodge_AssassinWithAllies(t *testing.T) {
	seed := seedThatRolls(15)
	b := &Battle{ID: "class-dodge", rng: NewRNG(seed), cardsPlayedByUnit: map[string]int{}}
	actor := &Unit{ID: "a", Side: SideP1, Alive: true, Role: "fighter"}
	target := &Unit{ID: "t", Side: SideP2, Alive: true, Role: "assassin", ClassPassive: true, Rank: 10, HP: 100, MaxHP: 100}
	ally := &Unit{ID: "ally", Side: SideP2, Alive: true, Role: "tank", ClassPassive: true, HP: 10, MaxHP: 10, Rank: 1}
	b.Units = []*Unit{actor, target, ally}
	card := content.CardDef{Atk: 10, Hits: 1, TargetRule: "nearest"}
	b.resolveCard(actor, card, []*Unit{target})
	if target.HP != 100 {
		t.Fatalf("assassin dodge should work with allies: HP=%d seed=%d", target.HP, seed)
	}
}

func TestClassBlock_TankNegates(t *testing.T) {
	seed := seedThatRolls(15)
	b := &Battle{ID: "class-block", rng: NewRNG(seed), cardsPlayedByUnit: map[string]int{}}
	actor := &Unit{ID: "a", Side: SideP1, Alive: true, Role: "fighter"}
	target := &Unit{ID: "t", Side: SideP2, Alive: true, Role: "tank", ClassPassive: true, Rank: 10, HP: 100, MaxHP: 100}
	b.Units = []*Unit{actor, target}
	card := content.CardDef{Atk: 10, Hits: 1, TargetRule: "nearest"}
	b.resolveCard(actor, card, []*Unit{target})
	if target.HP != 100 {
		t.Fatalf("tank block should negate: HP=%d seed=%d", target.HP, seed)
	}
}

func TestClassPassive_MonsterDoesNotCrit(t *testing.T) {
	b := &Battle{ID: "monster", rng: NewRNG(seedThatRolls(15)), cardsPlayedByUnit: map[string]int{}}
	actor := &Unit{ID: "a", Side: SideP2, Alive: true, Role: "fighter", Spd: 100, Rank: 10}
	target := &Unit{ID: "t", Side: SideP1, Alive: true, HP: 100, MaxHP: 100}
	b.Units = []*Unit{actor, target}
	card := content.CardDef{Atk: 10, Hits: 1, TargetRule: "nearest"}
	b.resolveCard(actor, card, []*Unit{target})
	if target.HP != 90 {
		t.Fatalf("monster must not class-crit: HP=%d want 90", target.HP)
	}
}

func TestRangerHalfDef_AndFullIgnore(t *testing.T) {
	b := &Battle{}
	ranger := &Unit{Role: "ranger", ClassPassive: true, Rank: 1}
	target := &Unit{Alive: true, HP: 50, MaxHP: 50, Def: 6}
	hpLost, _, _ := b.applyDamage(ranger, target, 10, false)
	// Def/2 = 3, ranger pierces half of that → mit 1, 10-1 = 9
	if hpLost != 9 {
		t.Fatalf("ranger half def: hpLost=%d want 9", hpLost)
	}
	plain := &Unit{Alive: true, HP: 50, MaxHP: 50, Def: 6}
	plainLost, _, _ := b.applyDamage(&Unit{Role: "fighter"}, plain, 10, false)
	if plainLost != 7 {
		t.Fatalf("plain def/2: hpLost=%d want 7", plainLost)
	}
	b.hitProc = "fulldef"
	full := &Unit{Alive: true, HP: 50, MaxHP: 50, Def: 6}
	fullLost, _, _ := b.applyDamage(ranger, full, 10, false)
	if fullLost != 10 {
		t.Fatalf("fulldef should ignore DEF: hpLost=%d want 10", fullLost)
	}
}

func TestMageHalfShield(t *testing.T) {
	b := &Battle{}
	mage := &Unit{Role: "mage", ClassPassive: true, Rank: 1}
	target := &Unit{Alive: true, HP: 50, MaxHP: 50, Shield: 10, Def: 8}
	hpLost, shAbs, _ := b.applyDamage(mage, target, 10, false)
	if shAbs != 5 || hpLost != 5 || target.Shield != 5 {
		t.Fatalf("mage half shield: hpLost=%d abs=%d shield=%d", hpLost, shAbs, target.Shield)
	}
	phys := &Unit{Alive: true, HP: 50, MaxHP: 50, Shield: 10}
	physLost, physAbs, _ := b.applyDamage(&Unit{Role: "fighter"}, phys, 6, false)
	if physLost != 0 || physAbs != 6 || phys.Shield != 4 {
		t.Fatalf("physical shield absorbs full: hpLost=%d abs=%d shield=%d", physLost, physAbs, phys.Shield)
	}
}

func TestFighterTwoHitsIndependent(t *testing.T) {
	seed := seedThatRolls(15)
	b := &Battle{ID: "hits", rng: NewRNG(seed), cardsPlayedByUnit: map[string]int{}}
	actor := &Unit{ID: "a", Side: SideP1, Alive: true, Role: "fighter", ClassPassive: true, Rank: 10}
	target := &Unit{ID: "t", Side: SideP2, Alive: true, HP: 100, MaxHP: 100}
	b.Units = []*Unit{actor, target}
	card := content.CardDef{Atk: 10, Hits: 2, TargetRule: "nearest"}
	b.resolveCard(actor, card, []*Unit{target})
	if actor.PassiveStep < 1 {
		t.Fatalf("first successful roll should consume one passive step, got %d", actor.PassiveStep)
	}
}

func TestSupportCleanseOnce(t *testing.T) {
	seed := seedThatRolls(15)
	b := &Battle{ID: "cleanse", rng: NewRNG(seed), Active: SideP1}
	support := &Unit{ID: "s", Side: SideP1, Alive: true, Role: "support", ClassPassive: true, Rank: 10, HP: 20, MaxHP: 20}
	support.addStatus("poison", 1, 0)
	b.Units = []*Unit{support}
	b.supportCleanseTurn(SideP1)
	if support.hasStatus("poison") {
		t.Fatalf("support cleanse should remove one debuff, seed=%d", seed)
	}
}
