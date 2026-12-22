package battle_test

import (
	"fmt"
	"os"
	"sort"
	"strconv"
	"strings"
	"testing"

	"github.com/idrosha/mir_games/battle/internal/content"
	"github.com/idrosha/mir_games/battle/internal/mode"
	"github.com/idrosha/mir_games/battle/internal/sim"
)

var fightPotionTray = []string{sim.PotionHeal, sim.PotionEnergy, sim.PotionCleanse}

// shopSquads — every shop tank × DPS × support (lane 0 tank, 1 DPS, 2 support).
func shopSquads(cat *content.Catalog) [][]string {
	var tanks, dps, sups []string
	for id, s := range cat.Starters {
		if !strings.HasPrefix(id, "shop_") {
			continue
		}
		switch s.Role {
		case "tank":
			tanks = append(tanks, id)
		case "support":
			sups = append(sups, id)
		default:
			dps = append(dps, id)
		}
	}
	sort.Strings(tanks)
	sort.Strings(dps)
	sort.Strings(sups)
	var out [][]string
	for _, a := range tanks {
		for _, d := range dps {
			for _, s := range sups {
				out = append(out, []string{a, d, s})
			}
		}
	}
	return out
}

// clearMythmirChapter plays f1→f2→f3 like the HUD: dead lanes stay dead,
// unused potions carry to the next wave. Returns 0 on clear, else failed wave.
func clearMythmirChapter(t *testing.T, cat *content.Catalog, ch int, team []string, seed int64) int {
	t.Helper()
	carry := []bool{true, true, true}
	pots := append([]string(nil), fightPotionTray...)
	for f := 1; f <= 3; f++ {
		id := fmt.Sprintf("mythmir_%d_f%d", ch, f)
		b, err := mode.CreatePvE(cat, "gate_"+id, id, seed+int64(ch*10+f), team, pots, carry, nil)
		if err != nil {
			t.Fatalf("%s create: %v", id, err)
		}
		if err := b.AutoPlay(300); err != nil {
			t.Fatalf("%s auto: %v", id, err)
		}
		if b.Result != sim.ResultP1Win {
			return f
		}
		alive, _ := p1AliveMask(b)
		carry = []bool{alive[0], alive[1], alive[2]}
		left := pots[:0]
		for _, p := range pots {
			if b.PotionAvailable(sim.SideP1, p) {
				left = append(left, p)
			}
		}
		pots = left
	}
	return 0
}

// D-168: chapters 6–15 must be clearable by any shop tank·DPS·support squad
// with no gear, the 3-potion tray and deaths carried across waves.
func TestMythmir_Ch6to15_AnyShopSquadClears(t *testing.T) {
	cat := mythmirCatalog(t)
	squads := shopSquads(cat)
	if len(squads) == 0 {
		t.Fatal("no shop squads")
	}
	seeds := []int64{777, 20261222}
	if n, _ := strconv.Atoi(os.Getenv("MYTHMIR_GATE_SEEDS")); n > len(seeds) {
		for i := len(seeds); i < n; i++ {
			seeds = append(seeds, int64(9000+i*131))
		}
	}
	for ch := 6; ch <= 15; ch++ {
		ch := ch
		t.Run(fmt.Sprintf("ch%d", ch), func(t *testing.T) {
			t.Parallel()
			for _, team := range squads {
				for _, seed := range seeds {
					if f := clearMythmirChapter(t, cat, ch, team, seed); f != 0 {
						t.Errorf("ch%d %v seed=%d lost on f%d", ch, team, seed, f)
					}
				}
			}
		})
	}
}

// D-118 / D-167: stage stats come from the D-168 table, never above chapter 5 sources.
func TestMythmir_Ch6to15_NotAboveSourceChapter(t *testing.T) {
	cat := mythmirCatalog(t)
	for ch := 6; ch <= 15; ch++ {
		src := ch - 5
		if ch > 10 {
			src = ch - 10
		}
		for f := 1; f <= 3; f++ {
			st := cat.Stages[fmt.Sprintf("mythmir_%d_f%d", ch, f)]
			ref := cat.Stages[fmt.Sprintf("mythmir_%d_f%d", src, f)]
			for i, e := range st.EnemyTeam {
				r := ref.EnemyTeam[i]
				if e.BaseStats.HP > r.BaseStats.HP {
					t.Errorf("%s lane%d hp %d > source %d", st.StageID, i, e.BaseStats.HP, r.BaseStats.HP)
				}
				for k, c := range e.Deck {
					if c.Atk > r.Deck[k].Atk {
						t.Errorf("%s lane%d card%d atk %d > source %d", st.StageID, i, k, c.Atk, r.Deck[k].Atk)
					}
				}
			}
		}
	}
}

func potionBattle(t *testing.T, pots []string) *sim.Battle {
	t.Helper()
	cat := mythmirCatalog(t)
	b, err := mode.CreatePvE(cat, "pot", "mythmir_6_f1", 5, startersTeam, pots, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	return b
}

func p1Units(b *sim.Battle) []*sim.Unit {
	var out []*sim.Unit
	for _, u := range b.Units {
		if u.Side == sim.SideP1 {
			out = append(out, u)
		}
	}
	return out
}

func TestPotion_HealLowestAllyServerSide(t *testing.T) {
	b := potionBattle(t, fightPotionTray)
	p1 := p1Units(b)
	if err := b.SubmitAction(sim.Action{Kind: sim.ActionPotion, PotionID: sim.PotionHeal}); err == nil {
		t.Fatal("heal at full HP must be rejected")
	}
	if !b.PotionAvailable(sim.SideP1, sim.PotionHeal) {
		t.Fatal("rejected heal must stay in tray")
	}
	p1[0].HP = 30
	p1[2].HP = 5
	if err := b.SubmitAction(sim.Action{Kind: sim.ActionPotion, PotionID: sim.PotionHeal}); err != nil {
		t.Fatal(err)
	}
	want := 5 + (p1[2].MaxHP*30+50)/100
	if p1[2].HP != want || p1[0].HP != 30 {
		t.Fatalf("heal lowest: support hp=%d want %d, tank hp=%d", p1[2].HP, want, p1[0].HP)
	}
	if b.PotionAvailable(sim.SideP1, sim.PotionHeal) {
		t.Fatal("heal must be consumed")
	}
	if err := b.SubmitAction(sim.Action{Kind: sim.ActionPotion, PotionID: sim.PotionHeal}); err == nil {
		t.Fatal("second heal must be rejected (≤1 per battle)")
	}
}

func TestPotion_EnergyAndCleanse(t *testing.T) {
	b := potionBattle(t, fightPotionTray)
	e := b.P1.Energy
	if err := b.SubmitAction(sim.Action{Kind: sim.ActionPotion, PotionID: sim.PotionEnergy}); err != nil {
		t.Fatal(err)
	}
	if b.P1.Energy != e+1 {
		t.Fatalf("energy %d want %d", b.P1.Energy, e+1)
	}
	if err := b.SubmitAction(sim.Action{Kind: sim.ActionPotion, PotionID: sim.PotionCleanse}); err == nil {
		t.Fatal("cleanse without debuffs must be rejected")
	}
	p1 := p1Units(b)
	p1[1].Statuses = append(p1[1].Statuses, sim.Status{ID: "stun", Stacks: 1, Duration: 1})
	if err := b.SubmitAction(sim.Action{Kind: sim.ActionPotion, PotionID: sim.PotionCleanse}); err != nil {
		t.Fatal(err)
	}
	for _, s := range p1[1].Statuses {
		if s.ID == "stun" {
			t.Fatal("stun must be cleansed")
		}
	}
}

// Result forms read units[].tally: a won fight must account for every foe's HP.
func TestTally_WonFightCoversFoeHP(t *testing.T) {
	cat := mythmirCatalog(t)
	team := shopSquads(cat)[0]
	b, err := mode.CreatePvE(cat, "tally", "mythmir_6_f1", 777, team, fightPotionTray, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	if err := b.AutoPlay(300); err != nil {
		t.Fatal(err)
	}
	if b.Result != sim.ResultP1Win {
		t.Fatalf("result %s", b.Result)
	}
	dealt, taken := 0, 0
	for _, u := range b.Units {
		dealt += u.Tally.Dealt
		taken += u.Tally.Taken
		if u.Side == sim.SideP2 && u.Tally.Taken < u.MaxHP {
			t.Fatalf("%s died with taken=%d < maxHp=%d", u.ID, u.Tally.Taken, u.MaxHP)
		}
	}
	if dealt == 0 || dealt > taken {
		t.Fatalf("dealt=%d taken=%d", dealt, taken)
	}
}

func TestPotion_NotInLoadoutRejected(t *testing.T) {
	b := potionBattle(t, nil)
	if err := b.SubmitAction(sim.Action{Kind: sim.ActionPotion, PotionID: sim.PotionEnergy}); err == nil {
		t.Fatal("potion outside loadout must be rejected")
	}
}
