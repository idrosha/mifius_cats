package sim

import "github.com/idrosha/mir_games/battle/internal/content"

type Side int

const (
	SideP1 Side = 0
	SideP2 Side = 1
)

type Mode string

const (
	ModePvE Mode = "pve"
	ModePvP Mode = "pvp"
)

type Status struct {
	ID       string `json:"id"`
	Stacks   int    `json:"stacks"`
	Duration int    `json:"duration"` // 0 = permanent stacks (e.g. ruffle)
}

type Unit struct {
	ID           string            `json:"id"`
	Side         Side              `json:"side"`
	Lane         int               `json:"lane"` // 0..2
	Trio         int               `json:"trio"` // squad seat 0..2 in 6v6/9v9; always 0 in 3v3
	Role         string            `json:"role"`
	Element      string            `json:"element"`
	MaxHP        int               `json:"maxHp"`
	HP           int               `json:"hp"`
	Atk          int               `json:"atk"`
	Def          int               `json:"def"`                    // armor mitigation (PvE/PvP gear); enemies stay 0
	GearAtk      int               `json:"gearAtk"`                // weapon power added to card hits
	GearCrit     int               `json:"gearCrit,omitempty"`     // gear crit rating; 1 = 1% proc
	Spd          int               `json:"spd"`                    // sheet storage; fight chance uses Rank (D-136)
	ClassPassive bool              `json:"classPassive,omitempty"` // cat class passives (D-136)
	Rank         int               `json:"rank,omitempty"`
	Mythic       bool              `json:"mythic,omitempty"`
	PassiveStep  int               `json:"-"`
	Skill        int               `json:"skill"`
	Charm        int               `json:"charm"`
	Shield       int               `json:"shield"`
	Statuses     []Status          `json:"statuses"`
	Deck         []content.CardDef `json:"-"`
	DrawPile     []int             `json:"-"` // indices into Deck
	Hand         []int             `json:"hand"`
	KeepMask     []bool            `json:"-"` // parallel to Hand; true = Keep into next own turn
	Discard      []int             `json:"-"`
	Alive        bool              `json:"alive"`
	AtkBuff      int               `json:"atkBuff"`
	AtkBuffDur   int               `json:"atkBuffDur"`
	Tally        Tally             `json:"tally"`
}

// Tally — per-unit battle totals for result screens, summed from emitted CombatEvents.
// Damage counts HP lost + shield absorbed; potions have no source and count for nobody.
type Tally struct {
	Dealt  int `json:"dealt"`
	Taken  int `json:"taken"`
	Healed int `json:"healed"`
	Shield int `json:"shield"`
}

type PlayerState struct {
	Energy     int `json:"energy"`
	MilkDrops  int `json:"milkDrops"`
	MilkBursts int `json:"milkBursts"`
	BonusE     int `json:"bonusE"` // permanent from Milk Burst
	BonusDraw  int `json:"bonusDraw"`
	KeepCost   int `json:"keepCost"`
	// Reserve — 6v6/9v9 team pool: energy a trio left unspent, carried to the next trio of the
	// same side. Already included in Energy; Reserve ≤ Energy (own energy is spent first).
	Reserve int `json:"reserve"`
}

type ActionKind string

const (
	ActionPlayCard  ActionKind = "playCard"
	ActionKeep      ActionKind = "keep"
	ActionPotion    ActionKind = "potion"
	ActionEndTurn   ActionKind = "endTurn"
	ActionSurrender ActionKind = "surrender"
)

type Action struct {
	Kind      ActionKind `json:"kind"`
	UnitID    string     `json:"unitId,omitempty"`
	HandIndex int        `json:"handIndex,omitempty"`
	TargetID  string     `json:"targetId,omitempty"`
	PotionID  string     `json:"potionId,omitempty"`
}

type Frame struct {
	Seq      int            `json:"seq"`
	Action   *Action        `json:"action,omitempty"`
	Note     string         `json:"note,omitempty"`
	Snapshot map[string]any `json:"snapshot,omitempty"`
}

// CombatEvent — server-authored VFX/HUD cues for the last action (client must not invent numbers).
type CombatEvent struct {
	Kind         string `json:"kind"` // hit | heal | status | dodge | block
	SourceID     string `json:"sourceId,omitempty"`
	TargetID     string `json:"targetId"`
	Amount       int    `json:"amount,omitempty"`       // HP change (hit/heal) or shield/buff magnitude
	ShieldAbsorb int    `json:"shieldAbsorb,omitempty"` // damage eaten by shield
	Crit         bool   `json:"crit,omitempty"`
	Pierce       bool   `json:"pierce,omitempty"`
	AoeSecondary bool   `json:"aoeSecondary,omitempty"`
	Kill         bool   `json:"kill,omitempty"`
	Status       string `json:"status,omitempty"`
	StatusOp     string `json:"statusOp,omitempty"` // apply | clear | block | shield
}

type Result string

const (
	ResultNone      Result = ""
	ResultP1Win     Result = "p1_win"
	ResultP2Win     Result = "p2_win"
	ResultSurrender Result = "surrender"
	ResultTimeout   Result = "timeout"
)

type Battle struct {
	ID                string
	Mode              Mode
	Seed              int64
	StageID           string // PvE
	MatchID           string // PvP
	Turn              int
	Active            Side
	First             Side // who acts first each round (P1 for Phase 1)
	Units             []*Unit
	P1                PlayerState
	P2                PlayerState
	Result            Result
	Frames            []Frame
	frameSeq          int
	rng               *RNG
	PotionsP1         map[string]bool
	PotionsP2         map[string]bool
	cardsPlayedByUnit map[string]int // for skill combo §2.4
	Events            []CombatEvent  // cleared at start of each action; copied into stateDiff
	hitProc           string         // current class passive proc for this hit
	passiveRng        *RNG           // class passive rolls; does not advance combat RNG
	// TurnEvents — every event of the side currently acting (all its actions this turn).
	TurnEvents []CombatEvent
	// LastTurnEvents — full log of the previous side turn; the foe replays it before its own timer.
	LastTurnEvents []CombatEvent
	LastTurnSide   Side
	LastTurnSeq    int // bumps on every endTurn (replay key)
	// P2Human — live MM duel: both sides human; AdvancePvEBots must not auto-play P2 (D-061).
	P2Human bool
	// TurnTimerSec — per-side turn budget (0 = no deadline). Soft-launch PvP live = 30.
	TurnTimerSec int
	// TurnDeadlineUnix — unix seconds when active side's turn expires; 0 = none.
	TurnDeadlineUnix int64
	// Trios — max squads on a side (1 = 3v3). SideTrios — per side (3/6/9 units → 1/2/3); PvE stages
	// may field a different count than the player. Sides alternate one trio per step; each side
	// cycles its living trios (NextTrio), so the side with fewer trios answers every enemy trio.
	// A round is RoundPairs steps of both sides (max living trios at round start).
	Trios      int
	SideTrios  [2]int
	ActiveTrio int
	NextTrio   [2]int
	RoundPair  int
	RoundPairs int
	// HumanTriosP1/P2 — trios [0, n) of that side are driven by players; the rest are bots.
	HumanTriosP1 int
	HumanTriosP2 int
}

// Squad reports a 6v6/9v9 battle (trio turns + team energy reserve).
func (b *Battle) Squad() bool {
	return b != nil && b.Trios > 1
}

// livingTrio — living units of one trio on a side.
func (b *Battle) livingTrio(side Side, trio int) []*Unit {
	var out []*Unit
	for _, u := range b.Units {
		if u.Side == side && u.Trio == trio && u.Alive {
			out = append(out, u)
		}
	}
	return out
}

// livingTrioCount — trios of a side with at least one living unit.
func (b *Battle) livingTrioCount(side Side) int {
	n := 0
	for t := 0; t < b.SideTrios[side]; t++ {
		if len(b.livingTrio(side, t)) > 0 {
			n++
		}
	}
	return n
}

// nextLivingTrio — first living trio of a side at or after `from` (cyclic); -1 if wiped.
func (b *Battle) nextLivingTrio(side Side, from int) int {
	n := b.SideTrios[side]
	for i := 0; i < n; i++ {
		t := (from + i) % n
		if len(b.livingTrio(side, t)) > 0 {
			return t
		}
	}
	return -1
}

// turnUnits — living units allowed to act right now (the active trio in 6v6/9v9).
func (b *Battle) turnUnits(side Side) []*Unit {
	if !b.Squad() {
		return b.living(side)
	}
	return b.livingTrio(side, b.ActiveTrio)
}

// CanAct — unit belongs to the side and trio whose turn it is.
func (b *Battle) CanAct(u *Unit) bool {
	if u == nil || !u.Alive || u.Side != b.Active {
		return false
	}
	return !b.Squad() || u.Trio == b.ActiveTrio
}

// HumanSlot — the (side, trio) seat is played by a human, so bots must stop there.
func (b *Battle) HumanSlot(side Side, trio int) bool {
	if side == SideP1 {
		n := b.HumanTriosP1
		if n <= 0 {
			n = 1
		}
		return trio < n
	}
	if b.Mode != ModePvP || !b.P2Human {
		return false
	}
	n := b.HumanTriosP2
	if n <= 0 {
		n = 1
	}
	return trio < n
}

func (ps *PlayerState) spend(n int) {
	ps.Energy -= n
	if ps.Reserve > ps.Energy {
		ps.Reserve = ps.Energy
	}
	if ps.Reserve < 0 {
		ps.Reserve = 0
	}
}

func (b *Battle) clearEvents() {
	b.Events = b.Events[:0]
}

func (b *Battle) emit(ev CombatEvent) {
	if b == nil {
		return
	}
	b.Events = append(b.Events, ev)
	b.TurnEvents = append(b.TurnEvents, ev)
	b.tally(ev)
}

func (b *Battle) tally(ev CombatEvent) {
	src := b.unitByID(ev.SourceID)
	switch {
	case ev.Kind == "hit":
		n := ev.Amount + ev.ShieldAbsorb
		if src != nil {
			src.Tally.Dealt += n
		}
		if t := b.unitByID(ev.TargetID); t != nil {
			t.Tally.Taken += n
		}
	case ev.Kind == "heal" && src != nil:
		src.Tally.Healed += ev.Amount
	case ev.Kind == "status" && ev.StatusOp == "shield" && src != nil:
		src.Tally.Shield += ev.Amount
	}
}

func (b *Battle) player(side Side) *PlayerState {
	if side == SideP1 {
		return &b.P1
	}
	return &b.P2
}

func (b *Battle) living(side Side) []*Unit {
	var out []*Unit
	for _, u := range b.Units {
		if u.Side == side && u.Alive {
			out = append(out, u)
		}
	}
	return out
}

func (b *Battle) unitByID(id string) *Unit {
	for _, u := range b.Units {
		if u.ID == id {
			return u
		}
	}
	return nil
}

func (u *Unit) hasStatus(id string) bool {
	for _, s := range u.Statuses {
		if s.ID == id && (s.Stacks > 0 || s.Duration > 0) {
			return true
		}
	}
	return false
}

func (u *Unit) statusStacks(id string) int {
	for _, s := range u.Statuses {
		if s.ID == id {
			return s.Stacks
		}
	}
	return 0
}

func isNegativeStatus(id string) bool {
	switch id {
	case "bleed", "poison", "sleep", "stun", "weak", "vuln", "fragile":
		return true
	default:
		return false
	}
}

func (u *Unit) addStatus(id string, stacks, duration int) {
	// cleanser: absorb one incoming negative, then expire.
	if isNegativeStatus(id) && u.hasStatus("cleanser") {
		u.clearStatus("cleanser")
		return
	}
	// D-043: poison never uses duration — permanent until cleanse/mint; stacks only.
	if id == "poison" {
		duration = 0
	}
	for i := range u.Statuses {
		if u.Statuses[i].ID == id {
			u.Statuses[i].Stacks += stacks
			if id != "poison" && duration > u.Statuses[i].Duration {
				u.Statuses[i].Duration = duration
			}
			return
		}
	}
	u.Statuses = append(u.Statuses, Status{ID: id, Stacks: stacks, Duration: duration})
}

func (u *Unit) clearStatus(id string) {
	keep := u.Statuses[:0]
	for _, s := range u.Statuses {
		if s.ID != id {
			keep = append(keep, s)
		}
	}
	u.Statuses = keep
}

func (u *Unit) clearNegative() {
	keep := u.Statuses[:0]
	for _, s := range u.Statuses {
		if !isNegativeStatus(s.ID) {
			keep = append(keep, s)
		}
	}
	u.Statuses = keep
}
