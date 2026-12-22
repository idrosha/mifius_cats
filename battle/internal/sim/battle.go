package sim

import (
	"fmt"
	"time"

	"github.com/idrosha/mir_games/battle/internal/content"
)

type CreateParams struct {
	BattleID     string
	Mode         Mode
	Seed         int64
	StageID      string
	MatchID      string
	P1Team       []SpawnUnit
	P2Team       []SpawnUnit
	PotionsP1    []string
	PotionsP2    []string
	P2Human      bool
	TurnTimerSec int
	// HumanTriosP1/P2 — 6v6/9v9: how many leading trios of a side are players (0 = 1).
	HumanTriosP1 int
	HumanTriosP2 int
}

// GearBonus — flat loadout stats from armor/weapons (HUD sheet). Applied at spawn only.
// Enemy stages never receive gear; their HP stays the content baseline (unified PvE HP).
type GearBonus struct {
	HP     int  `json:"hp"`
	Atk    int  `json:"atk"`
	Def    int  `json:"def"`
	Spd    int  `json:"spd"`
	Crit   int  `json:"crit,omitempty"`   // 1 point = 1% chance to crit a non-crit card
	Rank   int  `json:"rank,omitempty"`   // cat rank for passive chance (D-136)
	Mythic bool `json:"mythic,omitempty"` // mythic layers only (D-150)
}

// SpawnUnit — one catalog cat or stage enemy. ClassPassive is set only for cats (D-136).

type SpawnUnit struct {
	ID           string
	Template     content.CatTemplate
	Deck         []content.CardDef
	Parts        map[string]content.PartDef // for passiveOps
	Gear         GearBonus                  // player loadout; zero for bots
	ClassPassive bool                       // cat class passives; chance from Rank
	// CarryAlive: nil = alive at MaxHP; false = spawn dead (Mythmir wave carry, D-039 / §4.1).
	// true = living unit restored to MaxHP on the next chapter level.
	CarryAlive *bool
	// Lane: nil = index % 3; 6v6/9v9 lobby cells may put two cats of a trio on one lane.
	Lane *int
}

// NewBattle builds the shared core used by CreatePvE and CreatePvP.
// Each side fields 3, 6 or 9 units (sizes may differ in PvE); unit i belongs to trio i/3.
func NewBattle(p CreateParams) (*Battle, error) {
	n1, n2 := len(p.P1Team), len(p.P2Team)
	validSize := func(n int) bool { return n == 3 || n == 6 || n == 9 }
	if !validSize(n1) || !validSize(n2) {
		return nil, fmt.Errorf("each team must be 3, 6 or 9, got %d vs %d", n1, n2)
	}
	b := &Battle{
		ID:                p.BattleID,
		Mode:              p.Mode,
		Seed:              p.Seed,
		StageID:           p.StageID,
		MatchID:           p.MatchID,
		Turn:              1,
		Active:            SideP1,
		First:             SideP1,
		rng:               NewRNG(p.Seed),
		passiveRng:        NewRNG(p.Seed ^ 0xD136),
		PotionsP1:         potionSet(p.PotionsP1),
		PotionsP2:         potionSet(p.PotionsP2),
		cardsPlayedByUnit: map[string]int{},
		P2Human:           p.P2Human,
		TurnTimerSec:      p.TurnTimerSec,
		Trios:             max(n1, n2) / 3,
		SideTrios:         [2]int{n1 / 3, n2 / 3},
		HumanTriosP1:      p.HumanTriosP1,
		HumanTriosP2:      p.HumanTriosP2,
	}
	for side, team := range [][]SpawnUnit{p.P1Team, p.P2Team} {
		for i, s := range team {
			lane := i % 3
			if s.Lane != nil && *s.Lane >= 0 && *s.Lane <= 2 {
				lane = *s.Lane
			}
			u, err := spawn(s, Side(side), lane, b.rng)
			if err != nil {
				return nil, err
			}
			u.Trio = i / 3
			b.Units = append(b.Units, u)
		}
	}
	if b.Squad() {
		b.startSquadRound()
		if t := b.nextLivingTrio(SideP1, 0); t >= 0 {
			b.beginTrioTurn(SideP1, t)
		} else {
			b.beginSideTurn(SideP1, true)
		}
	} else {
		b.beginSideTurn(SideP1, true)
	}
	b.record("battle_start", nil)
	return b, nil
}

func potionSet(ids []string) map[string]bool {
	m := map[string]bool{}
	seen := map[string]bool{}
	for _, id := range ids {
		if seen[id] {
			continue // ≤1 per potionId (§3.4)
		}
		seen[id] = true
		m[id] = true
	}
	return m
}

func spawnRank(s SpawnUnit) int {
	if s.Gear.Rank > 0 {
		if s.Gear.Rank > 10 {
			return 10
		}
		return s.Gear.Rank
	}
	if s.ClassPassive {
		return 1
	}
	return 0
}

func spawn(s SpawnUnit, side Side, lane int, rng *RNG) (*Unit, error) {
	n := len(s.Deck)
	if n < 4 || n > 6 {
		return nil, fmt.Errorf("unit %s deck must be 4–6 cards, got %d", s.ID, n)
	}
	st := s.Template.BaseStats
	u := &Unit{
		ID:           s.ID,
		Side:         side,
		Lane:         lane,
		Role:         s.Template.Role,
		Element:      s.Template.Element,
		MaxHP:        st.HP,
		HP:           st.HP,
		Atk:          st.Atk,
		Def:          0,
		GearAtk:      0,
		Spd:          st.Spd,
		ClassPassive: s.ClassPassive,
		Rank:         spawnRank(s),
		Mythic:       s.ClassPassive && s.Gear.Mythic,
		Skill:        st.Skill,
		Charm:        st.Charm,
		Deck:         append([]content.CardDef(nil), s.Deck...),
		Alive:        true,
	}
	for _, p := range s.Parts {
		for _, op := range p.PassiveOps {
			if op["op"] == "stat_mod" {
				stat, _ := op["stat"].(string)
				amt := intFrom(op["amount"], 0)
				switch stat {
				case "hp":
					u.MaxHP += amt
					u.HP += amt
				case "atk":
					u.Atk += amt
				case "spd":
					u.Spd += amt
				case "skill":
					u.Skill += amt
				case "charm":
					u.Charm += amt
				}
			}
		}
	}
	// Armor/weapons: HP/DEF/SPD on sheet; weapon ATK feeds card hits (not template Atk).
	// Monster HP is never scaled — difficulty comes from player gear only.
	if s.Gear.HP != 0 {
		u.MaxHP += s.Gear.HP
		u.HP += s.Gear.HP
	}
	if s.Gear.Atk != 0 {
		u.GearAtk += s.Gear.Atk
	}
	if s.Gear.Def != 0 {
		u.Def += s.Gear.Def
	}
	if s.Gear.Spd != 0 {
		u.Spd += s.Gear.Spd
	}
	if s.Gear.Crit != 0 {
		u.GearCrit += s.Gear.Crit
	}
	// D-039: dead heroes stay dead across chapter levels; living enter at full MaxHP.
	if s.CarryAlive != nil && !*s.CarryAlive {
		u.HP = 0
		u.Alive = false
		u.Shield = 0
	} else {
		u.HP = u.MaxHP
		u.Alive = true
	}
	u.DrawPile = make([]int, n)
	for i := 0; i < n; i++ {
		u.DrawPile[i] = i
	}
	rng.Shuffle(len(u.DrawPile), func(i, j int) {
		u.DrawPile[i], u.DrawPile[j] = u.DrawPile[j], u.DrawPile[i]
	})
	return u, nil
}

func (b *Battle) beginSideTurn(side Side, isRoundStart bool) {
	b.beginTrioTurn(side, 0)
	_ = isRoundStart
}

// beginTrioTurn starts one trio's turn. 3v3 has a single trio per side.
// 6v6/9v9: fresh energy is added on top of the side's carried Reserve; only that trio draws.
func (b *Battle) beginTrioTurn(side Side, trio int) {
	b.Active = side
	b.ActiveTrio = trio
	if n := b.SideTrios[side]; n > 0 {
		b.NextTrio[side] = (trio + 1) % n
	}
	b.cardsPlayedByUnit = map[string]int{}
	firstActor := side == b.First
	e, _ := energyDrawFor(b.Turn, firstActor)
	ps := b.player(side)
	ps.Energy = e + ps.BonusE
	if b.Squad() {
		ps.Energy += ps.Reserve
	} else {
		ps.Reserve = 0
	}
	ps.KeepCost = 1
	living := b.turnUnits(side)
	drawN := DrawPerLiving(len(living)) + ps.BonusDraw
	for _, u := range living {
		// Kept cards already sit in Hand from endTurn; clear Keep marks for the new turn (§3.3–3.4).
		u.KeepMask = make([]bool, len(u.Hand))
		b.drawCards(u, drawN)
		if u.hasStatus("stun") || u.hasStatus("sleep") {
			continue
		}
	}
	b.supportCleanseTurn(side)
	b.refreshTurnDeadline()
}

// refreshTurnDeadline sets TurnDeadlineUnix from TurnTimerSec (0 clears).
func (b *Battle) refreshTurnDeadline() {
	if b == nil || b.TurnTimerSec <= 0 || b.Finished() {
		b.TurnDeadlineUnix = 0
		return
	}
	b.TurnDeadlineUnix = time.Now().Unix() + int64(b.TurnTimerSec)
}

// TurnLeftSec returns remaining turn seconds (0 if no deadline / finished).
func (b *Battle) TurnLeftSec() int {
	if b == nil || b.TurnDeadlineUnix <= 0 || b.Finished() {
		return 0
	}
	left := b.TurnDeadlineUnix - time.Now().Unix()
	if left < 0 {
		return 0
	}
	return int(left)
}

// EnforceTurnDeadline auto-endTurns when the active side ran out of time (D-061).
// Returns true if a timeout endTurn was applied.
func (b *Battle) EnforceTurnDeadline() (bool, error) {
	if b == nil || b.Finished() || b.TurnDeadlineUnix <= 0 {
		return false, nil
	}
	if time.Now().Unix() < b.TurnDeadlineUnix {
		return false, nil
	}
	if err := b.SubmitAction(Action{Kind: ActionEndTurn}); err != nil {
		return false, err
	}
	return true, nil
}

// discardUnusedHand moves non-Kept hand cards into discard at end of that side's turn (§3.3).
func (b *Battle) discardUnusedHand(side Side) {
	for _, u := range b.turnUnits(side) {
		keptHand := make([]int, 0, len(u.Hand))
		for i, hi := range u.Hand {
			if i < len(u.KeepMask) && u.KeepMask[i] {
				keptHand = append(keptHand, hi)
				continue
			}
			u.Discard = append(u.Discard, hi)
		}
		u.Hand = keptHand
		u.KeepMask = make([]bool, len(keptHand))
		for i := range u.KeepMask {
			u.KeepMask[i] = true // still marked until beginSideTurn clears for the new turn
		}
	}
}

func (b *Battle) drawCards(u *Unit, n int) {
	for i := 0; i < n; i++ {
		if len(u.DrawPile) == 0 {
			if len(u.Discard) == 0 {
				return
			}
			u.DrawPile = append(u.DrawPile, u.Discard...)
			u.Discard = nil
			b.rng.Shuffle(len(u.DrawPile), func(a, c int) {
				u.DrawPile[a], u.DrawPile[c] = u.DrawPile[c], u.DrawPile[a]
			})
		}
		if len(u.DrawPile) == 0 {
			return
		}
		cardIdx := u.DrawPile[0]
		u.DrawPile = u.DrawPile[1:]
		u.Hand = append(u.Hand, cardIdx)
		u.KeepMask = append(u.KeepMask, false)
	}
}

func (b *Battle) record(note string, action *Action) {
	b.frameSeq++
	snap := map[string]any{
		"turn":   b.Turn,
		"active": int(b.Active),
		"result": string(b.Result),
		"p1e":    b.P1.Energy,
		"p2e":    b.P2.Energy,
	}
	units := make([]map[string]any, 0, len(b.Units))
	for _, u := range b.Units {
		units = append(units, map[string]any{
			"id": u.ID, "hp": u.HP, "maxHp": u.MaxHP, "shield": u.Shield,
			"alive": u.Alive, "side": int(u.Side), "hand": len(u.Hand),
		})
	}
	snap["units"] = units
	b.Frames = append(b.Frames, Frame{Seq: b.frameSeq, Action: action, Note: note, Snapshot: snap})
}

func (b *Battle) checkEnd() {
	if len(b.living(SideP1)) == 0 {
		b.Result = ResultP2Win
		return
	}
	if len(b.living(SideP2)) == 0 {
		b.Result = ResultP1Win
	}
}

// Finished reports whether the battle has a terminal result.
func (b *Battle) Finished() bool {
	return b.Result != ResultNone
}
