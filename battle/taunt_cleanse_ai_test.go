package battle_test

import (
	"testing"

	"github.com/idrosha/mir_games/battle/internal/mode"
	"github.com/idrosha/mir_games/battle/internal/sim"
)

// Tank prefers taunt vs ch2 pitboss backline before raw swings (D-090).
func TestTankPrefersTauntVsPitbossBackline(t *testing.T) {
	cat := mythmirCatalog(t)
	team := []string{"shop_tank_fire", "shop_fighter_fire", "shop_support_water"}
	b, err := mode.CreatePvE(cat, "taunt_ai", "mythmir_2_f3", 3, team, nil, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	var tank *sim.Unit
	for _, u := range b.Units {
		if u.Side == sim.SideP1 && u.Role == "tank" {
			tank = u
		}
	}
	if tank == nil {
		t.Fatal("missing tank")
	}
	a := b.ChooseAction()
	if a.Kind != sim.ActionPlayCard || a.UnitID != tank.ID {
		t.Fatalf("want tank play first, got kind=%s unit=%s", a.Kind, a.UnitID)
	}
	card := tank.Deck[tank.Hand[a.HandIndex]]
	hasTaunt := false
	for _, tag := range card.Tags {
		if tag == "taunt" {
			hasTaunt = true
		}
	}
	for _, op := range card.EffectOps {
		if op["op"] == "apply_status" && op["status"] == "taunt" {
			hasTaunt = true
		}
	}
	if !hasTaunt {
		t.Fatalf("want taunt card, got %s tags=%v", card.CardID, card.Tags)
	}
}
