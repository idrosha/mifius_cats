package battle_test

import (
	"fmt"
	"os"
	"testing"

	"github.com/idrosha/mir_games/battle/internal/mode"
	"github.com/idrosha/mir_games/battle/internal/sim"
)

// Andrew: support · DPS · tank lane UI = sim tank · DPS · support (lane 0→2).
var edgeSquads = map[string][]string{
	"fighter":  {"shop_tank_fire", "shop_fighter_fire", "shop_support_water"},
	"assassin": {"shop_tank_fire", "shop_assassin_fire", "shop_support_water"},
	"ranger":   {"shop_tank_fire", "shop_ranger_fire", "shop_support_water"},
	"mage":     {"shop_tank_fire", "shop_mage_fire", "shop_support_water"},
}

func p1AliveMask(b *sim.Battle) (mask [3]bool, hp [3]int) {
	for _, u := range b.Units {
		if u.Side != sim.SideP1 {
			continue
		}
		if u.Lane >= 0 && u.Lane < 3 {
			mask[u.Lane] = u.Alive
			hp[u.Lane] = u.HP
		}
	}
	return
}

// Probe: each DPS variant clears every chapter wave with no deaths and no potions.
// Run: MYTHMIR_SQUAD_PROBE=1 go test ./battle -run TestProbeMythmirEdgeSquads -v -count=1
func TestProbeMythmirEdgeSquads(t *testing.T) {
	if os.Getenv("MYTHMIR_SQUAD_PROBE") != "1" {
		t.Skip("set MYTHMIR_SQUAD_PROBE=1")
	}
	cat := mythmirCatalog(t)
	order := []string{"fighter", "assassin", "ranger", "mage"}
	for _, key := range order {
		team := edgeSquads[key]
		t.Run(key, func(t *testing.T) {
			for ch := 1; ch <= 5; ch++ {
				carry := []bool{true, true, true}
				for f := 1; f <= 3; f++ {
					id := fmt.Sprintf("mythmir_%d_f%d", ch, f)
					seed := int64(20261209 + ch*10 + f)
					b, err := mode.CreatePvE(cat, "edge_"+key+"_"+id, id, seed, team, nil, carry, nil)
					if err != nil {
						t.Fatalf("%s create: %v", id, err)
					}
					if err := b.AutoPlay(200); err != nil {
						t.Fatalf("%s auto: %v", id, err)
					}
					alive, hp := p1AliveMask(b)
					ok := b.Result == sim.ResultP1Win && alive[0] && alive[1] && alive[2]
					t.Logf("%s %s result=%s turn=%d alive=%v hp=%v", key, id, b.Result, b.Turn, alive, hp)
					if !ok {
						t.Fatalf("%s %s want p1_win + 3 alive, got %s alive=%v", key, id, b.Result, alive)
					}
					carry = []bool{alive[0], alive[1], alive[2]}
				}
			}
		})
	}
}

// CI gate (D-090 follow-up): four support·DPS·tank kits clear all Mythmir waves
// with no deaths and no potions (AutoPlay · fixed seeds).
func TestMythmir_EdgeSquads_NoDeathClearAll(t *testing.T) {
	cat := mythmirCatalog(t)
	order := []string{"fighter", "assassin", "ranger", "mage"}
	for _, key := range order {
		team := edgeSquads[key]
		t.Run(key, func(t *testing.T) {
			for ch := 1; ch <= 5; ch++ {
				carry := []bool{true, true, true}
				for f := 1; f <= 3; f++ {
					id := fmt.Sprintf("mythmir_%d_f%d", ch, f)
					seed := int64(20261209 + ch*10 + f)
					b, err := mode.CreatePvE(cat, "ci_edge_"+key+"_"+id, id, seed, team, nil, carry, nil)
					if err != nil {
						t.Fatalf("%s create: %v", id, err)
					}
					if err := b.AutoPlay(200); err != nil {
						t.Fatalf("%s auto: %v", id, err)
					}
					alive, _ := p1AliveMask(b)
					if b.Result != sim.ResultP1Win || !alive[0] || !alive[1] || !alive[2] {
						t.Fatalf("%s %s result=%s alive=%v turn=%d", key, id, b.Result, alive, b.Turn)
					}
					carry = []bool{true, true, true} // next wave full revive between levels (§4.1 living=MaxHP; we require no deaths so all true)
				}
			}
		})
	}
}
